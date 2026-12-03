"""Isolated Pack workload model. No production URL, token or data accepted."""
import argparse, gzip, json, math, os, pathlib, re, shutil, statistics, subprocess, time

LEVELS = [10,25,50,100,250,500,1000]
SAT_CEILINGS = [2000,4000,8000,16000,32000]
MAX_STAGE_COUNT = 14
NAMES = ["idle","messages","groups","voice","video","media","notifications"]
# Each unit is a synthetic multi-statement transaction, not an HTTP request.
PROFILES = {
    "balanced": (0.5,[60,20,8,3,2,2,5]),
    "heavy": (2.0,[35,30,12,5,5,3,10]),
    "idle": (0.3,[100,0,0,0,0,0,0]),
    "messages": (1.0,[0,100,0,0,0,0,0]),
    "groups": (0.5,[0,0,100,0,0,0,0]),
    "voice": (0.1,[0,0,0,100,0,0,0]),
    "video": (0.1,[0,0,0,0,100,0,0]),
    "media": (0.05,[0,0,0,0,0,100,0]),
    "notifications": (0.5,[0,0,0,0,0,0,100]),
}
THRESHOLDS = {"p95_ms_max":100,"bad_pct_max":1,"min_completion_ratio":0.90,"latency_limit_ms":500}
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=pathlib.Path("concurrent-results")
def pct(values,q):
    if not values: return None
    return round(sorted(values)[max(0,math.ceil(len(values)*q)-1)]/1000,3)
def read_logs(files,names,rate,seconds,exit_code):
    rows={k:{"values":[],"lag":[],"failed":0,"skipped":0} for k in names}
    unknown=0
    for p in files:
        for line in p.read_text().splitlines():
            a=line.split()
            if len(a)<7: unknown+=1; continue
            try: idx=int(a[3]); r=rows[names[idx]]
            except (ValueError,IndexError,KeyError): unknown+=1; continue
            if a[2]=="skipped": r["skipped"]+=1
            elif a[2] in ("failed","serialization","deadlock"): r["failed"]+=1
            else:
                try: v=int(a[2]); lag=int(a[6])
                except ValueError: unknown+=1; continue
                if v<0 or lag<0: unknown+=1; continue
                r["values"].append(v);r["lag"].append(lag)
    def summarize(r):
        v=r["values"]; n=len(v); bad=r["failed"]+r["skipped"]+sum(x>500000 for x in v)
        total=n+r["failed"]+r["skipped"]
        return {"completed":n,"failed":r["failed"],"skipped":r["skipped"],"late":sum(x>500000 for x in v),"bad_pct":round(100*bad/total,3) if total else None,"mean_ms":round(statistics.mean(v)/1000,3) if v else None,"p50_ms":pct(v,.5),"p95_ms":pct(v,.95),"p99_ms":pct(v,.99),"max_ms":pct(v,1),"schedule_lag_p95_ms":pct(r["lag"],.95)}
    total={k:sum((r[k] for r in rows.values()),[]) if k in ("values","lag") else sum(r[k] for r in rows.values()) for k in ("values","lag","failed","skipped")}
    data=summarize(total); data["workloads"]={k:summarize(v) for k,v in rows.items()}
    data["achieved_tps"]=round(data["completed"]/seconds,3)
    data["completion_ratio"]=round(data["completed"]/(rate*seconds),4)
    data["unknown_log_rows"]=unknown
    data["status"]="pass" if exit_code==0 and unknown==0 and data["p95_ms"] is not None and data["p95_ms"]<=THRESHOLDS["p95_ms_max"] and data["bad_pct"]<=THRESHOLDS["bad_pct_max"] and data["completed"]>=max(1,rate*seconds*THRESHOLDS["min_completion_ratio"]-3*math.sqrt(rate*seconds)) else "fail"
    data["failure_reasons"]=[]
    if exit_code!=0:data["failure_reasons"].append("pgbench exited unsuccessfully")
    if unknown:data["failure_reasons"].append("unrecognized log rows")
    if data["p95_ms"] is None or data["p95_ms"]>THRESHOLDS["p95_ms_max"]:data["failure_reasons"].append("P95 latency above target or no samples")
    if data["bad_pct"] is None or data["bad_pct"]>THRESHOLDS["bad_pct_max"]:data["failure_reasons"].append("failed/skipped/late transaction limit")
    if data["completed"]<max(1,rate*seconds*THRESHOLDS["min_completion_ratio"]-3*math.sqrt(rate*seconds)):data["failure_reasons"].append("completed load below target")
    return data
def selftest():
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        p=pathlib.Path(d)/"sample"
        p.write_text("0 0 1000 0 1 1 100\n0 1 2000 0 1 1 200\n0 2 skipped 1 1 1 600000\n0 3 failed 1 1 1 100\n")
        s=read_logs([p],["idle","messages"],1,2,0)
        assert s["completed"]==2 and s["skipped"]==1 and s["failed"]==1 and s["p95_ms"]==2 and s["status"]=="fail"
        p.write_text("0 0 1000 0 1 1 100\n0 1 2000 0 1 1 200\n")
        assert read_logs([p],["idle"],1,2,0)["status"]=="pass"
        assert read_logs([p],["idle"],1,2,1)["status"]=="fail"
        assert read_logs([],["idle"],1,2,0)["status"]=="fail"
    print("Parser and threshold self-tests passed")
def saturation_search(run_stage,ceiling):
    """Ramp, bracket, refine, then repeat the highest passing load and first upper failure.
    A failed tool/runner is inconclusive, never a measured performance boundary."""
    history=[]
    def run(n,phase):
        result=run_stage(n,phase)
        history.append(result)
        return result
    lower=0;upper=None;reason="ceiling_passed"
    for n in [x for x in [1000,2000,4000,8000,16000,32000] if x<=ceiling]:
        r=run(n,"ramp")
        if r["status"]=="inconclusive":return {"lower":lower or None,"upper":None,"status":"inconclusive","reason":"test infrastructure or resource guard","history":history}
        if r["status"]=="pass":lower=n
        else:upper=n;break
    # If even 1000 fails, locate a smaller passing reference.
    if upper is not None and lower==0:
        for n in [500,250,100]:
            r=run(n,"baseline")
            if r["status"]=="inconclusive":return {"lower":None,"upper":None,"status":"inconclusive","reason":"baseline test infrastructure","history":history}
            if r["status"]=="pass":lower=n;break
            upper=n
    if upper is not None and lower:
        for _ in range(5):
            if upper-lower<=max(100,math.ceil(lower*.05)) or len(history)>=MAX_STAGE_COUNT-2:break
            mid=((lower+upper)//2//50)*50
            if mid<=lower or mid>=upper:break
            r=run(mid,"refine")
            if r["status"]=="inconclusive":return {"lower":lower,"upper":None,"status":"inconclusive","reason":"refinement infrastructure or resource guard","history":history}
            if r["status"]=="pass":lower=mid
            else:upper=mid
    if lower:
        r=run(lower,"confirm_pass")
        if r["status"]!="pass":return {"lower":lower,"upper":upper,"status":"unstable","reason":"highest passing level did not repeat","history":history}
    if upper is not None:
        r=run(upper,"confirm_fail")
        if r["status"]!="fail":return {"lower":lower or None,"upper":upper,"status":"unstable","reason":"upper failure did not repeat","history":history}
        reason="repeatable threshold boundary"
        return {"lower":lower or None,"upper":upper,"status":"bracketed" if lower else "no_passing_baseline","reason":reason,"history":history}
    return {"lower":lower or None,"upper":None,"status":"ceiling_passed","reason":reason,"history":history}

def saturation_selftest():
    def fake(n,phase):return {"status":"pass" if n<5300 else "fail","users":n}
    r=saturation_search(fake,32000)
    assert r["status"]=="bracketed" and r["lower"]<5300<=r["upper"] and r["upper"]-r["lower"]<=max(100,math.ceil(r["lower"]*.05))
    assert len(r["history"])<=MAX_STAGE_COUNT
    r=saturation_search(lambda n,p:{"status":"pass","users":n},4000)
    assert r["status"]=="ceiling_passed" and r["lower"]==4000 and r["upper"] is None
    r=saturation_search(lambda n,p:{"status":"inconclusive","users":n},4000)
    assert r["status"]=="inconclusive"
    r=saturation_search(lambda n,p:{"status":"fail" if p=="confirm_pass" else "pass","users":n},2000)
    assert r["status"]=="unstable"
    print("Adaptive search self-tests passed")

def main():
    a=argparse.ArgumentParser()
    a.add_argument("--profile",choices=PROFILES,default="balanced")
    a.add_argument("--maximum",type=int,choices=LEVELS+SAT_CEILINGS,default=1000)
    a.add_argument("--seconds",type=int,choices=[10,20,30,60],default=20)
    a.add_argument("--mode",choices=["users","connections","saturation"],default="users")
    a.add_argument("--selftest",action="store_true")
    args=a.parse_args(); selftest(); saturation_selftest()
    if args.selftest:return
    if args.mode=="saturation" and args.maximum not in SAT_CEILINGS:raise SystemExit("Saturation ceiling must be 2000, 4000, 8000, 16000 or 32000")
    if args.mode=="saturation" and args.seconds>30:raise SystemExit("Saturation stages limited to 20 or 30 seconds to bound disk and runner time")
    if os.environ.get("GITHUB_ACTIONS")!="true":raise SystemExit("Run only in the isolated GitHub Actions job")
    db=os.environ["DB_CONTAINER"]
    if not re.fullmatch(r"[0-9a-f]{12,64}",db):raise SystemExit("Invalid local container")
    def cmd(*argv,**kwargs):return subprocess.run(argv,check=True,timeout=120,**kwargs)
    OUT.mkdir(exist_ok=True)
    rate_per_user,weights=PROFILES[args.profile]
    levels=LEVELS if args.mode=="users" else [10,25,50,75]
    maximum=args.maximum if args.mode in ("users","saturation") else min(args.maximum,75)
    if args.mode=="users":maximum=min(maximum,1000)
    mix={n:w for n,w in zip(NAMES,weights) if w}
    report={"format":"pack-concurrent-simulator-v1","environment":"isolated GitHub Actions PostgreSQL container","source_commit":os.environ.get("GITHUB_SHA"),"profile":args.profile,"mode":args.mode,"actions_per_user_per_second":rate_per_user,"workload_weights_pct":mix,"seconds_per_stage":args.seconds,"maximum_requested":maximum,"thresholds":THRESHOLDS,"results":[],"limitations":["Virtual user equivalents based on assumed action rates; not individual authenticated users.","No live Supabase, HTTP API, RLS, Realtime connections, browser, actual call media, push delivery or object storage is load-tested.","Media test stores 64 KiB synthetic blobs inside PostgreSQL.","Fixed local database pool and runner hardware differ from production.","Short runs do not establish sustained production capacity or free-tier usage."]}
    def save():
        passed=[r["users"] for r in report["results"] if r["status"]=="pass"]
        report["highest_passing_users"]=max(passed,default=None)
        report["first_failed_users"]=next((r["users"] for r in report["results"] if r["status"]=="fail"),None)
        report["ceiling_reached"]=bool(report["results"] and report["results"][-1]["users"]==maximum and report["results"][-1]["status"]=="pass")
        (OUT/"results.json").write_text(json.dumps(report,indent=2))
    save()
    def run_stage(users,phase="ramp"):
        stage=len(report["results"])+1
        if args.mode=="saturation" and (shutil.disk_usage(".").free<5*1024**3 or stage>MAX_STAGE_COUNT):
            row={"users":users,"db_clients":32,"status":"inconclusive","phase":phase,"failure_reasons":["runner disk or stage budget guard"]}
            report["results"].append(row);save();return row
        rate=max(.1,round(users*rate_per_user,2))
        clients=min(32,max(4,users)) if args.mode in ("users","saturation") else users
        print(f"Stage {users} {args.mode} / {rate} actions/sec / {clients} DB clients",flush=True)
        # Recreate isolated schema at every stage. No network or production credentials.
        for sql in ["DROP DATABASE IF EXISTS pack_bench WITH (FORCE);","CREATE DATABASE pack_bench;"]:
            cmd("docker","exec",db,"psql","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1","-c",sql,stdout=subprocess.DEVNULL)
        for p in [ROOT/"schema.sql",ROOT/"concurrent/schema.sql"]:
            cmd("docker","exec","-i",db,"psql","-U","postgres","-d","pack_bench","-v","ON_ERROR_STOP=1",input=p.read_bytes(),stdout=subprocess.DEVNULL)
        remote=f"/tmp/pack-concurrent-{stage}-{users}"
        cmd("docker","exec",db,"mkdir","-p",remote)
        local=OUT/f"stage-{stage:02d}-{users}";local.mkdir()
        opts=[]
        for n,w in mix.items():
            src=ROOT/"concurrent"/f"{n}.pgbench"
            cmd("docker","cp",str(src),f"{db}:/tmp/{n}.pgbench")
            opts.extend(["-f",f"/tmp/{n}.pgbench@{w}"])
        started=time.monotonic()
        with (local/"pgbench.txt").open("w") as f:
            try:
                run=subprocess.run(["docker","exec","-w",remote,"-e","PGOPTIONS=-c statement_timeout=5000 -c lock_timeout=2000",db,"pgbench","-U","postgres","-d","pack_bench","-n","-M","prepared","-c",str(clients),"-j",str(min(4,clients)),"-T",str(args.seconds),"-R",str(rate),"-L","500","-l","--log-prefix=stage","--max-tries=1",*opts],stdout=f,stderr=subprocess.STDOUT,timeout=args.seconds+30)
                rc=run.returncode
            except subprocess.TimeoutExpired:rc=124
        elapsed=round(time.monotonic()-started,2)
        cmd("docker","cp",f"{db}:{remote}/.",str(local))
        cmd("docker","exec",db,"rm","-rf",remote)
        row=read_logs(list(local.glob("stage.*")),list(mix),rate,args.seconds,rc)
        row.update(users=users,offered_tps=rate,db_clients=clients,wall_seconds=elapsed,exit_code=rc,phase=phase)
        if args.mode=="saturation" and (rc!=0 or row["unknown_log_rows"] or row["bad_pct"] is None):row["status"]="inconclusive"
        summary=(local/"pgbench.txt").read_text()
        m=re.search(r"initial connection time = ([\d.]+) ms",summary)
        row["initial_connection_ms"]=float(m.group(1)) if m else None
        report["results"].append(row);save()
        print(json.dumps({k:v for k,v in row.items() if k!="workloads"}),flush=True)
        if args.mode=="saturation":
            for log in local.glob("stage.*"):
                with log.open("rb") as src,gzip.open(str(log)+".gz","wb",compresslevel=1) as dst:shutil.copyfileobj(src,dst)
                log.unlink()
        return row
    if args.mode=="saturation":
        outcome=saturation_search(run_stage,maximum);outcome.pop("history",None)
        report["saturation"]=outcome;save()
    else:
        for users in [n for n in levels if n<=maximum]:
            row=run_stage(users)
            if row["status"]!="pass":
                print("Safety stop: stage failed performance thresholds.");break
    with open(os.environ["GITHUB_STEP_SUMMARY"],"a") as f:
        f.write("## Isolated Pack "+args.mode+" model\n\nNot production capacity. "+args.profile+" profile, "+str(rate_per_user)+" synthetic actions per virtual user per second.\n\n| Virtual users | Offered/s | Completed/s | P95 ms | Bad % | Result |\n|---:|---:|---:|---:|---:|---|\n")
        for r in report["results"]:f.write(f"| {r['users']} | {r.get('offered_tps')} | {r.get('achieved_tps')} | {r.get('p95_ms')} | {r.get('bad_pct')} | {r['status']} |\n")
        f.write("\nHighest passing tested level: "+str(report["highest_passing_users"])+"\n")
        if "saturation" in report:f.write("\nBoundary result: "+json.dumps(report["saturation"])+"\n")
if __name__=="__main__":main()

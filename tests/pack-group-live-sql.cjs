const {PGlite}=require('@electric-sql/pglite');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const uuid=n=>'11111111-0000-4000-8000-'+String(n).padStart(12,'0');
const session=n=>uuid(n+100), group=uuid(80), room=uuid(90);
const migrationDir=path.resolve(__dirname,'../supabase/migrations');
const migration=fs.readFileSync(path.join(migrationDir,fs.readdirSync(migrationDir).find(f=>f.endsWith('_pack_gc49_live_group_calls.sql'))),'utf8');
(async()=>{
 const db=new PGlite();
 const exec=s=>db.exec(s);
 async function result(s){return (await db.query(s)).rows[0]?.result}
 await exec(`
 create role anon; create role authenticated; create role service_role;
 create schema auth; create schema ch_internal;
 grant usage on schema auth,ch_internal to authenticated;
 create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz);
 create function auth.uid() returns uuid stable language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function auth.jwt() returns jsonb stable language sql as $$select jsonb_build_object('session_id',current_setting('test.sid',true))$$;
 create table public.ch_accounts(id uuid primary key,active boolean);
 create table public.ch_group_members(group_id uuid,user_id uuid,primary key(group_id,user_id));
 create table public.ch_hidden_pairs(user_a uuid,user_b uuid,primary key(user_a,user_b));
 create table ch_internal.gc49_rooms(id uuid primary key,group_id uuid unique,video boolean,created_at timestamptz default now());
 create table ch_internal.gc49_members(room uuid references ch_internal.gc49_rooms(id) on delete cascade,user_id uuid,seen timestamptz,primary key(room,user_id));
 create function ch_internal.active() returns boolean stable security definer language sql as $$select exists(select from public.ch_accounts where id=auth.uid() and active)$$;
 create function ch_internal.member(g uuid) returns boolean stable security definer language sql as $$select exists(select from public.ch_group_members where group_id=g and user_id=auth.uid())$$;
 -- Legacy transport fixture: supports creation, stale pruning, capacity checks and blocks.
 create function ch_internal.gc49(action text,g uuid,j uuid,v boolean,t uuid,k text,s text,p bigint)
 returns jsonb security definer language plpgsql as $$
 declare r uuid; quantity int; is_video boolean;
 begin
  perform pg_advisory_xact_lock(hashtextextended(g::text,49));
  select id,video into r,is_video from ch_internal.gc49_rooms where group_id=g;
  delete from ch_internal.gc49_members where room=r and seen<now()-interval '60 sec';
  select count(*) into quantity from ch_internal.gc49_members where room=r;
  if quantity=0 then delete from ch_internal.gc49_rooms where id=r;r:=null;end if;
  if action='state' then return jsonb_build_object('ok',true,'active',r is not null,'video',coalesce(is_video,false),'count',quantity);end if;
  if action='join' then
   if r is null then insert into ch_internal.gc49_rooms(id,group_id,video) values(gen_random_uuid(),g,v) returning id,video into r,is_video;end if;
   if exists(select from ch_internal.gc49_members m join public.ch_hidden_pairs h
     on h.user_a=least(auth.uid(),m.user_id) and h.user_b=greatest(auth.uid(),m.user_id) where m.room=r) then
    return jsonb_build_object('ok',false,'error','Call unavailable');
   end if;
   if quantity>=4 or exists(select from ch_internal.gc49_members where room=r and user_id=auth.uid()) then
    return jsonb_build_object('ok',false,'error','Already joined or call is full');
   end if;
   insert into ch_internal.gc49_members values(r,auth.uid(),now());
   return jsonb_build_object('ok',true,'video',is_video,'join',auth.uid());
  end if;
 end $$;
 create function public.pack_gc49_fixture(g uuid) returns jsonb language sql as $$select ch_internal.gc49('state',g,null,false,null,null,null,0)$$;
 `);
 for(let n=1;n<=9;n++){
  await exec(`insert into ch_accounts values('${uuid(n)}',${n!==5}); insert into auth.sessions values('${session(n)}','${uuid(n)}',${n===6?"now()-interval '1 second'":'null'});`);
  if(n!==4)await exec(`insert into ch_group_members values('${group}','${uuid(n)}');`);
 }
 await exec(`insert into ch_internal.gc49_rooms(id,group_id,video,created_at) values('${room}','${group}',true,now()-interval '2 hours');
 insert into ch_internal.gc49_members values('${room}','${uuid(2)}',now()),('${room}','${uuid(3)}',now()-interval '90 seconds');
 insert into ch_hidden_pairs values('${uuid(2)}','${uuid(7)}');`);
 const before=(await db.query("select pg_get_functiondef('public.pack_gc49_fixture(uuid)'::regprocedure) as result")).rows[0].result;
 const as=async(n,sid=session(n))=>exec(`reset role; set test.uid='${uuid(n)}'; set test.sid='${sid}'; set role authenticated`);
 const list=()=>result('select public.pack_gc49_live() as result');
 const join=(id=room)=>result(`select public.pack_gc49_join_live('${group}','${id}') as result`);
 await exec('begin');
 await exec(migration);
 await as(1);
 assert.deepEqual(await list(),[{room_id:room,group_id:group,video:true,participant_count:1}]);
 assert.match((await join(uuid(97))).error,/ended or changed/);
 for(const [n,sid] of [[4,session(4)],[5,session(5)],[6,session(6)],[8,session(9)],[8,uuid(910)]]){
  await as(n,sid);assert.deepEqual(await list(),[]);assert.match((await join()).error,/access unavailable/);
 }
 await as(7);assert.deepEqual(await list(),[]);assert.match((await join()).error,/Call unavailable/);
 await as(2);assert.deepEqual(await list(),[]);assert.match((await join()).error,/Already joined/);
 await as(1);assert.equal((await join()).ok,true);assert.deepEqual(await list(),[]);
 await exec(`reset role; insert into ch_internal.gc49_members values('${room}','${uuid(3)}',now()),('${room}','${uuid(9)}',now());`);
 await as(8);assert.equal((await list())[0].participant_count,4);assert.match((await join()).error,/full/);
 await exec(`reset role; delete from ch_internal.gc49_rooms where id='${room}'; insert into ch_internal.gc49_rooms(id,group_id,video) values('${uuid(91)}','${group}',false); insert into ch_internal.gc49_members values('${uuid(91)}','${uuid(2)}',now());`);
 await as(8);assert.equal((await join()).ok,false);assert.equal((await list())[0].room_id,uuid(91));
 await exec("reset role; update ch_internal.gc49_members set seen=now()-interval '2 minutes'");
 await as(8);assert.equal((await join(uuid(91))).ok,false);assert.deepEqual(await list(),[]);
 await exec("reset role; set role anon");await assert.rejects(list(),/permission denied/); await exec('rollback');
 assert.equal((await db.query("select pg_get_functiondef('public.pack_gc49_fixture(uuid)'::regprocedure) as result")).rows[0].result,before);
 assert.equal(await result("select to_regprocedure('public.pack_gc49_live()')::text as result"),null);
 console.log('Live group SQL: two-hour call, counts/full, anonymous/nonmember/suspended/expired/wrong sessions, blocks, duplicate joins, replaced/ended rooms, rollback passed');
 await db.close();
})().catch(e=>{console.error(e);process.exitCode=1});

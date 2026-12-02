/* Local synthetic benchmarks and bounded website asset measurements. */
(function(){'use strict';
const $=id=>document.getElementById(id), site=location.origin==='https://thepack-app.github.io'?'public':'legacy';
let active=false,stop=false,db,results=[],authorized=false,controller=null,imported=null;
function node(tag,txt){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e}
function message(t){$('benchProgress').textContent=t}
function controls(){for(const id of ['benchStart','benchAssets','benchSize','benchMode'])$(id).disabled=!authorized||active;$('benchStop').disabled=!active;$('benchExport').disabled=!results.length}
function round(n){return Number(n.toFixed(2))}
function summary(name,units,measurements,unitLabel='records',operations=units){const a=measurements.slice().sort((x,y)=>x-y),mean=a.reduce((s,n)=>s+n,0)/a.length;return {name,units,unitLabel,meanMs:round(mean),p95Ms:round(a[Math.ceil(a.length*.95)-1]),opsPerSec:mean>0&&operations>0?round(1000*operations/mean):null,samples:a.length}}
function paint(){const tb=$('benchRows');tb.replaceChildren();results.forEach(r=>{const tr=node('tr');[r.name,r.units+' '+r.unitLabel,r.meanMs,r.p95Ms,r.opsPerSec??'—',r.samples].forEach(x=>tr.append(node('td',String(x))));tb.append(tr)});controls()}
function yieldUI(){return new Promise(resolve=>setTimeout(resolve,0))}
function ensure(){if(stop)throw Error('Stopped by owner')}
function transaction(db,mode,op){return new Promise((resolve,reject)=>{const tx=db.transaction('messages',mode);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||Error('IndexedDB error'));tx.onabort=()=>reject(tx.error||Error('IndexedDB aborted'));try{op(tx.objectStore('messages'))}catch(e){reject(e);tx.abort()}})}
async function storage(data){
 if(!window.indexedDB)throw Error('IndexedDB unavailable');
 const name='pack-bench-'+Date.now()+'-'+Math.random().toString(36).slice(2);
 let store;try{store=await new Promise((resolve,reject)=>{const req=indexedDB.open(name,1);req.onupgradeneeded=()=>req.result.createObjectStore('messages',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('IndexedDB open blocked'))});
 const t=performance.now();await transaction(store,'readwrite',s=>{data.forEach(r=>s.put(r))});const write=performance.now()-t;ensure();
 const q=performance.now();await transaction(store,'readonly',s=>s.getAll());return [write,performance.now()-q];
 }finally{if(store)store.close();indexedDB.deleteDatabase(name)}
}
async function timed(name,units,fn,ops=units){const samples=[];for(let i=0;i<5;i++){ensure();await yieldUI();const start=performance.now();fn();samples.push(performance.now()-start)}results.push(summary(name,units,samples,'records',ops));paint()}
async function run(){
 if(active||!authorized)return;active=true;stop=false;controls();results=[];paint();
 try{const n=Number($('benchSize').value),mode=$('benchMode').value;if(![1000,5000,20000].includes(n))throw Error('Unsupported dataset');
 const data=Array.from({length:n},(_,i)=>({id:i+1,sender:i%200,recipient:(i+9)%200,body:'Synthetic Pack benchmark record '+i+' '+('x'.repeat(96)),time:n-i}));
 const all=mode==='all';
 if(all||mode==='search'){message('Message filter + sort…');await timed('Filter + sort',n,()=>{const found=data.filter(r=>r.sender%7===0&&r.body.includes('benchmark')).sort((a,b)=>a.time-b.time);if(!found.length)throw Error('Search invariant failed')})}
 if(all||mode==='json'){message('JSON serialization and parse…');await timed('JSON encode + decode',n,()=>{const copy=JSON.parse(JSON.stringify(data));if(copy.length!==n)throw Error('Serialization invariant failed')})}
 if(all||mode==='render'){message('Constructing detached chat DOM…');const count=Math.min(n,1000);await timed('Detached chat DOM construction',count,()=>{const fragment=document.createDocumentFragment();for(let i=0;i<count;i++){const row=node('article'),text=node('p',data[i].body);row.append(node('small','Synthetic member '+data[i].sender),text);fragment.append(row)}if(fragment.childNodes.length!==count)throw Error('DOM invariant failed')})}
 if(all||mode==='storage'){message('IndexedDB temporary storage…');const writes=[],reads=[];for(let i=0;i<5;i++){ensure();await yieldUI();const sample=await storage(data);writes.push(sample[0]);reads.push(sample[1])}results.push(summary('IndexedDB write',n,writes),summary('IndexedDB read',n,reads));paint()}
 message('Browser benchmark completed. Each row reports five local timing samples.');
 }catch(e){message(e.message)}finally{active=false;paint()}
}
async function assets(){
 if(active||!authorized)return;active=true;stop=false;controls();results=[];paint();
 try{for(const path of ['index.html','app.js','style.css','manifest.webmanifest','dev.html','test-lab.html']){ensure();controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),10000),start=performance.now();try{const r=await fetch(path,{cache:'no-store',credentials:'omit',signal:controller.signal});if(!r.ok)throw Error(path+' returned HTTP '+r.status);const b=await r.arrayBuffer();const elapsed=performance.now()-start;results.push(summary('Fetch '+path,b.byteLength,[elapsed],'bytes',0));paint()}finally{clearTimeout(timeout);controller=null}}message('One GET per asset completed. These are browser round-trip and body-read times, not server capacity.');
 }catch(e){message(e.message)}finally{active=false;paint()}
}
function download(){const payload={format:'pack-browser-benchmark-v1',site,at:new Date().toISOString(),size:Number($('benchSize').value),results};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=node('a');a.href=url;a.download='pack-browser-benchmark-'+site+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function table(headers,rows){const wrap=node('div');wrap.className='labTableWrap';const t=node('table'),thead=node('thead'),tr=node('tr');headers.forEach(x=>tr.append(node('th',x)));thead.append(tr);t.append(thead);const body=node('tbody');rows.forEach(r=>{const row=node('tr');r.forEach(x=>row.append(node('td',String(x??'—'))));body.append(row)});t.append(body);wrap.append(t);return wrap}
async function importFile(){const f=$('benchImport').files[0];if(!f)return;const box=$('benchCompare');try{if(f.size>1000000)throw Error('Report exceeds 1 MB');const d=JSON.parse(await f.text());if(!Array.isArray(d.results)||d.results.length>100)throw Error('Invalid report');
 if(d.format==='pack-browser-benchmark-v1'){if(!['legacy','public'].includes(d.site)||d.results.some(r=>typeof r.name!=='string'||!Number.isFinite(r.meanMs)||!Number.isFinite(r.units)))throw Error('Invalid browser report');box.replaceChildren(node('p','Imported '+d.site+' browser report. Compare only matching workloads and record sizes.'),table(['Workload','Imported mean ms','Current mean ms','Difference (current - imported)'],d.results.map(r=>{const own=results.find(x=>x.name===r.name&&x.units===r.units&&x.unitLabel===r.unitLabel);return[r.name,r.meanMs,own?.meanMs,own?round(own.meanMs-r.meanMs):null]})))}
 else{if(!d.environment?.startsWith('isolated GitHub Actions PostgreSQL')||d.results.some(r=>!['read','write','mixed'].includes(r.workload)||![1,5,10,20].includes(r.clients)||!Number.isFinite(r.transactions_per_second)||!Number.isFinite(r.average_latency_ms)))throw Error('Invalid isolated database report');box.replaceChildren(node('p','Isolated synthetic PostgreSQL benchmark — not hosted production capacity.'),table(['Workload','Concurrent clients','Transactions/sec','Average ms','Failed'],d.results.map(r=>[r.workload,r.clients,r.transactions_per_second,r.average_latency_ms,r.failed_transactions])))}
 $('benchImportStatus').textContent='Report imported locally.';
 }catch(e){$('benchImportStatus').textContent=e.message}}
async function verify(){try{if(!window.CONNECTHUB||!window.supabase)throw Error('Official app client unavailable');db=window.supabase.createClient(CONNECTHUB.url,CONNECTHUB.key);const a=await db.auth.getSession();if(a.error||!a.data.session)throw Error('Sign in to the designated owner account');const r=await db.rpc('pack_test_lab151',{p_action:'status'});if(r.error)throw Error('Owner authorization required');authorized=true;$('benchWorkspace').hidden=false;$('benchGate').hidden=true;$('benchState').textContent='Owner verified';$('benchState').className='pill good';$('benchSite').textContent='Current site: '+site;controls()}catch(e){authorized=false;$('benchWorkspace').hidden=true;$('benchGate').hidden=false;$('benchGateText').textContent=e.message;$('benchState').textContent='Access unavailable';controls()}}
$('benchStart').onclick=run;$('benchAssets').onclick=assets;$('benchStop').onclick=()=>{stop=true;if(controller)controller.abort();message('Stopping after current operation…')};$('benchExport').onclick=download;$('benchImport').onchange=importFile;$('benchRetry').onclick=verify;verify();
})();
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
const start=source.indexOf('function stableStage(');assert.notEqual(start,-1,'stage helper exists');
let depth=0,end=-1;
for(let i=source.indexOf('{',start);i<source.length;i++){if(source[i]==='{')depth++;else if(source[i]==='}'&&--depth===0){end=i+1;break}}
assert.ok(end>start,'stage helper can be isolated');
function harness({connected=false,phase='recovering'}={}){
 const el={dataset:{},attrs:{},textContent:'',setAttribute(k,v){this.attrs[k]=v}};
 const c={phase,recovery:{closed:false,stage:'idle'},pc:{connectionState:connected?'connected':'disconnected',iceConnectionState:connected?'connected':'disconnected'}};
 const live=x=>x===c&&!x.recovery.closed;
 const stableHistoryRecord=()=>{};
 const run=new Function('stableLive','stableConnected','stable
}
const h=harness();
assert.equal(h.stage(h.c,'diagnosing','Checking connection'),true);
assert.equal(h.el.dataset.stage,'diagnosing');assert.equal(h.el.textContent,'Checking connection');
assert.equal(h.stage(h.c,'optimizing','Adjusting media'),true);assert.equal(h.el.dataset.stage,'optimizing');
assert.equal(h.stage(h.c,'reconnecting','Reconnecting'),true);assert.equal(h.el.dataset.stage,'reconnecting');
assert.equal(h.stage(h.c,'restored','Restored'),false,'cannot claim restored while disconnected');
const good=harness({connected:true,phase:'connected'});
assert.equal(good.stage(good.c,'restored','Connection restored'),true);assert.equal(good.el.dataset.stage,'restored');
assert.equal(good.stage(good.c,'waiting','Offline'),true);assert.equal(good.el.dataset.stage,'waiting');
good.c.recovery.closed=true;assert.equal(good.stage(good.c,'diagnosing','stale'),false,'teardown blocks stale updates');assert.equal(good.el.textContent,'Offline');
assert.equal(h.stage(h.c,'reconnecting','wrong phase'),true);
h.c.phase='ended';assert.equal(h.stage(h.c,'reconnecting','stale'),false,'ended call cannot update');
console.log('Nova recovery stage tests passed: diagnosing, optimizing, reconnecting, waiting, connected-only restored, teardown guard');
,'stableHistoryRecord',source.slice(start,end)+';return stableStage;');
 return {c,el,stage:run(live,x=>live(x)&&connected,()=>el,stableHistoryRecord)};
}
const h=harness();
assert.equal(h.stage(h.c,'diagnosing','Checking connection'),true);
assert.equal(h.el.dataset.stage,'diagnosing');assert.equal(h.el.textContent,'Checking connection');
assert.equal(h.stage(h.c,'optimizing','Adjusting media'),true);assert.equal(h.el.dataset.stage,'optimizing');
assert.equal(h.stage(h.c,'reconnecting','Reconnecting'),true);assert.equal(h.el.dataset.stage,'reconnecting');
assert.equal(h.stage(h.c,'restored','Restored'),false,'cannot claim restored while disconnected');
const good=harness({connected:true,phase:'connected'});
assert.equal(good.stage(good.c,'restored','Connection restored'),true);assert.equal(good.el.dataset.stage,'restored');
assert.equal(good.stage(good.c,'waiting','Offline'),true);assert.equal(good.el.dataset.stage,'waiting');
good.c.recovery.closed=true;assert.equal(good.stage(good.c,'diagnosing','stale'),false,'teardown blocks stale updates');assert.equal(good.el.textContent,'Offline');
assert.equal(h.stage(h.c,'reconnecting','wrong phase'),true);
h.c.phase='ended';assert.equal(h.stage(h.c,'reconnecting','stale'),false,'ended call cannot update');
console.log('Nova recovery stage tests passed: diagnosing, optimizing, reconnecting, waiting, connected-only restored, teardown guard');

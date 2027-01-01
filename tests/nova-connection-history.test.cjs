const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
function extract(name){const start=source.indexOf('function '+name+'(');assert.notEqual(start,-1,name+' exists');let d=0,end=-1;for(let i=source.indexOf('{',start);i<source.length;i++){if(source[i]==='{')d++;else if(source[i]==='}'&&--d===0){end=i+1;break}}assert.ok(end>start,name+' closes');return source.slice(start,end)}
const values=new Map();const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v))};
const key='pack.nova.connection-history.v1';let renders=0;
const read=new Function('localStorage','STABLE_HISTORY_KEY',extract('stableHistoryRead')+';return stableHistoryRead;')(localStorage,key);
const record=new Function('localStorage','STABLE_HISTORY_KEY','stableHistoryRead','stableHistoryRender',extract('stableHistoryRecord')+';return stableHistoryRecord;')(localStorage,key,read,()=>renders++);
assert.deepEqual(read(),[]);
values.set(key,JSON.stringify([{time:10,event:'Call connected',detail:'ok'},{time:'bad',event:'Device offline'},{time:11,event:4},null]));
assert.deepEqual(read(),[{time:10,event:'Call connected',detail:'ok'}],'malformed and partial records are discarded');
record('Connection interrupted','x'.repeat(180));
let items=read();assert.equal(items.length,2);assert.equal(items[0].event,'Connection interrupted');assert.equal(items[0].detail.length,140);assert.ok(items[0].time>0);assert.equal(renders,1);
values.set(key,JSON.stringify(Array.from({length:35},(_,i)=>({time:100-i,event:'event-'+i,detail:''}))));
assert.equal(read().length,30,'history is capped at thirty records');
record('Recovery attempt','Trying again');items=read();assert.equal(items.length,30);assert.equal(items[0].event,'Recovery attempt');
values.set(key,'not valid JSON');assert.deepEqual(read(),[],'corrupt storage safely resets to an empty local history');
console.log('Nova connection history tests passed: local storage validation, bounded history, safe truncation and corruption recovery');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
function extract(name){const start=source.indexOf('function '+name+'(');assert.notEqual(start,-1,name+' exists');let d=0,end=-1;for(let i=source.indexOf('{',start);i<source.length;i++){if(source[i]==='{')d++;else if(source[i]==='}'&&--d===0){end=i+1;break}}assert.ok(end>start,name+' closes');return source.slice(start,end)}
const run=new Function(extract('stablePatternInsight')+';return stablePatternInsight;')();
const now=Date.now(),event=(name,detail='',age=1000)=>({time:now-age,event:name,detail});
assert.equal(run([],now).kind,'healthy');
assert.equal(run([event('Device offline'),event('Device offline')],now).kind,'network');
assert.equal(run([event('Connection interrupted'),event('Connection interrupted'),event('Connection interrupted')],now).kind,'network');
assert.equal(run([event('Recovery attempt'),event('Recovery attempt'),event('Recovery attempt'),event('Recovery attempt'),event('Recovery attempt')],now).kind,'network');
assert.equal(run([event('Recovery attempt'),event('Recovery attempt')],now).kind,'watch');
assert.equal(run([event('Device event','Camera disconnected'),event('Device event','Microphone disconnected')],now).kind,'device','device issues take priority over network noise');
assert.equal(run([event('Device offline','',8*86400000),event('Connection interrupted','',8*86400000)],now).kind,'healthy','events older than seven days are ignored');
assert.equal(run([event('Device offline','',-1000),event('Device offline','',-2000)],now).kind,'healthy','future-dated records are ignored');
assert.equal(run([{time:NaN,event:'Device offline'},{time:now,event:'not a known event'}],now).kind,'healthy');
console.log('Nova pattern detection tests passed: device, network and watch thresholds plus seven-day and invalid-event filtering');
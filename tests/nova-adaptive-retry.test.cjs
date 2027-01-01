const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
function extract(name){const start=source.indexOf('function '+name+'(');assert.notEqual(start,-1,name+' exists');const open=source.indexOf('(',start);let parens=0,close=-1;for(let i=open;i<source.length;i++){if(source[i]==='(')parens++;else if(source[i]===')'&&--parens===0){close=i;break}}assert.ok(close>open,name+' parameters close');const body=source.indexOf('{',close);let depth=0,end=-1;for(let i=body;i<source.length;i++){if(source[i]==='{')depth++;else if(source[i]==='}'&&--depth===0){end=i+1;break}}assert.ok(end>body,name+' body closes');return source.slice(start,end)}
const run=new Function(extract('stableRetryPlan')+';return stableRetryPlan;')();
const delays=[4000,8000,14000,22000,32000,45000];
for(let i=0;i<delays.length;i++)assert.deepEqual(run({failed:true,attempts:i}),{wait:false,exhausted:false,delay:delays[i]});
assert.deepEqual(run({attempts:6}),{wait:true,exhausted:true,delay:0});
assert.deepEqual(run({connecting:true,attempts:0,elapsed:2000}),{wait:true,exhausted:false,delay:15000});
assert.deepEqual(run({connecting:true,failed:true,attempts:2,elapsed:2000}),{wait:false,exhausted:false,delay:14000},'a failed state takes precedence over the connecting grace period');
assert.deepEqual(run({disconnected:true,elapsed:3000,attempts:1}),{wait:true,exhausted:false,delay:8000});
assert.deepEqual(run({disconnected:true,elapsed:9000,attempts:1}),{wait:false,exhausted:false,delay:8000});
assert.deepEqual(run({attempts:-10}),{wait:false,exhausted:false,delay:4000});
assert.deepEqual(run({attempts:2.9}),{wait:false,exhausted:false,delay:14000});
console.log('Nova adaptive retry tests passed: graduated delays, connecting/disconnected grace, failure priority and bounded exhaustion');
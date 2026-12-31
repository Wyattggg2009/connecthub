const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
const start=source.indexOf('function stableRetryPlan(');assert.notEqual(start,-1);
let depth=0,end=-1;for(let i=source.indexOf('{',start);i<source.length;i++){if(source[i]==='{')depth++;else if(source[i]==='}'&&--depth===0){end=i+1;break}}
assert.ok(end>start);
const plan=new Function(source.slice(start,end)+';return stableRetryPlan;')();
assert.deepEqual(plan({connecting:true,elapsed:5000}),{wait:true,exhausted:false,delay:15000});
assert.deepEqual(plan({disconnected:true,elapsed:3000}),{wait:true,exhausted:false,delay:8000});
assert.equal(plan({failed:true,elapsed:1000,attempts:0}).delay,4000);
assert.equal(plan({failed:true,elapsed:10000,attempts:1}).delay,8000);
assert.equal(plan({failed:true,elapsed:20000,attempts:3}).delay,22000);
assert.equal(plan({failed:true,elapsed:40000,attempts:6}).exhausted,true);
assert.equal(plan({failed:true,elapsed:10000,attempts:5}).delay,45000);
console.log('Nova adaptive retry tests passed: startup grace, disconnect grace, escalating backoff, six-attempt stop');

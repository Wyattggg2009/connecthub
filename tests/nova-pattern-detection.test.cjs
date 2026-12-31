const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','pack-call-stability.js'),'utf8');
const start=source.indexOf('function stablePatternInsight(');assert.notEqual(start,-1);
let depth=0,end=-1;for(let i=source.indexOf('{',start);i<source.length;i++){if(source[i]==='{')depth++;else if(source[i]==='}'&&--depth===0){end=i+1;break}}
const fn=new Function(source.slice(start,end)+';return stablePatternInsight;')();
const now=Date.now();
assert.equal(fn([],now).kind,'healthy');
assert.equal(fn([{time:now,event:'Connection interrupted'},{time:now,event:'Connection interrupted'},{time:now,event:'Connection interrupted'}],now).kind,'network');
assert.equal(fn([{time:now,event:'Device offline'},{time:now,event:'Device offline'}],now).kind,'network');
assert.equal(fn([{time:now,event:'Recovery attempt'},{time:now,event:'Recovery attempt'}],now).kind,'watch');
assert.equal(fn([{time:now-8*86400000,event:'Connection interrupted'}],now).kind,'healthy');
assert.equal(fn([{time:now,event:'Connection interrupted',detail:'Camera disconnected'},{time:now,event:'Connection interrupted',detail:'Microphone disconnected'}],now).kind,'device');
console.log('Nova recurring-problem pattern tests passed');

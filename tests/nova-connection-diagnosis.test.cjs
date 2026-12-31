const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
const start=source.indexOf('function stableCallDiagnosis(');assert.notEqual(start,-1);
let depth=0,end=-1;for(let i=source.indexOf('{',start);i<source.length;i++){if(source[i]==='{')depth++;else if(source[i]==='}'&&--depth===0){end=i+1;break}}
assert.ok(end>start);
const run=new Function(source.slice(start,end)+';return stableCallDiagnosis;')();
assert.match(run({},null,null,null,false,true),/Device is offline/);
assert.match(run({iceConnectionState:'failed'},null,null,null,true,true),/firewall or network policy may be restricting/);
assert.match(run({iceConnectionState:'failed'},null,null,null,true,false),/relay server is not configured/);
assert.match(run({iceConnectionState:'disconnected'},null,null,null,true,true),/lost its network path/);
assert.match(run({iceConnectionState:'connected'},{},null,null,true,true),/A network path is active/);
assert.match(run({iceConnectionState:'connected'},{},{candidateType:'relay'},{candidateType:'srflx'},true,true),/using a relay path/);
assert.match(run({iceConnectionState:'connected'},{},{candidateType:'host'},{candidateType:'host'},true,true),/direct local-network path/);
assert.match(run({iceConnectionState:'connected'},{},{candidateType:'srflx'},{candidateType:'srflx'},true,true),/direct internet path/);
console.log('Nova connection diagnosis tests passed: offline, failed negotiation, network-policy possibility, relay, direct paths');

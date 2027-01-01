const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
function extract(name){const start=source.indexOf('function '+name+'(');assert.notEqual(start,-1,name+' exists');let d=0,end=-1;for(let i=source.indexOf('{',start);i<source.length;i++){if(source[i]==='{')d++;else if(source[i]==='}'&&--d===0){end=i+1;break}}assert.ok(end>start,name+' closes');return source.slice(start,end)}
const insight=new Function(extract('stablePatternInsight')+';return stablePatternInsight;')();
const profile=new Function('stablePatternInsight',extract('stableSelfHealingProfile')+';return stableSelfHealingProfile;')(insight);
const now=Date.now(),e=(event,detail='')=>({time:now-1000,event,detail});
const normal=profile([]);assert.equal(normal.mode,'auto');assert.equal(normal.audioBitrate,64000);
const watch=profile([e('Recovery attempt'),e('Recovery attempt')]);assert.equal(watch.mode,'auto');assert.equal(watch.audioBitrate,48000);
const network=profile([e('Device offline'),e('Device offline')]);assert.equal(network.mode,'low');assert.equal(network.audioBitrate,32000);
const devices=profile([e('Device interrupted','Camera disconnected'),e('Device interrupted','Microphone disconnected')]);assert.equal(devices.mode,'auto');assert.equal(devices.audioBitrate,64000);
const saver=profile([],true);assert.equal(saver.mode,'low');assert.equal(saver.audioBitrate,32000);assert.match(saver.reason,/Data Saver is enabled/);
console.log('Nova self-healing tests passed: healthy, watch, network, device and Data Saver profiles');
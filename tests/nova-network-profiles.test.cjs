const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','pack-call-stability.js'),'utf8');
function extract(name){
 const start=source.indexOf('function '+name+'(');
 assert.notEqual(start,-1,name+' exists');
 let depth=0,end=-1;
 for(let i=source.indexOf('{',start);i<source.length;i++){
  if(source[i]==='{')depth++;
  else if(source[i]==='}'&&--depth===0){end=i+1;break}
 }
 assert.ok(end>start,name+' closes');
 return source.slice(start,end);
}
const audioFn=extract('stableAudioBitrate');
const policyFn=extract('stableNovaProfilePolicy');
const prefsFn=extract('stableNovaPrefs');
const saveFn=extract('stableSaveNovaPrefs');
const audio=new Function(audioFn+';return stableAudioBitrate;')();
const policy=new Function('stableAudioBitrate',policyFn+';return stableNovaProfilePolicy;')(audio);
assert.deepEqual(policy('restricted','ultra'),{tier:'survival',audioBitrate:24000,cap:'survival',label:'Restricted network'});
assert.deepEqual(policy('mobile','ultra'),{tier:'ultra',audioBitrate:32000,cap:'low',label:'Mobile data'});
assert.deepEqual(policy('mobile','survival'),{tier:'survival',audioBitrate:24000,cap:'survival',label:'Mobile data'});
assert.deepEqual(policy('wifi','high'),{tier:'high',audioBitrate:64000,cap:null,label:'Wi-Fi'});
assert.deepEqual(policy('auto','normal'),{tier:'normal',audioBitrate:48000,cap:null,label:'Automatic'});
let stored='{"autoRecovery":false,"optimization":"aggressive","dataSaver":true,"networkProfile":"restricted"}';
const localStorage={getItem:()=>stored,setItem:(_k,v)=>{stored=v}};
const prefs=new Function('localStorage','STABLE_NOVA_PREFS_KEY',prefsFn+';return stableNovaPrefs;')(localStorage,'nova');
assert.deepEqual(prefs(),{autoRecovery:false,optimization:'aggressive',dataSaver:true,networkProfile:'restricted'});
const save=new Function('localStorage','STABLE_NOVA_PREFS_KEY',saveFn+';return stableSaveNovaPrefs;')(localStorage,'nova');
assert.deepEqual(save({autoRecovery:false,optimization:'invalid',dataSaver:true,networkProfile:'unknown'}),{autoRecovery:false,optimization:'balanced',dataSaver:true,networkProfile:'auto'});
assert.deepEqual(JSON.parse(stored),{autoRecovery:false,optimization:'balanced',dataSaver:true,networkProfile:'auto'});
stored='{bad json';
assert.deepEqual(prefs(),{autoRecovery:true,optimization:'balanced',dataSaver:false,networkProfile:'auto'});
console.log('Nova network profile and settings tests passed: restricted/mobile/Wi-Fi/auto caps, voice bitrate, persistence and invalid-value fallback');

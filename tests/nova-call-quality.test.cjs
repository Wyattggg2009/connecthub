const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
function extract(name){
 const start=source.indexOf('function '+name+'(');
 assert.notEqual(start,-1,name+' exists');
 let open=source.indexOf('{',start),depth=0,end=-1;
 for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;else if(source[i]==='}'&&--depth===0){end=i+1;break}}
 assert.ok(end>start,name+' closes');
 return source.slice(start,end);
}
const tierFn=extract('stableNetworkTier');
const qualityStart=source.indexOf('async function stableQuality(');
assert.notEqual(qualityStart,-1,'stableQuality exists');
let depth=0,qualityEnd=-1;
for(let i=source.indexOf('{',qualityStart);i<source.length;i++){if(source[i]==='{')depth++;else if(source[i]==='}'&&--depth===0){qualityEnd=i+1;break}}
assert.ok(qualityEnd>qualityStart,'stableQuality closes');
const qualityFn=source.slice(qualityStart,qualityEnd);
const tiers=new Function(tierFn+';return stableNetworkTier;')();
assert.equal(tiers({currentRoundTripTime:.7},{},{},{jitter:.08}),'survival');
assert.equal(tiers({currentRoundTripTime:.4},{},{},{jitter:.04}),'low');
assert.equal(tiers({currentRoundTripTime:.25},{},{qualityLimitationReason:'cpu'},{}),'normal');
assert.equal(tiers({currentRoundTripTime:.08,availableOutgoingBitrate:12000000},{fractionLost:0},{},{jitter:.005}),'ultra');
assert.equal(tiers({currentRoundTripTime:.12,availableOutgoingBitrate:7000000},{fractionLost:0},{},{jitter:.005}),'full');
assert.equal(tiers({currentRoundTripTime:.16,availableOutgoingBitrate:3500000},{fractionLost:0},{},{jitter:.005}),'high');
function harness({mode='auto',lastMode='high'}={}){
 const c={video:true,share:null,recovery:{qualityBusy:false,mode,lastMode,weak:0,good:0,audioBitrate:64000,audioWeak:0,audioGood:0}};
 const r=c.recovery;let tier='survival',applied=[],audio=[];
 const stats={forEach(fn){fn({type:'candidate-pair',nominated:true,state:'succeeded',currentRoundTripTime:.7,availableOutgoingBitrate:100000});},get(){return null}};
 const pc={getStats:async()=>stats};c.pc=pc;
 const stableNovaPrefs=()=>({networkProfile:'auto',dataSaver:false,optimization:'balanced'});
 const stableNovaProfilePolicy=(_profile,current)=>({audioBitrate:current==='survival'?24000:64000,cap:null,label:'Automatic'});
 const stableDashboardRender=()=>{},stableHistoryRecord=()=>{};
 const stableConnected=()=>true,stableLive=()=>true,stableNetworkTier=()=>tier,stableAudioBitrate=t=>t==='survival'?24000:t==='low'?32000:t==='normal'?48000:64000;
 const stableAudioPriority=async(_c,b)=>{audio.push(b);r.audioBitrate=b};
 const stableApplyQuality=async(_c,m)=>{applied.push(m);r.lastMode=m};
 const stableStatus=()=>{};
 const run=new Function('stableConnected','call','stableLive','stableNetworkTier','stableAudioBitrate','stableAudioPriority','stableApplyQuality','stableStatus','PACK_VIDEO_ORDER','stableNovaPrefs','stableNovaProfilePolicy','stableDashboardRender','stableHistoryRecord','stableQuality',qualityFn+';return stableQuality;');
 const fn=run(stableConnected,c,stableLive,stableNetworkTier,stableAudioBitrate,stableAudioPriority,stableApplyQuality,stableStatus,['survival','low','normal','high','full','ultra'],stableNovaPrefs,stableNovaProfilePolicy,stableDashboardRender,stableHistoryRecord);
 return {c,r,applied,audio,setTier:t=>tier=t,run:()=>fn(c)};
}
(async()=>{
 const down=harness();await down.run();assert.deepEqual(down.applied,['survival'],'severe degradation triggers fast downshift');assert.equal(down.audio.at(-1),24000,'voice bitrate is protected');
 const up=harness({lastMode:'low'});up.setTier('high');for(let i=0;i<4;i++)await up.run();assert.deepEqual(up.applied,[],'quality does not jump up on one good sample');await up.run();assert.deepEqual(up.applied,['normal'],'quality improves one step after five stable samples');
 const manual=harness({mode:'low',lastMode:'low'});manual.setTier('survival');await manual.run();assert.deepEqual(manual.applied,['low'],'manual quality preference remains respected');
 console.log('Nova call quality tests passed: tier thresholds, rapid downshift, gradual recovery, voice priority, manual mode');
})().catch(error=>{console.error(error);process.exitCode=1;});

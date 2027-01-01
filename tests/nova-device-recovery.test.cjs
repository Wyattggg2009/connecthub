const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','pack-call-stability.js'),'utf8');
const start=source.indexOf('async function stableRecoverDevice(');
assert.notEqual(start,-1,'Nova recovery function exists');
let depth=0,end=-1,opened=false;
for(let i=source.indexOf('{',start);i<source.length;i++){if(source[i]==='{'){depth++;opened=true}else if(source[i]==='}'&&--depth===0&&opened){end=i+1;break}}
assert.ok(end>start,'Nova recovery function can be isolated');
const fn=source.slice(start,end);
function harness({devices=[],muted=false,permissionError=null,replaceError=null}={}){
 const c={phase:'connected',video:true,share:null,pc:{signalingState:'stable'},stream:{getTracks:()=>[track]},recovery:{closed:false,deviceRecoveryAttempts:{audio:0,video:0},deviceRecoveryBusy:{audio:false,video:false}}};
 const track={kind:'video',enabled:!muted,readyState:'ended',getSettings:()=>({deviceId:'gone'})};
 const messages=[];let enumerations=0,replacements=0;
 const navigator={mediaDevices:{enumerateDevices:async()=>{enumerations++;return devices}}};
 const stableLive=x=>x===c&&!x.recovery.closed;
 const stableStatus=(x,m)=>messages.push(m);
 const stable$=()=>({disabled:false});
 const pcReplace=async(kind,id,options)=>{replacements++;assert.equal(kind,'video');assert.equal(options.recovery,true);if(permissionError)throw Object.assign(new Error('blocked'),{name:permissionError});if(replaceError)throw new Error('switch failed');};
 const stableStage=(target,stage,message)=>messages.push(message);
 const stableConnected=()=>false;
 const run=new Function('navigator','call','stableLive','stableStatus','stable
}
(async()=>{
 const ok=harness({devices:[{kind:'videoinput',deviceId:'new-camera'}]});
 assert.equal(await ok.recover(ok.c,'video',ok.track),true);
 assert.equal(ok.replacements,1);
 assert.match(ok.messages.at(-1),/restored by Nova/);
 const muted=harness({devices:[{kind:'videoinput',deviceId:'new-camera'}],muted:true});
 assert.equal(await muted.recover(muted.c,'video',muted.track),false);
 assert.equal(muted.replacements,0);
 const missing=harness();
 assert.equal(await missing.recover(missing.c,'video',missing.track),false);
 assert.equal(await missing.recover(missing.c,'video',missing.track),false);
 assert.equal(await missing.recover(missing.c,'video',missing.track),false);
 assert.equal(missing.enumerations,2,'automatic recovery is bounded to two attempts');
 const denied=harness({devices:[{kind:'videoinput',deviceId:'new-camera'}],permissionError:'NotAllowedError'});
 assert.equal(await denied.recover(denied.c,'video',denied.track),false);
 assert.match(denied.messages.at(-1),/browser permission is blocked/);
 console.log('Nova device recovery tests passed: success, muted guard, bounded retries, permission denial');
})().catch(error=>{console.error(error);process.exitCode=1;});
,'pcReplace','stableStage','stableConnected',fn+';return stableRecoverDevice;');
 return {c,track,messages,get enumerations(){return enumerations},get replacements(){return replacements},recover:run(navigator,c,stableLive,stableStatus,stable$,pcReplace,stableStage,stableConnected)};
}
(async()=>{
 const ok=harness({devices:[{kind:'videoinput',deviceId:'new-camera'}]});
 assert.equal(await ok.recover(ok.c,'video',ok.track),true);
 assert.equal(ok.replacements,1);
 assert.match(ok.messages.at(-1),/restored by Nova/);
 const muted=harness({devices:[{kind:'videoinput',deviceId:'new-camera'}],muted:true});
 assert.equal(await muted.recover(muted.c,'video',muted.track),false);
 assert.equal(muted.replacements,0);
 const missing=harness();
 assert.equal(await missing.recover(missing.c,'video',missing.track),false);
 assert.equal(await missing.recover(missing.c,'video',missing.track),false);
 assert.equal(await missing.recover(missing.c,'video',missing.track),false);
 assert.equal(missing.enumerations,2,'automatic recovery is bounded to two attempts');
 const denied=harness({devices:[{kind:'videoinput',deviceId:'new-camera'}],permissionError:'NotAllowedError'});
 assert.equal(await denied.recover(denied.c,'video',denied.track),false);
 assert.match(denied.messages.at(-1),/browser permission is blocked/);
 console.log('Nova device recovery tests passed: success, muted guard, bounded retries, permission denial');
})().catch(error=>{console.error(error);process.exitCode=1;});

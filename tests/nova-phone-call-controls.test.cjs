const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'..','pack-nova-polish.css'),'utf8');
const groupCss=fs.readFileSync(path.join(__dirname,'..','pack-same-room.css'),'utf8');
const groupJs=fs.readFileSync(path.join(__dirname,'..','pack-group-call-hyperlink7.js'),'utf8');
function between(source,startToken,endToken){
 const start=source.indexOf(startToken);assert.notEqual(start,-1,startToken+' exists');
 const end=source.indexOf(endToken,start);assert.ok(end>start,endToken+' follows '+startToken);
 return source.slice(start,end).trim();
}
const speakerFn=between(app,'async function packToggleSpeaker(){','\nfunction packToggleHold()');
const holdFn=between(app,'function packToggleHold(){','\nfunction callUI(c,incoming)');
function button(initial=''){
 const label={textContent:initial},attrs={};
 return {attrs,label,setAttribute:(k,v)=>{attrs[k]=String(v)},querySelector:()=>label};
}
function harness({sink=true,select=true}={}){
 const outputCalls=[],notices=[],toolCalls=[];
 const ui={
  remoteVideo:{muted:false,...(sink?{setSinkId:async id=>{outputCalls.push(id)}}:{})},
  callAudioQuick:button('Speaker'),hold:button('Hold'),mute:button('Mute'),
  callDevices:{hidden:true,scrollIntoView:()=>{}},callOutputDevice:{value:''}
 };
 const microphone={enabled:true,readyState:'live'};
 const speaker={speakerphone:false,stream:{getAudioTracks:()=>[microphone]}};
 const nav={mediaDevices:{
  ...(select?{selectAudioOutput:async()=>({deviceId:'speaker-1',label:'Built-in Speakers'})}:{}),
  enumerateDevices:async()=>[{kind:'audiooutput',deviceId:'speaker-2',label:'Built-in Speaker'}]
 }};
 const $=id=>ui[id];
 const fn=new Function('navigator','call','$','packSetCallTools','pcDevices','notice','callStatus',speakerFn+'\n'+holdFn+'\nreturn {packToggleSpeaker,packToggleHold};');
 const funcs=fn(nav,speaker,$,open=>toolCalls.push(open),async()=>{},message=>notices.push(message),message=>notices.push('status:'+message));
 return {ui,speaker,funcs,outputCalls,notices,toolCalls};
}
(async()=>{
 const h=harness();
 await h.funcs.packToggleSpeaker();
 assert.deepEqual(h.outputCalls,['speaker-1'],'Speaker control routes remote audio to the chosen output');
 assert.equal(h.speaker.speakerphone,true);
 assert.equal(h.ui.callAudioQuick.attrs['aria-pressed'],'true');
 assert.equal(h.ui.callAudioQuick.label.textContent,'Speaker on');
 await h.funcs.packToggleSpeaker();
 assert.deepEqual(h.outputCalls,['speaker-1',''],'Speaker off returns audio to the browser default');
 assert.equal(h.speaker.speakerphone,false);
 assert.equal(h.ui.callAudioQuick.attrs['aria-pressed'],'false');
 const held=h.speaker.stream.getAudioTracks()[0],remote=h.ui.remoteVideo;
 h.funcs.packToggleHold();
 assert.equal(h.speaker.held,true);
 assert.equal(held.enabled,false);
 assert.equal(remote.muted,true);
 assert.equal(h.ui.hold.label.textContent,'Resume');
 assert.equal(h.ui.hold.attrs['aria-pressed'],'true');
 assert.equal(h.ui.mute.label.textContent,'Unmute');
 h.funcs.packToggleHold();
 assert.equal(h.speaker.held,false);
 assert.equal(held.enabled,true);
 assert.equal(remote.muted,false);
 assert.equal(h.ui.hold.label.textContent,'Hold');
 assert.equal(h.ui.hold.attrs['aria-pressed'],'false');
 const fallback=harness({sink:false,select:false});
 await fallback.funcs.packToggleSpeaker();
 assert.deepEqual(fallback.toolCalls,[true],'Unsupported browsers open device settings rather than claiming speaker routing worked');
 assert.equal(fallback.ui.callDevices.hidden,false);
 assert.match(fallback.notices.join(' '),/speaker and Bluetooth routing to your phone/i);
 assert.match(html,/id="hold"/);
 assert.match(app,/\$\('callAudioQuick'\)\.onclick=\(\)=>\{void packToggleSpeaker\(\)\}/);
 assert.match(app,/button\('hold',packToggleHold\)/);
 assert.match(css,/Keep the status overlay out of the grid/);
 assert.match(groupCss,/Nova Meet-style group room/);
 assert.match(groupJs,/v\.controls=false/);
 assert.doesNotMatch(groupJs,/v\.controls=true/);
 console.log('Nova phone calls passed: speaker routing, default-output return, hold/resume, unsupported-browser fallback, and Meet stage invariants.');
})().catch(error=>{console.error(error);process.exitCode=1;});

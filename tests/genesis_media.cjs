// Real local Chromium WebRTC transport with synthetic camera/mic. No hosted signaling or TURN.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
// Feed Chromium a repeatable fake camera across consecutive capture sessions.
function writeCameraFixture(directory) {
  const width = 320;
  const height = 240;
  const lumaSize = width * height;
  const frame = Buffer.alloc(lumaSize * 3 / 2, 128);
  frame.fill(120, 0, lumaSize);
  const frameMarker = Buffer.from('FRAME\n');
  const frames = [Buffer.from(`YUV4MPEG2 W${width} H${height} F30:1 Ip A1:1 C420\n`)];
  for (let i = 0; i < 30; i++) frames.push(frameMarker, frame);
  const filename = path.join(directory, 'camera.y4m');
  fs.writeFileSync(filename, Buffer.concat(frames));
  return filename;
}
const extract = (file, name) => {
  const lines = fs.readFileSync(path.join(root, file), 'utf8').split('\n');
  const start = lines.findIndex(line => line.startsWith('function ' + name + '(') || line.startsWith('async function ' + name + '(') || line.startsWith('const ' + name + '='));
  assert.notEqual(start, -1, name);
  if (!lines[start].endsWith('{')) return lines[start];
  const end = lines.findIndex((line,index)=>index>start&&(line==='}'||line==='};'));
  assert.notEqual(end, -1, name);
  return lines.slice(start, end + 1).join('\n');
};
const code=[
"var $=id=>document.getElementById(id),ng$=$,stable$=$;var call=null,peer=null,contacts=[],ngPreflight=null,ngAudioContext=null,ngMeterFrame=0,ngPreflightGeneration=0,ngPrefs={lowData:false};var selectPeer=async()=>{},callStatus=()=>{};const stableHistoryRecord=()=>{};const stableDevicePrefs=()=>({});const notice=()=>{};const report=error=>{window.screenError=error.message};const stableQuality=async()=>{};",
...['stableLive','stableConnected','stableStatus','stableStage','stableRetryPlan','stableAudioConstraints','stableVideoConstraints','stableMedia','stableTick'].map(n=>extract('pack-call-stability.js',n)),
...['stableHistoryRecord'].map(n=>extract('pack-call-stability.js',n)),
...['stableAudioBitrate','stableNetworkTier'].map(n=>extract('pack-call-stability.js',n)),
...['ngStopTest','ngTestMedia'].map(n=>extract('pack-nextgen.js',n)),
...['toggleTrack','packCallSetFullscreen','packCallExitFullscreen','packCallToggleFullscreen','packCallMinimize','packSetCallTools','packReturnToCall','packCallWireView'].map(n=>extract('app.js',n)),
...['extraScreenDraw','extraScreenComposite','extraScreenUnavailable','extraScreenStatus','extraScreenPresentation','extraScreenClearPreview','extraScreenRelease','extraScreenButton','extraScreen','extraScreenStop'].map(n=>extract('extras.js',n)),
fs.readFileSync(path.join(root,'pack-nova-engine.js'),'utf8'),
"packCallWireView();"
].join('\n');
const source=fs.readFileSync(path.join(root,'index.html'),'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace('</body>','<video id="remote" autoplay muted playsinline hidden></video></body>');
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(source)}
  if(!/^\/[\w.-]+\.css$/.test(url.pathname)){res.writeHead(404);return res.end()}
  const file=path.join(root,url.pathname);
  if(!fs.existsSync(file)){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/css'});
  fs.createReadStream(file).pipe(res);
});
(async()=>{let browser;const directory=fs.mkdtempSync(path.join(os.tmpdir(),'pack-camera-'));try{const videoFixture=writeCameraFixture(directory);await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({args:['--use-fake-device-for-media-stream',`--use-file-for-fake-video-capture=${videoFixture}`,'--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const ctx=await browser.newContext({permissions:['camera','microphone'],serviceWorkers:'block'});await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());const page=await ctx.newPage();page.setDefaultTimeout(12000);await page.goto(origin+'/');await page.addScriptTag({content:code});await page.addScriptTag({content:"(async()=>{\n const $=id=>document.getElementById(id);window.$=$;\n const require=(x,m)=>{if(!x)throw Error(m)};const wait=async(label,fn,ms=15000)=>{const end=performance.now()+ms;while(!await fn()){if(performance.now()>end)throw Error(label+' timed out');await new Promise(r=>setTimeout(r,100))}};\n $('ngPreflightDialog').showModal();await ngTestMedia();require(ngPreflight?.getTracks().length===2,'Preflight tracks missing');const pre=ngPreflight.getTracks();ngStopTest();$('ngPreflightDialog').close();require(pre.every(t=>t.readyState==='ended')&&!$('ngTestVideo').srcObject,'Preflight failed to release');\n // Delayed capture after closing the dialog must be discarded, not reattached.\n const media=navigator.mediaDevices,real=media.getUserMedia.bind(media);let release;media.getUserMedia=async c=>{const s=await real(c);await new Promise(r=>release=r);window.delayedTracks=s.getTracks();return s};\n $('ngPreflightDialog').showModal();const pending=ngTestMedia();await wait('Delayed camera capture',()=>!!release);ngStopTest();$('ngPreflightDialog').close();release();await pending;media.getUserMedia=real;require(window.delayedTracks.every(t=>t.readyState==='ended')&&!ngPreflight,'Late capture leaked');\n $('packBoot').hidden=true;\n $('auroraMaintenance').hidden=true;\n $('auth').hidden=true;\n $('callPanel').hidden=false;\n $('activeControls').hidden=false;\n $('incomingControls').hidden=true;\n $('callFullscreen').hidden=false;\n $('callName').textContent='Test contact with a long name';\n const a=new RTCPeerConnection({iceServers:[]}),b=new RTCPeerConnection({iceServers:[]});let stream,otherCamera;try{\n call={video:true};stream=await stableMedia(call);call.stream=stream;for(const t of stream.getTracks())a.addTrack(t,stream);\n const qa=[],qb=[];a.onicecandidate=e=>{if(e.candidate){if(b.remoteDescription)b.addIceCandidate(e.candidate).catch(()=>{});else qb.push(e.candidate)}};b.onicecandidate=e=>{if(e.candidate){if(a.remoteDescription)a.addIceCandidate(e.candidate).catch(()=>{});else qa.push(e.candidate)}};\n const received=new MediaStream();b.ontrack=e=>{received.addTrack(e.track);$('remote').srcObject=received};\n const remote=$('remoteVideo');\n a.ontrack=e=>{remote.srcObject=new MediaStream([e.track]);remote.hidden=false};\n await a.setLocalDescription(await a.createOffer());await b.setRemoteDescription(a.localDescription);for(const c of qb)await b.addIceCandidate(c);\n otherCamera=stream.getVideoTracks()[0].clone();b.addTrack(otherCamera);\n await b.setLocalDescription(await b.createAnswer());await a.setRemoteDescription(b.localDescription);for(const c of qa)await a.addIceCandidate(c);\n await wait('Peer connection',()=>a.connectionState==='connected'&&b.connectionState==='connected'&&received.getTracks().length===2);\n await wait('Inbound audio and video',async()=>{const s=await b.getStats();let audio=false,video=false;s.forEach(r=>{if(r.type==='inbound-rtp'&&r.packetsReceived>0){if((r.kind||r.mediaType)==='audio')audio=true;if((r.kind||r.mediaType)==='video')video=true}});return audio&&video});\n call.pc = a;\n call.recovery = {mediaBusy: false};\n const cameraTrack = stream.getVideoTracks()[0];\n const cameraSender = a.getSenders().find(sender => sender.track === cameraTrack);\n $('localVideo').srcObject = stream;\n $('localVideo').hidden = false;\n await $('localVideo').play();\n const displayCanvas = document.createElement('canvas');\n displayCanvas.width = 640;\n displayCanvas.height = 360;\n const displayContext = displayCanvas.getContext('2d');\n const display = displayCanvas.captureStream(20);\n const displayTrack = display.getVideoTracks()[0];\n const displayTimer = setInterval(() => {\n   displayContext.fillStyle = '#14b42d';\n   displayContext.fillRect(0, 0, 640, 360);\n }, 50);\n const originalDisplay = media.getDisplayMedia;\n try {\n   media.getDisplayMedia = async () => display;\n   await extraScreen();\n   const combined = cameraSender.track;\n   require(combined !== cameraTrack && combined !== displayTrack, 'Expected one combined outgoing track');\n   require($('localVideo').srcObject === stream && cameraTrack.enabled, 'Camera preview or camera was replaced');\n   require($('screenShare').getAttribute('aria-pressed') === 'true', 'Share control state missing');\n   await wait('Shared screen preview and remote face', () => {\n     const preview=$('screenPreview');\n     const shareBounds=preview.getBoundingClientRect(),faceBounds=remote.getBoundingClientRect();\n     return preview.srcObject===display&&preview.videoWidth&&remote.videoWidth&&shareBounds.width>faceBounds.width&&shareBounds.height>faceBounds.height&&faceBounds.left>=shareBounds.left-1&&faceBounds.top>=shareBounds.top-1&&faceBounds.right<=shareBounds.right+1&&faceBounds.bottom<=shareBounds.bottom+1;\n   });\n   const sample = document.createElement('canvas');\n   sample.width = 160;\n   sample.height = 90;\n   const sampleContext = sample.getContext('2d', {willReadFrequently: true});\n   const green = ([red, g, blue]) => g > red + 60 && g > blue + 50;\n   const frame = () => {\n     sampleContext.drawImage($('remote'), 0, 0, 160, 90);\n     return [[24,20],[141,78]].map(([x,y]) => sampleContext.getImageData(x,y,1,1).data);\n   };\n   await wait('Screen and camera inset over WebRTC', () => {\n     const [screen, inset] = frame();\n     return green(screen) && inset[0] > 65 && Math.abs(inset[0] - inset[1]) < 15 && Math.abs(inset[0] - inset[2]) < 15;\n   });\n   toggleTrack('video');\n   await wait('Camera inset hidden while screen remains live', () => frame().every(green));\n   toggleTrack('video');\n   await wait('Camera inset returns', () => { const [screen,inset] = frame(); return green(screen) && !green(inset); });\n   displayTrack.stop();\n   displayTrack.dispatchEvent(new Event('ended'));\n   await wait('Camera sender restored when screen capture ends', () => cameraSender.track === cameraTrack && combined.readyState === 'ended');\n   require($('screenShare').getAttribute('aria-pressed') === 'false' && !window.screenError, 'Screen share did not reset');\n   require(!$('screenPreview').srcObject && $('screenPreview').hidden && !$('callPanel').classList.contains('callSharing'), 'Screen preview survived stopping a share');\n   require(remote.srcObject?.getVideoTracks().length===1,'Stopping share removed the other camera');\n   const userAgent=navigator.userAgent;\n   Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Android SamsungBrowser/29.0'});\n   media.getDisplayMedia=undefined;\n   await extraScreen();\n   require($('screenShareStatus').textContent.includes('Samsung Internet can view shared screens') && cameraSender.track===cameraTrack, 'Samsung fallback affected the active call');\n   Object.defineProperty(navigator,'userAgent',{configurable:true,value:userAgent});\n   const lateDisplay = displayCanvas.captureStream(1);\n   let approveShare;\n   media.getDisplayMedia = () => new Promise(resolve => { approveShare = resolve; });\n   const activeCall = call;\n   const choosing = extraScreen();\n   call = null;\n   try {\n     approveShare(lateDisplay);\n     await choosing;\n     require(lateDisplay.getVideoTracks()[0].readyState === 'ended', 'Screen capture survived the end of the call');\n     require(cameraSender.track === cameraTrack, 'A delayed screen chooser changed the call');\n   } finally {\n     call = activeCall;\n     lateDisplay.getTracks().forEach(track => track.stop());\n   }\n } finally {\n   if (call.share) await extraScreenStop(call);\n   displayTrack.stop();\n   clearInterval(displayTimer);\n   media.getDisplayMedia = originalDisplay;\n }\n toggleTrack('audio');require(!stream.getAudioTracks()[0].enabled&&$('mute').getAttribute('aria-pressed')==='true','Mute failed');toggleTrack('audio');require(stream.getAudioTracks()[0].enabled,'Unmute failed');toggleTrack('video');require(!stream.getVideoTracks()[0].enabled,'Camera off failed');toggleTrack('video');require(stream.getVideoTracks()[0].enabled,'Camera on failed');packCallMinimize(true);require($('callPanel').classList.contains('callMini'),'Minimize failed');packCallMinimize(false);require(!$('callPanel').classList.contains('callMini'),'Expand failed');return {preflight:'passed',lateCapture:'released',localAudio:'packets received',localVideo:'packets received',screenAndCamera:'passed',mute:'passed',camera:'passed',dock:'passed'}\n }finally{a.close();b.close();otherCamera?.stop();stream?.getTracks().forEach(t=>t.stop());receivedCleanup();call={video:true}}\n function receivedCleanup(){$('remote').srcObject=null}\n})().then(result=>{document.documentElement.setAttribute('data-genesis-media-result',JSON.stringify(result));}).catch(error=>{document.documentElement.setAttribute('data-genesis-media-error',error?.stack||error?.message||String(error));});"});
 await page.waitForFunction(()=>document.documentElement.hasAttribute('data-genesis-media-result')||document.documentElement.hasAttribute('data-genesis-media-error'));
 const browserError=await page.locator('html').getAttribute('data-genesis-media-error');
 if(browserError)throw new Error('Genesis media page setup failed: '+browserError);
 const result=JSON.parse(await page.locator('html').getAttribute('data-genesis-media-result'));;
 await page.setViewportSize({width:1366,height:768});
 await page.locator('#callFullscreen').click();
 await page.waitForFunction(()=>document.fullscreenElement===$('callPanel')&&document.querySelector('.stage').clientHeight>500);
 await page.locator('#callFullscreen').click();
 await page.waitForFunction(()=>!document.fullscreenElement&&!$('callPanel').classList.contains('callFullscreen'));
 await page.evaluate(()=>{$('callPanel').requestFullscreen=()=>Promise.reject(new DOMException('Fullscreen blocked'))});
 await page.locator('#callFullscreen').click();
 await page.waitForFunction(()=>!document.fullscreenElement&&$('callPanel').classList.contains('callFullscreen')&&document.querySelector('.stage').clientHeight>500);
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>!$('callPanel').classList.contains('callFullscreen'));
 await page.setViewportSize({width:320,height:640});
 await page.locator('#callMinimize').click();
 const bar=await page.locator('.callWindow').boundingBox();
 const barStyle=await page.locator('.callWindow').evaluate(el=>({className:$('callPanel').className,parentHeight:getComputedStyle($('callPanel')).height,parentPosition:getComputedStyle($('callPanel')).position,height:getComputedStyle(el).height,minHeight:getComputedStyle(el).minHeight,boxSizing:getComputedStyle(el).boxSizing,width:getComputedStyle(el).width,css:[...document.styleSheets].map(s=>s.href).filter(Boolean)}));
 assert.ok(bar.width>=300&&bar.height<=60,'The minimized phone call should be a single bar; got '+JSON.stringify({bar,barStyle}));
 assert.ok(await page.locator('#hangup').isVisible()&&await page.getByRole('button',{name:'Return to call'}).isVisible());
 assert.ok(!await page.locator('#callMore').isVisible());
 await page.getByRole('button',{name:'Return to call'}).click();
 await page.waitForFunction(()=>!$('callPanel').classList.contains('callMini'));
 const recovery=await page.evaluate(async()=>{
   const media=navigator.mediaDevices,originalCapture=media.getUserMedia;
   const constraints=[];
   media.getUserMedia=async options=>{
     constraints.push(options);
     if(options.audio!==true)throw new DOMException('Unsupported audio constraints','OverconstrainedError');
     return new MediaStream();
   };
   await stableMedia(call);
   media.getUserMedia=originalCapture;

   const now=Date.now(),rtc={signalingState:'stable',connectionState:'connected',iceConnectionState:'failed'};
   call={saved:true,pc:rtc,phase:'recovering',recovery:{attempts:0,downAt:now-2000,requestAt:0}};
   const iceFailureDetected=!stableConnected(call);
   let restarts=0,ended=false;
   window.stableRestart=async()=>{restarts++};
   window.endCall=async()=>{ended=true};
   Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
   await stableTick(call);
   const waitedOffline=restarts===0&&!!call.recovery.offlineAt&&!ended;
   call.recovery.offlineAt-=180000;
   call.recovery.downAt-=180000;
   Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
   await stableTick(call);
   const healthyTier=stableNetworkTier({currentRoundTripTime:.06,availableOutgoingBitrate:12000000},null,null,{jitter:.003,packetsLost:0,packetsReceived:1200});
   const weakTier=stableNetworkTier({currentRoundTripTime:.7,availableOutgoingBitrate:120000},null,null,{jitter:.08,packetsLost:20,packetsReceived:100});
   let networkAttempts=0;const delivered=await window.PackNova.retry(async()=>{networkAttempts++;if(networkAttempts<3)throw new TypeError('Failed to fetch');return 'delivered'},{retries:3,baseDelay:100,maxDelay:100});
   let permissionAttempts=0;try{await window.PackNova.retry(async()=>{permissionAttempts++;const error=new Error('Permission denied');error.code='42501';throw error},{retries:3,baseDelay:100,maxDelay:100})}catch{}
   return {defaultCapture:constraints.length===2&&constraints[1].audio===true&&constraints[1].video===true,iceFailureDetected,waitedOffline,retriedOnline:restarts===1&&!ended,healthyTier,weakTier,weakAudioBitrate:stableAudioBitrate(weakTier),networkRetry:delivered==='delivered'&&networkAttempts===3,permissionNotRetried:permissionAttempts===1};
 });
 assert.deepEqual(recovery,{defaultCapture:true,iceFailureDetected:true,waitedOffline:true,retriedOnline:true,healthyTier:'ultra',weakTier:'survival',weakAudioBitrate:24000,networkRetry:true,permissionNotRetried:true});
 console.log('GENESIS LOCAL MEDIA '+JSON.stringify({...result,remoteFace:'passed',samsungFallback:'passed',fullscreen:'passed',phoneBar:'passed',recovery:'passed'}));
 await ctx.close();
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));fs.rmSync(directory,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});

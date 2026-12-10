const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const uid='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222',id='31111111-1111-1111-1111-111111111111',privateId='32222222-2222-2222-2222-222222222222';
const strip=s=>s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const index=strip(fs.readFileSync(path.join(root,'index.html'),'utf8')).replace('</body>',`<script>
 const $=id=>document.getElementById(id);
 let user={id:'${uid}'},call=null,tokenUser=user.id,authEvent;
 window.liveFixture=[{group_id:'${id}',room_id:'${other}',participant_count:2,video:true},{group_id:'${privateId}',room_id:'${privateId}',participant_count:2,video:false}];
 const db={rpc:async name=>{if(name!=='pack_gc49_live')throw Error(name);return window.fixtureLiveError?{error:{code:'PGRST202'}}:{data:parent.liveFixture};},auth:{getSession:async()=>({data:{session:{user:{id:tokenUser}}}}),onAuthStateChange:fn=>{authEvent=fn;return {data:{subscription:{}}}}},from:table=>{
  const q={select:()=>q,eq:(k,id)=>{if(k==='user_id'&&id!==tokenUser)throw Error('Wrong account');return q},order:()=>q,limit:async()=>({data:[{group_id:'${id}',muted:false}]}),in:async(k,ids)=>({data:[{id:'${id}',icon:'✳',name:'Allowed Group',created_at:'2026-12-10'},{id:'${privateId}',name:'Cross-account forbidden row'}]})};return q;
 }};
 function renderContacts(){ $('contacts').textContent='Original direct inbox'; }
 function notice(text){document.documentElement.dataset.fixtureNotice=text}
 function packCloseChat(){
  if(window.PackUnifiedInbox?.clear()===false)return;
  $('app').classList.remove('chatOpen');$('welcome').hidden=false;$('chat').hidden=true;
 }
 for(const id of ['auth','packBoot','auroraMaintenance'])if($(id))$(id).hidden=true;
 $('app').hidden=false;$('app').classList.add('harbor');renderContacts();
 </script><script src="pack-unified-inbox.js"></script><script>PackUnifiedInbox.watchAuth()</script></body>`);
const group=strip(fs.readFileSync(path.join(root,'groups.html'),'utf8')).replace('</body>',`<script>
 const $=id=>document.getElementById(id);
 const me={id:new URL(location.href).searchParams.has('wrong')?'${other}':'${uid}'},membership=new Map([['${id}',{}]]),groups=[{id:'${id}'}];
 let groupChatRequest=0,groupCall=false,selected=null,rows=[];
 window.fakeCapture=[];
 const nativeMedia=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
 navigator.mediaDevices.getUserMedia=async c=>{const event={audio:!!c.audio,video:!!c.video};fakeCapture.push(event);if(window.fixtureDenied)throw new DOMException('Denied','NotAllowedError');const media=await nativeMedia(c);event.stream=media;return media;};
 const CONNECTHUB={url:location.origin,key:'fixture',iceServers:[]};
 function notice(message){document.documentElement.dataset.fixtureNotice=message}
 function check(r){if(r.error)throw Error(r.error.message);return r.data}
 let joined=0,legacy=0;
 const fixture=()=>parent!==window?parent.liveFixture.find(row=>row.group_id==='${id}'):{group_id:'${id}',room_id:'${other}',participant_count:2,video:true};
 const db={auth:{onAuthStateChange:()=>({}),getSession:async()=>({data:{session:{user:me}}})},rpc:async(name,args={})=>{
  const active=fixture();
  if(name==='pack_gc49_live')return parent.fixtureLiveError?{error:{code:'PGRST202'}}:{data:active?[active]:[]};
  if(name==='pack_gc49_join_live'){
   if(args.p_room!==active?.room_id||args.p_group!=='${id}')return {data:{ok:false,error:'This call ended or changed.'}};
   joined++;return {data:{ok:true,join:'zfixture',video:active.video,members:[{id:'zfixture'},{id:'apeer',name:'Fixture peer'}]}};
  }
  if(name==='pack_gc49'){
   if(args.p_action==='join'){legacy++;return {data:{ok:true,join:'zfixture',video:active.video,members:[]}};}
   if(args.p_action==='poll')return {data:{ok:true,members:[{id:'zfixture'},{id:'apeer',name:'Fixture peer'}]}};
   if(args.p_action==='leave')return {data:{ok:true}};
   return {data:{ok:true,active:!!active,video:!!active?.video,count:active?.participant_count||0}};
  }
  throw Error(name);
 }};
 function openGroup(id){ selected={id,name:'Allowed Group'};$('groupApp').classList.add('open');$('groupChat').hidden=false;$('groupWelcome').hidden=true;$('groupName').textContent='Allowed Group';$('groupMessages').textContent='Focus group fixture'; }
 for(const id of ['packBoot','auroraMaintenance','gate'])if($(id))$(id).hidden=true;
 </script><script src="pack-inline-group.js"></script><script src="pack-group-call-hyperlink7.js"></script><script>
 PackInlineGroup.bind(me.id).then(()=>{ $('groupApp').hidden=false;return PackInlineGroup.openSelected()}).catch(()=>{PackInlineGroup.error()});
 </script></body>`);
const files={'.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://fixture');
 if(u.pathname==='/'||u.pathname==='/index.html'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});return res.end(index)}
 if(u.pathname==='/groups.html'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});return res.end(group)}
 const f=path.resolve(root,'.'+u.pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':files[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'],...(process.env.PACK_TEST_CHROMIUM?{executablePath:process.env.PACK_TEST_CHROMIUM,args:['--single-process','--no-zygote','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-dev-shm-usage']}: {})});
  const context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const [width,height] of [[1366,768],[390,844],[320,640]]){
   await page.setViewportSize({width,height});
   await page.goto(origin+'/');await page.locator('#contacts').waitFor();
   await page.locator('#packInboxGroupTab').click();
   await page.locator('#packInboxGroups button[data-group-row]').waitFor();
   await page.getByRole('button',{name:'Join Allowed Group call · 2 in call',exact:true}).waitFor();
   assert.equal(await page.locator('#contacts').isVisible(),false);
   assert.equal(await page.locator('#packInboxGroups button[data-group-row]').count(),1);
   assert.equal(await page.locator('#packInboxGroups').getByText('Cross-account forbidden row').count(),0);
   await page.locator('#search').fill('missing');
   await page.locator('#packInboxGroups').getByText('No matching groups.').waitFor();
   await page.locator('#search').fill('');

   const joinButton=page.getByRole('button',{name:'Join Allowed Group call · 2 in call',exact:true});
   await joinButton.focus();
   assert.equal(await joinButton.evaluate(el=>el===document.activeElement),true);
   await joinButton.press('Enter');
   const view=page.locator('#packInlineGroupPane iframe');
   assert.equal(await view.getAttribute('allow'),"camera 'self'; microphone 'self'; display-capture 'self'; geolocation 'none'");
   const frame=page.frameLocator('#packInlineGroupPane iframe'), dialog=frame.getByRole('dialog',{name:'Join Allowed Group'});
   await dialog.waitFor();
   assert.equal(await dialog.locator('#gcJoinCamera').isChecked(),false);
   assert.equal(await frame.locator('html').evaluate(()=>fakeCapture.length),0);
   assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.contains(document.activeElement)),true);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const [pitch,iframe]=await Promise.all([dialog.boundingBox(),view.boundingBox()]);
   assert(pitch.width<iframe.width&&pitch.x>=iframe.x&&pitch.y>=iframe.y);
   assert(await dialog.getByRole('button',{name:'Join now'}).boundingBox().then(b=>b.height>=44));
   await frame.locator('html').evaluate(()=>{window.fixtureDenied=true});
   await dialog.getByRole('button',{name:'Check devices'}).click();
   await dialog.getByText(/access was denied/).waitFor();
   assert.equal(await frame.locator('html').evaluate(()=>joined),0);
   await frame.locator('html').evaluate(()=>{window.fixtureDenied=false});
   await dialog.locator('#gcJoinCamera').check();
   await dialog.getByRole('button',{name:'Check devices'}).click();
   await dialog.getByText('Selected devices are ready.').waitFor();
   assert.equal(await frame.locator('html').evaluate(()=>fakeCapture.at(-1).stream.getTracks().every(t=>t.readyState==='ended')),true);
   await dialog.locator('#gcJoinMic').uncheck();
   await dialog.locator('#gcJoinCamera').uncheck();
   let priorCapture=await frame.locator('html').evaluate(()=>fakeCapture.length);
   if(width===320){
    await page.evaluate(()=>{liveFixture[0].room_id='11111111-1000-4000-8000-111111111111'});
    await dialog.getByRole('button',{name:'Join now'}).click();
    await dialog.getByText('This call ended or changed.').waitFor();
    assert.equal(await frame.locator('html').evaluate(()=>joined),0);
    await dialog.getByRole('button',{name:'Cancel'}).click();
    await page.waitForTimeout(6200);
    if(width<=720)await page.getByRole('button',{name:'Back to chats',exact:true}).click();
    await joinButton.click();await dialog.waitFor();
    priorCapture=0;
    await dialog.locator('#gcJoinMic').uncheck();
   }
   await dialog.getByRole('button',{name:'Join now'}).click();
   await frame.locator('#gc49Panel').waitFor();
   assert.deepEqual(await frame.locator('html').evaluate(()=>[joined,fakeCapture.length,document.getElementById('gc49Local').srcObject.getTracks().length]),[1,priorCapture,0]);
   assert.equal(await page.evaluate(()=>PackUnifiedInbox.activeCall()),true);
   assert.equal(await page.evaluate(()=>PackUnifiedInbox.direct()),false);
   await frame.getByRole('button',{name:'Unmute microphone',exact:true}).click();
   await frame.getByRole('button',{name:'Mute microphone',exact:true}).waitFor();
   await frame.getByRole('button',{name:'Turn camera on',exact:true}).click();
   await frame.getByRole('button',{name:'Turn camera off',exact:true}).waitFor();
   assert.deepEqual(await frame.locator('html').evaluate(()=>fakeCapture.slice(-2).map(m=>[m.audio,m.video])),[[true,false],[false,true]]);
   await frame.getByRole('button',{name:'Leave call',exact:true}).click();
   await frame.locator('#gc49Panel').waitFor({state:'hidden'});
   await page.evaluate(()=>authEvent('SIGNED_IN',{user:{id:'${other}'}}));
   assert.equal(await view.count(),0);
   await page.locator('#contacts').waitFor();
   assert.deepEqual(errors,[]);
   await page.goto(origin+'/groups.html?conversation='+id);
   await page.getByText('Focus group fixture').waitFor();
   assert.equal(await page.locator('html').getAttribute('data-pack-inline-group'),null);
   console.log(width+'x'+height+': live row, keyboard focus, in-bounds device modal, denial/retry, cleanup, listening without capture, explicit activation, and account guard passed');
  }
  await page.goto(origin+'/');
  await page.evaluate(()=>{window.fixtureLiveError=true});
  await page.locator('#packInboxGroupTab').click();
  await page.locator('[data-group-row]').waitFor();
  assert.equal(await page.locator('[data-join-group]').count(),0);
  await page.locator('[data-group-row]').click();
  const f=page.frameLocator('#packInlineGroupPane iframe');
  await f.getByText('Focus group fixture').waitFor();
  assert.deepEqual(await f.locator('html').evaluate(()=>[joined,legacy,fakeCapture.length]),[0,0,0]);
  console.log('Missing optional RPC: no live badge, no unexpected capture or call; regular group chat opens');
  await context.close();
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

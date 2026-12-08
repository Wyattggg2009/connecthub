// Browser-only smoke checks with a simulated account; no Supabase or real user traffic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname,'..');
const type = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const fixture = fs.readFileSync(path.join(root,'index.html'),'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace('</body>',`<script>
    let user={id:'horizon-smoke'},profile={display_name:'Test account'},call=null,peer=null,contacts=[],unread=new Map(),hubPrefs={};
    let fixtureProfile={nickname:'Fixture profile',bio:'Example biography',status:'Available',badge:'⭐',banner:'forest'};
    let db={auth:{getUser:async()=>({data:{user:{id:user.id}}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:fixtureProfile})})}),update:data=>({eq:()=>({select:()=>({single:async()=>({data:{... (fixtureProfile={...data}),user_id:user.id}})})})})})};
    function renderContacts(){}
    function initials(name){return name.split(' ').map(part=>part[0]).join('')}
    function photoAvatar(){}
    function hubPresence(){return {cls:'off'}}
    function packPreviewText(message){return message.body}
    function safe(fn){return (...args)=>fn(...args)}
    function selectPeer(contact){document.documentElement.dataset.previewContact=contact.id}
    function notice(message){document.documentElement.dataset.testNotice=message}
    function packWorkspaceClose(){const f=document.getElementById('packWorkspaceFrame');document.getElementById('packWorkspace').hidden=true;f.removeAttribute('src')}
    document.getElementById('packWorkspaceClose').onclick=packWorkspaceClose;
    for(const id of ['auth','packBoot','auroraMaintenance','adminLink']){const e=document.getElementById(id);if(e)e.hidden=true}
    document.getElementById('app').hidden=false;
    document.querySelectorAll('[data-bond-access]').forEach(e=>e.hidden=true);
  </script><script src="pack-surface151.js"></script><script src="pack-nextgen.js"></script><script src="aurora-ui.js"></script><script src="genesis-community.js"></script><script src="genesis-profile.js"></script><script src="genesis-profile-privacy.js"></script></body>`);
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.writeHead(200,{'Content-Type':type['.html']});return res.end(fixture)}
  if(url.pathname==='/config.js'){res.writeHead(200,{'Content-Type':type['.js']});return res.end('window.CONNECTHUB={url:location.origin,key:"fixture",iceServers:[]};')}
  if(url.pathname==='/rest/v1/rpc/pack_aurora_status'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{"locked":false}');}
  if(url.searchParams.get('embedded')==='1'&&['/groups.html','/den.html','/arena.html'].includes(url.pathname)){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><title>Isolated workspace fixture</title><main>Workspace fixture</main>')}
  const file=path.resolve(root,'.'+url.pathname);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':type[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await context.route('**/@supabase/supabase-js@*/dist/umd/supabase.js',route=>route.fulfill({
    contentType:type['.js'],
    body:'window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}})}})};'
  }));
  const actual = await context.newPage();
  const startupErrors = [];
  actual.on('pageerror', error => startupErrors.push(error.message));
  await actual.addInitScript(() => localStorage.setItem('pack-install-guide-v1', 'yes'));
  await actual.goto(origin + '/index.html');
  await actual.locator('#email').waitFor();
  await actual.evaluate(() => {
    user = {id:'fixture-user'};
    contacts = [{id:'fixture-recipient', display_name:'Fixture Contact'}];
    onMessage = message => { window.forwardedMessage = message; };
    db = {from: () => ({insert: fields => ({select: () => ({single: async () => ({data: fields})})})})};
    packForward({body:'Cancel this'});
  });
  await actual.locator('#forwardCancel').click();
  await actual.locator('#forwardDialog').waitFor({state:'hidden'});
  await actual.evaluate(() => packForward({body:'An earlier message'}));
  await actual.locator('#forwardForm button[type=submit]').click();
  await actual.locator('#forwardDialog').waitFor({state:'hidden'});
  assert.deepEqual(await actual.evaluate(() => window.forwardedMessage), {
    recipient:'fixture-recipient', body:'Forwarded message:\nAn earlier message'
  });
  await actual.evaluate(() => {
    call = {phase:'connected'};
    const link = document.createElement('a');
    link.href = 'den.html?notification=feed#post';
    link.textContent = 'Open the feed during a call';
    document.getElementById('auth').append(link);
  });
  await actual.getByRole('link',{name:'Open the feed during a call'}).click();
  assert.equal(await actual.locator('#packWorkspaceFrame').getAttribute('src'), origin + '/den.html?notification=feed&embedded=1#post');
  assert.equal(await actual.locator('#genesisWorkspaceFull').getAttribute('href'), origin + '/den.html?notification=feed#post');
  assert.equal(await actual.locator('#callPanel').evaluate(panel => panel.classList.contains('callMini')), true);
  assert.deepEqual(startupErrors, []);
  await actual.evaluate(() => { call = null; });
  await actual.close();
  const tracker = await context.newPage();
  await tracker.route('**/@supabase/supabase-js@*/dist/umd/supabase.js',route=>route.fulfill({
    contentType:type['.js'],
    body:`
      const assignment = {id:1,owner_id:'student',section:'Course Orientation',assignment:'Office Skills Assessment Exam',status:'working',earned:1,possible:2,note:'',extra_credit:false};
      window.supabase = {createClient: () => ({
        auth: {getUser:async () => ({data:{user:{id:'student'}}}), onAuthStateChange() {}},
        from: table => ({
          select: () => table === 'pack_cit105_tracker'
            ? {order: async () => ({data:[{...assignment}]})}
            : {eq: () => ({maybeSingle:async () => ({data:null})})},
          update: fields => ({eq: () => ({select: () => ({single: () => new Promise(resolve => {
            window.finishSave = () => {
              Object.assign(assignment, fields);
              resolve({data:{...assignment}});
            };
          })})})})
        })
      })};
    `
  }));
  await tracker.goto(origin + '/assignments.html');
  await tracker.getByLabel('Notes', {exact:true}).fill('First edit');
  await tracker.getByRole('button', {name:'Save update'}).click();
  await tracker.waitForFunction(() => !!window.finishSave);
  await tracker.getByLabel('Notes', {exact:true}).fill('New edit during save');
  await tracker.evaluate(() => window.finishSave());
  await tracker.getByText('Saved. You still have unsaved changes.', {exact:true}).waitFor();
  assert.equal(await tracker.getByLabel('Notes', {exact:true}).inputValue(), 'New edit during save');
  await tracker.close();
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/');
  await page.locator('#genesisWelcome').waitFor();
  await page.evaluate(()=>{ngOwner=user.id;ngPrefs=ngDefaults();ngDrawTabs()});
  assert.equal(await page.locator('#ngTabs button').count(),4);
  await page.locator('#genesisFolderFilter').selectOption('archived');
  assert.equal(await page.evaluate(()=>ngFilter),'archived');
  await page.locator('#ngTabs button').filter({hasText:/^All$/}).click();
  assert.equal(await page.evaluate(()=>ngFilter),'all');
  await page.evaluate(()=>{
    contacts=[{id:'pending',display_name:'Draft Contact'},{id:'unread',display_name:'Unread Contact'},{id:'archive',display_name:'Archived Contact'}];
    ngPrefs.drafts={pending:'A saved thought',archive:'Archived draft'};
    ngPrefs.folders={archive:'Archived'};
    ngRecent.set('unread',{sender:'unread',body:'Latest preview',created_at:new Date().toISOString()});
    unread.set('unread',2);
    ngRenderSummary();
  });
  assert.deepEqual(await page.locator('#genesisResumeList button strong').allTextContents(),['Unread Contact','Draft Contact']);
  await page.getByRole('button',{name:'Drafts',exact:true}).first().click();
  assert.deepEqual(await page.evaluate(()=>ngFilterContacts(contacts).map(contact=>contact.id)),['archive','pending']);
  await page.locator('#genesisResumeList button').filter({hasText:'Draft Contact'}).click();
  assert.equal(await page.locator('html').getAttribute('data-preview-contact'),'pending');
  await page.evaluate(()=>{contacts=[];ngPrefs=ngDefaults();unread.clear();ngRecent.clear();ngRenderSummary();ngSetFilter('all')});
  assert.equal(await page.locator('#app').evaluate(e=>e.classList.contains('auroraHome')),false);
  await page.locator('#genesisIntroOpen').click();
  await page.locator('#genesisGuide[open]').waitFor();
  await page.locator('#genesisGuideDone').click();
  assert.equal(await page.locator('#genesisIntroBanner').isVisible(),false);
  await page.locator('#genesisGroupsBtn').click();
  await page.locator('#genesisCommunity[open]').waitFor();
  await page.locator('#genesisCommunityPreviewOpen').click();
  await page.locator('#genesisServers[open]').waitFor();
  await page.locator('#genesisServersContent button').filter({hasText:'Genesis community'}).click();
  await page.locator('#genesisServersContent').getByText('Your role: owner').waitFor();
  await page.getByLabel('Simulated account').selectOption('demo-guest');
  await page.locator('#genesisServersContent button').filter({hasText:'Genesis community'}).click();
  await page.getByRole('button',{name:'Accept invitation',exact:true}).click();
  await page.locator('#genesisServersContent').getByText('Your role: member').waitFor();
  assert.equal(await page.locator('#genesisServersContent button').filter({hasText:'private-team'}).count(),0);
  await page.getByLabel('Channel message').fill('Fixture message');
  await page.getByRole('button',{name:'Send demo message',exact:true}).click();
  await page.locator('#genesisServersContent').getByText('Fixture message',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Report message',exact:true}).first().click();
  await page.locator('#genesisServersContent').getByText('My reports',{exact:true}).click();
  await page.locator('#genesisServersContent').getByText('harassment · open',{exact:true}).waitFor();
  await page.locator('#genesisServersClose').click();
  await page.locator('#genesisGroupsBtn').click();
  await page.locator('#genesisCommunityGroups').click();
  await page.locator('#packWorkspace').waitFor();
  assert.match(await page.locator('#packWorkspaceFrame').getAttribute('src'),/groups\.html\?embedded=1/);
  assert.match(await page.locator('#packWorkspaceFrame').getAttribute('allow'),/camera 'none'/);
  await page.locator('#packWorkspaceClose').click();
  await page.locator('#packWorkspace').waitFor({state:'hidden'});
  await page.locator('#genesisCallsBtn').click();
  await page.locator('#genesisConnect[open]').waitFor();
  assert.match(await page.locator('#genesisCallContacts').innerText(),/Add friends/);
  await page.locator('#genesisConnectClose').click();
  await page.locator('#genesisEntertainmentBtn').click();
  await page.locator('#genesisEntertainment[open]').waitFor();
  assert.equal(await page.locator('#genesisEntertainmentGrid button').count(),6);
  await page.locator('#genesisEntertainmentClose').click();
  await page.locator('#auroraHomeBtn').click();
  await page.locator('#auroraPinned button').first().waitFor();
  assert.equal(await page.locator('#auroraPinned svg').count(),6);
  await page.locator('#auroraAppsBtn').evaluate(e=>e.click());
  await page.locator('#auroraLauncher[open]').waitFor();
  assert.equal(await page.locator('#auroraApps .horizonIcon svg').count(),32);
  assert.equal(await page.locator('#auroraApps button').filter({hasText:'Administration'}).count(),0);
  assert.equal(await page.locator('#auroraApps button').filter({hasText:'Private Space'}).count(),0);
  await page.locator('#auroraAppSearch').fill('moonlight feed');
  assert.equal(await page.locator('#auroraApps button').count(),1);
  assert.match(await page.locator('#auroraApps button').innerText(),/Community Feed/);
  await page.locator('#auroraAppSearch').fill('no such tool');
  assert.match(await page.locator('#auroraApps').innerText(),/No matching apps/);
  await page.locator('#auroraLauncherClose').click();
  await page.locator('#auroraThemeBtn').evaluate(e=>e.click());
  await page.locator('#horizonPerformance').selectOption('lite');
  assert.equal(await page.locator('html').getAttribute('data-pack-performance'),'lite');
  await page.locator('#auroraTone').selectOption('light');
  assert.equal(await page.locator('html').getAttribute('data-pack-tone'),'light');
  assert.equal(await page.locator('#genesisTheme option').count(),10);
  await page.locator('#genesisExperience').selectOption('community');
  await page.locator('#genesisApplyPreset').click();
  assert.deepEqual(await page.locator('.packMobileNav button').evaluateAll(es=>es.map(e=>e.dataset.genesisDestination)),['chats','groups','notifications','apps','profile']);
  await page.locator('#genesisExperience').selectOption('personal');
  await page.locator('#genesisApplyPreset').click();
  for(const id of ['genesis','porcelain','cobalt','amethyst','titanium','ocean','forest','sunset','obsidian','cloud']){
    await page.locator('#genesisTheme').selectOption(id);
    assert.equal(await page.locator('html').getAttribute('data-genesis-theme'),id);
  }
  await page.locator('#genesisMessageStyle').selectOption('compact');
  assert.equal(await page.locator('html').getAttribute('data-genesis-message-style'),'compact');
  await page.locator('#genesisNavEditor').evaluate(e=>e.closest('details').open=true);
  await page.getByLabel('Navigation position 3').selectOption('notifications');
  assert.deepEqual(await page.locator('.packMobileNav button').evaluateAll(es=>es.map(e=>e.dataset.genesisDestination)),['chats','calls','notifications','apps','profile']);
  await page.locator('#auroraThemeClose').click();
  await page.reload();
  await page.locator('#genesisWelcome').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-pack-performance'),'lite');
  assert.equal(await page.locator('html').getAttribute('data-pack-tone'),'light');
  assert.equal(await page.locator('html').getAttribute('data-genesis-theme'),'cloud');
  assert.equal(await page.locator('html').getAttribute('data-genesis-message-style'),'compact');
  assert.equal(await page.locator('.packMobileNav button').nth(2).getAttribute('data-genesis-destination'),'notifications');
  await page.setViewportSize({width:390,height:844});
  await page.locator('.packMobileNav button[data-genesis-destination=profile]').click();
  await page.locator('#genesisProfileName').getByText('Fixture profile',{exact:true}).waitFor();
  await page.locator('#genesisProfileDetails').click();
  await page.locator('#genesisProfileNick').fill('Updated profile');
  await page.locator('#genesisProfileBannerEdit').selectOption('night');
  await page.locator('#genesisProfileSave').click();
  await page.locator('#genesisProfileStatus').getByText('Profile saved.',{exact:true}).waitFor();
  assert.equal(await page.locator('#genesisProfileName').innerText(),'Updated profile');
  assert.equal(await page.locator('#genesisProfile .genesisProfileBanner').getAttribute('data-banner'),'night');
  await page.locator('#genesisPrivatePreview').click();
  await page.getByLabel('Interests',{exact:true}).fill('Fixture interest');
  await page.getByRole('button',{name:'Save Interests',exact:true}).click();
  await page.getByRole('button',{name:'Share Interests',exact:true}).click();
  await page.getByRole('button',{name:'Revoke Interests from Jordan',exact:true}).waitFor();
  await page.getByLabel('Privacy demo account').selectOption('demo-b');
  await page.getByLabel('Profile to view').selectOption('demo-a');
  await page.locator('#genesisPrivateContent').getByText('Fixture interest',{exact:true}).waitFor();
  await page.getByLabel('Privacy demo account').selectOption('demo-c');
  await page.getByLabel('Profile to view').selectOption('demo-a');
  await page.locator('#genesisPrivateContent').getByText('No private fields shared with you.',{exact:true}).waitFor();
  await page.locator('#genesisPrivateClose').click();
  await page.locator('#auroraMobileApps').evaluate(e=>e.click());
  await page.locator('#auroraLauncher[open]').waitFor();
  assert.equal(await page.locator('#auroraMobileApps svg').count(),1);
  await page.locator('#auroraLauncherClose').click();
  await page.evaluate(()=>{document.getElementById('app').classList.add('chatOpen');document.getElementById('welcome').hidden=true;document.getElementById('chat').hidden=false});
  await page.locator('#genesisComposerMore').click();
  assert.equal(await page.locator('#genesisComposerMore').getAttribute('aria-expanded'),'true');
  await page.locator('#gifOpen').waitFor();
  await page.locator('#genesisComposerMore').click();
  await page.locator('#message').fill('Example draft');
  assert.equal(await page.locator('#messageForm').getAttribute('data-typing'),'true');
  assert.equal(await page.locator('#voiceNote').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('Browser smoke passed: communication-first start, ten themes, message style, navigation persistence, composer, launcher permissions and search.');
  await context.close();
 } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});

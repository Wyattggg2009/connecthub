// Responsive Nova Owner Center in the merged Control Center, with test-only accounts, RPCs, and traffic.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),time='2026-12-10T15:24:00Z';
const snapshot={at:time,accounts:{approved:21,total:21},presence:{recent:1},database:{connections:47,max_connections:60},
  traffic:{direct_day:99,group_day:25},notifications:{push:{failed:42}},security:{},storage:{},maintenance:{locked:false},
  members:[{display_name:'Synthetic online member',last_seen:time}],
  hourly:Array.from({length:24},()=>({slot:time,direct:6,groups:4,calls:2}))};
const account={id:'sandbox-member',username:'fixture',display_name:'Synthetic Account Fixture',active:true};
const mock=(denied)=>`window.CONNECTHUB={url:'mock',key:'mock'}; window.devCalls=[];
window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{}}}),onAuthStateChange(){}},
async rpc(name,args){window.devCalls.push([name,args]);
  if(name==='pack_dev_snapshot151')return ${denied?JSON.stringify({error:{code:'42501'}}):JSON.stringify({data:snapshot})};
  if(name!=='pack_dev_account_inspector')throw Error('Unexpected test request: '+name);
  return {data:args.p_account?{account:${JSON.stringify(account)},devices:{},receipts:{},activity:{},jobs:[]}: {accounts:[${JSON.stringify(account)}]}};
}})};`;
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),rel=u.pathname.replace(/^\/connecthub(?=\/)/,'');
  const file=path.resolve(root,'.'+rel);
  if(rel==='/admin.html'&&fs.existsSync(file)){
    let html=fs.readFileSync(file,'utf8')
      .replace('<div id="adminContent" hidden>','<div id="adminContent">')
      .replace('<section id="packBoot"','<section id="packBoot" hidden');
    html=html.replace(/<script\b([^>]*)src="([^"]+)"([^>]*)><\/script>/gi,(tag,a,src,b)=>{
      return /(?:config\.js|pack-nova-engine\.js|pack-spooky\.js|pack-dev\.js|pack-harbor-mode\.js)/.test(src)?tag:'';
    }).replace(/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi,'');
    res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);
  }
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',({'.js':'application/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
(async()=>{let browser;try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.PACK_TEST_CHROMIUM?{executablePath:process.env.PACK_TEST_CHROMIUM,args:['--single-process','--no-zygote']}: {})});
  const page=await browser.newPage({serviceWorkers:'block',acceptDownloads:true});
  // The preview iframe is intentionally sandboxed without allow-same-origin.
  // Its blocked storage/service-worker access is expected; all other page errors fail.
  const expectedSandboxErrors=[
    "Failed to read the 'serviceWorker' property from 'Navigator': Service worker is disabled because the context is sandboxed and lacks the 'allow-same-origin' flag.",
    "Failed to read the 'localStorage' property from 'Window': The document is sandboxed and lacks the 'allow-same-origin' flag."
  ];
  const errors=[];page.on('pageerror',e=>{
    const expectedSandboxBlock=/(?:serviceWorker|localStorage)/i.test(e.message)&&/sandboxed and lacks the ['"]allow-same-origin['"] flag/i.test(e.message);
    if(expectedSandboxBlock)return;
    errors.push(e.message);
  });
  await page.addInitScript(()=>{if(!localStorage.getItem('pack-harbor-appearance-v1'))localStorage.setItem('pack-harbor-appearance-v1',JSON.stringify({mode:'light'}));});
  let deny=false;
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.includes('/supabase-js@')||u.origin===origin&&u.pathname.endsWith('/config.js'))
      return r.fulfill({contentType:'application/javascript',body:u.origin===origin?mock(deny):''});
    if(u.origin===origin)return r.continue();
    if(u.pathname.endsWith('/pack-dev.js'))return r.fulfill({body:'pack_dev_snapshot151'});
    if(u.pathname.endsWith('/pack-source-commit.txt'))return r.fulfill({body:'a'.repeat(40)});
    if(u.pathname.endsWith('/commits/main'))return r.fulfill({json:{sha:'a'.repeat(40)}});
    return r.abort();
  });
  for(const [w,h] of [[1366,768],[1024,600],[844,390],[390,844],[320,568]]){
    await page.setViewportSize({width:w,height:h});
    await page.goto(origin+(w%4?'/':'/connecthub/')+'dev.html');
    assert.equal(await page.locator('#phonePreview').getAttribute('sandbox'),'','Phone preview must stay sandboxed without same-origin access.');
    await page.waitForSelector('#overview .metric');
    assert.equal(await page.locator('#overview .metric').count(),8);
    assert.match(await page.locator('#alerts').innerText(),/42 failed push jobs/);
    assert.equal(await page.locator('#trafficChart .bar').count(),24);
    assert.match(await page.locator('#deployment').innerText(),/Matched/);
    const layout=await page.evaluate(()=>{
      const $=id=>document.getElementById(id), box=s=>document.querySelector(s).getBoundingClientRect();
      const within=x=>x.width>0&&x.left>=0&&x.right<=innerWidth+.1;
      return {doc:document.documentElement.scrollWidth, blocks:[".novaDevHeading","#novaEvolution",".ops-sections",".ops-health-heading","#alerts"].map(s=>[s,box(s).top,box(s).height]), summary:box('#overview').top, inspector:$('accountInspector').open,
        nav:(()=>{
          const nav=document.querySelector('.ops-sections'),links=Array.from(nav.querySelectorAll('a')),rect=nav.getBoundingClientRect(),style=getComputedStyle(nav);
          const targets=links.length>=6&&links.every(a=>a.getBoundingClientRect().height>=44);
          const inside=el=>{const r=el.getBoundingClientRect();return r.left>=rect.left-.1&&r.right<=rect.right+.1;};
          const fits=links.every(inside),old=nav.scrollLeft;nav.scrollLeft=0;const first=inside(links[0]);nav.scrollLeft=nav.scrollWidth;const last=inside(links[links.length-1]);nav.scrollLeft=old;
          const scrollable=nav.scrollWidth>nav.clientWidth+1&&['auto','scroll'].includes(style.overflowX)&&first&&last;
          return rect.width>0&&rect.left>=0&&rect.right<=innerWidth+.1&&targets&&(fits||scrollable);
        })(),
        navDetails:(()=>{const n=document.querySelector('.ops-sections'),r=n.getBoundingClientRect(),s=getComputedStyle(n);return {rect:{left:r.left,right:r.right,width:r.width,height:r.height},scrollWidth:n.scrollWidth,clientWidth:n.clientWidth,overflowX:s.overflowX,items:Array.from(n.querySelectorAll('a'),a=>{const b=a.getBoundingClientRect(),q=getComputedStyle(a);return {text:a.textContent.trim(),left:b.left,right:b.right,width:b.width,height:b.height,minHeight:q.minHeight}})}})(),
        order:box('#overview').bottom<box('#networkDiagnostics').top};
    });
    assert.equal(layout.doc,w,JSON.stringify(layout));assert.ok(layout.summary<h&&layout.order&&layout.nav,JSON.stringify(layout));assert.equal(layout.inspector,false);
  }
  const unifiedPalette=await page.locator('body').evaluate(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color]);
  await page.evaluate(()=>{localStorage.setItem('pack-harbor-appearance-v1','{"mode":"dark"}');dispatchEvent(new StorageEvent('storage',{key:'pack-harbor-appearance-v1'}));});
  assert.equal(await page.locator('html').getAttribute('data-harbor-tone'),'dark');
  assert.deepEqual(await page.locator('body').evaluate(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color]),unifiedPalette,'Legacy dark preference cannot override the single Pack theme.');
  await page.locator('#developerCenter .ops-sections a[href="#accountTools"]').click();
  await page.locator('#openAccountInspector').click();await page.waitForSelector('#accountInspector[open]');
  const dialog=await page.locator('#accountInspector').boundingBox();assert.ok(dialog.x>=0&&dialog.x+dialog.width<=320);
  await page.locator('#inspectorQuery').fill('fixture');await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.locator('#inspectorAccounts').selectOption('sandbox-member');await page.waitForSelector('.inspectorGroup');
  assert.match(await page.locator('#inspectorInfo').innerText(),/Synthetic Account Fixture/);
  assert.equal(await page.evaluate(()=>window.devCalls.some(([name,args])=>name==='pack_dev_account_inspector'&&args.p_query==='fixture')),true);
  await page.keyboard.press('Escape');await page.waitForSelector('#accountInspector',{state:'hidden'});
  const dl=page.waitForEvent('download');await page.locator('#export').click();const download=await dl;
  const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal('members' in data.snapshot,false);
  assert.equal(JSON.stringify(data).includes('Synthetic Account Fixture'),false);
  deny=true;await page.goto(origin+'/dev.html');await page.waitForFunction(()=>document.querySelector('#gateText').textContent.includes('Ordinary members'));
  assert.equal(await page.locator('#workspace').isVisible(),false);assert.equal(await page.locator('#networkRun').isVisible(),false);
  assert.deepEqual(await page.evaluate(()=>window.devCalls),[['pack_dev_snapshot151',undefined]]);
  assert.deepEqual(errors,[]);
  console.log('Harbor Developer Center: five viewports, shared tone, isolated owner gate, account search and export privacy passed');
}finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

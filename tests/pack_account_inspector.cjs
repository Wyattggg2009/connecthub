const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PACK_PLAYWRIGHT || 'playwright');

const root = path.resolve(__dirname, '..');
const snapshot = {
  at: '2026-12-10T00:00:00Z', accounts:{total:2},presence:{},database:{max_connections:60},
  traffic:{},notifications:{push:{}},security:{},storage:{},members:[],hourly:[]
};
const accounts = [
  { id:'fixture-a', username:'demo-a', display_name:'Demo A', active:true },
  { id:'fixture-b', username:'demo-b', display_name:'<script>Demo B</script>', active:true }
];
const payload = {
  checked_at:snapshot.at,
  account:{role:'member',workspace_enabled:true},
  activity:{direct_sent:4},devices:{registered:1},receipts:{displayed:1},
  jobs:[{kind:'message',state:'done',attempts:1,created_at:snapshot.at}]
};
async function configure(page, approved){
  const html=await fs.readFile(path.join(root,'admin.html'),'utf8');
  const legacyHtml=await fs.readFile(path.join(root,'dev.html'),'utf8');
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='fixture.invalid'&&url.pathname==='/functions/v1/connecthub-admin'){
      const request=route.request().postDataJSON()||{};
      if(request.action==='list')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({accounts})});
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true})});
    }
    if(url.hostname!=='fixture.local')return route.fulfill({status:404,body:''});
    if(url.pathname==='/admin.html')return route.fulfill({contentType:'text/html',body:html});
    if(url.pathname==='/dev.html')return route.fulfill({contentType:'text/html',body:legacyHtml});
    if(url.pathname==='/config.js')return route.fulfill({contentType:'text/javascript',body:''});
    const filename=path.basename(url.pathname);
    const types={'.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'};
    try{
      const contentType=types[path.extname(filename)];
      if(!contentType)return route.fulfill({status:404});
      return route.fulfill({contentType,body:await fs.readFile(path.join(root,filename))});
    }catch{return route.fulfill({status:404});}
  });
  await page.addInitScript(({snapshot,accounts,payload,approved})=>{
    window.inspectorCalls=[];
    window.authListeners=[];
    window.signTerminalOut=()=>window.authListeners.forEach(listener=>listener('SIGNED_OUT'));
    window.CONNECTHUB={url:'http://fixture.invalid',key:'fixture'};
    window.supabase={createClient:()=>({
      auth:{
        getSession:async()=>({data:{session:{user:{id:'fixture-owner'},access_token:'fixture-token'}},error:null}),
        getUser:async()=>({data:{user:{id:'fixture-owner'}},error:null}),
        onAuthStateChange:fn=>{window.authListeners.push(fn);return {data:{subscription:{unsubscribe:()=>{}}}};}
      },
      rpc:async(name,args)=>{
        if(name==='pack_dev_snapshot151')return approved?{data:snapshot}:{error:{code:'42501'}};
        if(name!=='pack_dev_account_inspector')throw Error('Unexpected RPC');
        window.inspectorCalls.push(args);
        if(!args.p_account) return {data:{accounts:accounts.filter(a=>!args.p_query||a.username.includes(args.p_query))}};
        if(args.p_account==='fixture-a') await new Promise(r=>setTimeout(r,400));
        return {data:{...payload,account:{...payload.account,...accounts.find(a=>a.id===args.p_account)}}};
      }
    })};
  },{snapshot,accounts,payload,approved});
  await page.goto('http://fixture.local/admin.html#developerCenter');
}
(async()=>{
  const browser=await chromium.launch({args:['--no-sandbox']});
  try{
    const member=await browser.newPage();
    await configure(member,false);
    await member.waitForFunction(
      ()=>document.querySelector('#gateText')?.textContent==='Developer owner access required. Ordinary members cannot view this page.',
      null,
      {timeout:6000}
    );
    assert(await member.getByRole('button',{name:'Inspect an account'}).isHidden());
    assert.deepEqual(await member.evaluate(()=>window.inspectorCalls),[]);
    await member.close();
    for(const width of [320,1366]){
      const owner=await browser.newPage({viewport:{width,height:850}});
      const ownerErrors=[];
      owner.on('pageerror',error=>ownerErrors.push(error.message));
      owner.on('console',message=>{if(message.type()==='error')ownerErrors.push(message.text())});
      await configure(owner,true);
      await owner.waitForTimeout(700);
      const ownerDiagnostic=await owner.evaluate(()=>{const button=document.querySelector('#openAccountInspector');const chain=[];for(let el=button;el&&chain.length<8;el=el.parentElement){const s=getComputedStyle(el),r=el.getBoundingClientRect();chain.push({tag:el.tagName,id:el.id,className:el.className,hidden:el.hidden,ariaHidden:el.getAttribute('aria-hidden'),display:s.display,visibility:s.visibility,opacity:s.opacity,width:Math.round(r.width),height:Math.round(r.height),text:(el.textContent||'').trim().slice(0,100)});}return {gateText:document.querySelector('#gateText')?.textContent||null,workspaceHidden:document.querySelector('#workspace')?.hidden??null,status:document.querySelector('#connectionStatus')?.textContent||null,button:button?.outerHTML||null,chain};});
      console.log('Account inspector owner diagnostic '+JSON.stringify({...ownerDiagnostic,errors:ownerErrors}));
      const opener=owner.getByRole('button',{name:'Inspect an account'});
      await opener.waitFor({timeout:6000});
      assert.deepEqual(await owner.evaluate(()=>window.inspectorCalls),[]);
      await opener.click();
      const panel=owner.getByRole('dialog',{name:'Account inspector'});
      await panel.getByText('2 match(es). Select an account.').waitFor();
      const select=panel.getByLabel('Account (up to 40 matches)');
      await select.selectOption('fixture-a');
      await select.selectOption('fixture-b');
      await panel.locator('#inspectorInfo').getByText('<script>Demo B</script>',{exact:true}).waitFor();
      await owner.waitForTimeout(500);
      assert.equal(await panel.locator('#inspectorInfo').getByText('Demo A',{exact:true}).count(),0);
      assert.equal(await panel.locator('#inspectorInfo script').count(),0);
      assert(await panel.getByText('Browser displayed · 24h',{exact:true}).isVisible());
      assert(await panel.evaluate(x=>x.getBoundingClientRect().right<=innerWidth+1 && x.scrollWidth<=x.clientWidth+1));
      await panel.getByLabel('Find an account').fill('demo-a');
      await panel.getByRole('button',{name:'Search',exact:true}).click();
      await panel.getByText('1 match(es). Select an account.').waitFor();
      await select.selectOption('fixture-a');
      await panel.locator('#inspectorInfo').getByText('Demo A',{exact:true}).waitFor();
      await owner.evaluate(()=>window.signTerminalOut());
      await panel.waitFor({state:'hidden'});
      assert.equal(await owner.locator('#inspectorInfo').textContent(),'');
      await owner.close();
    }
    console.log('Account inspector: owner gate, compact layout, search, stale replies and sign-out passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

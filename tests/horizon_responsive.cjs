// Responsive layout audit: isolated static fixtures, never connect to production.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const pages=fs.readdirSync(root).filter(n=>n.endsWith('.html')).sort();
const viewports=[[320,568],[390,844],[430,932],[768,1024],[1024,768],[1366,768],[1920,1080]];
const states={
 'index.html':['auth','profileSetup','signup50Dialog','app','chat','callPanel','radioPanel','watchPanel','packWorkspace','auroraMaintenance'],
 'groups.html':['groupApp','groupChat','gc49Panel'], 'den.html':['denApp'],'admin.html':['adminContent'],'studio.html':['studioApp','vaultOpen'],'arena.html':['arenaApp','game'],'world.html':['worldLobby','worldPlay'],'bond.html':['bondApp'],'fun.html':['funApp'],'console.html':['app','pinPanel','mirrorPanel'],'dev.html':['workspace'],'test-lab.html':['labWorkspace'],'benchmark.html':['benchWorkspace'],'bunny-kingdom.html':['game']
};
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png'};
function staticMarkup(name,base){
 let html=fs.readFileSync(path.join(root,name),'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace(/<meta\b(?=[^>]*\bhttp-equiv\s*=\s*["']?refresh\b)[^>]*>/gi,'')
  .replace(/<base\b[^>]*>/gi,'');
 return html.replace(/<head\b[^>]*>/i,head=>head+'<base href="'+base+'/">');
}
async function loadStatic(page,name,base){await page.setContent(staticMarkup(name,base),{waitUntil:'load'});}
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+u.pathname);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');
 if(f.endsWith('.html'))return res.end(fs.readFileSync(f,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''));
 fs.createReadStream(f).pipe(res);
});
(async()=>{let browser;const rows=[];try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});const ctx=await browser.newContext({serviceWorkers:'block'});await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());const page=await ctx.newPage();
 for(const name of pages){
  await loadStatic(page,name,base);const dialogs=await page.locator('dialog[id]').evaluateAll(es=>es.map(e=>e.id).filter(id=>id!=='packIdle'));
  const variants=['initial',...new Set([...(states[name]||[]),...dialogs])];
  for(const [width,height] of viewports){
   await page.setViewportSize({width,height});
   for(const state of variants){
    // Reload fixtures to reset every DOM mutation. Never submit or reveal real data.
    await loadStatic(page,name,base);
    const row=await page.evaluate(({state,name,width,height})=>{
     const $=id=>document.getElementById(id);
     for(const id of ['packBoot','auroraMaintenance'])if($(id))$(id).hidden=true;
     document.documentElement.setAttribute('data-pack-tone','dark');
     document.documentElement.setAttribute('data-genesis-theme','genesis');document.documentElement.setAttribute('data-genesis-message-style','genesis');
     document.documentElement.setAttribute('data-aurora-tone','dark');
     let target=state==='initial'?document.body:$(state);
     if(!target)return null;
     if(state!=='initial'){
      if(target.tagName==='DIALOG'){try{target.showModal()}catch{return null}}
      else{
       for(const id of ['auth','profileSetup','gate','arenaGate','worldGate','studioGate','bondGate','funGate','labGate','benchGate','login','consoleAuth']){const e=$(id);if(e&&e!==target&&!e.contains(target))e.hidden=true}
       for(let e=target;e&&e!==document.body;e=e.parentElement)e.hidden=false;
       if(state==='chat'){$('app')?.classList.add('chatOpen');$('welcome').hidden=true;const f=$('messageForm');f.classList.add('genesis-compose');$('genesisComposerMore').hidden=false}
       if(state==='groupChat'){const app=$('groupApp');if(app)app.classList.add('open')}
       if(state==='app'&&name==='index.html')target.classList.add('auroraHome');
       if(state==='chat'){if($('peerName'))$('peerName').textContent='Example contact with a long display name';if($('peerPresence'))$('peerPresence').textContent='Online · private conversation'}
       if(state==='groupChat'&&$('groupName'))$('groupName').textContent='Example group with a long display name';
       if(state==='callPanel'){for(const id of ['activeControls','callDevices','packBackgroundControls'])if($(id))$(id).hidden=false;if($('callName'))$('callName').textContent='Example contact';if($('callStatus'))$('callStatus').textContent='Connected (layout fixture)'}
       if(state==='gc49Panel'){if($('gc49Title'))$('gc49Title').textContent='Example group call'}
       if(state==='signup50Dialog'){$('auth').hidden=false}

      }
     }
     if(name==='index.html'&&(state==='app'||state==='chat')){
      const list=$('contacts');
      if(list&&!list.children.length){
       for(let i=0;i<24;i++){
        const row=document.createElement('button');row.type='button';row.className='contact genesisContact';row.dataset.contactId='layout-fixture-'+i;
        const avatar=document.createElement('span');avatar.className='avatar';avatar.textContent='P';
        const copy=document.createElement('span');copy.className='contactText';
        const title=document.createElement('strong');title.className='genesisContactName';title.textContent='Example contact '+(i+1);
        const preview=document.createElement('small');preview.textContent='A recent message preview for layout testing';
        copy.append(title,preview);row.append(avatar,copy);list.append(row);
       }
      }
      if(state==='chat'){
       const stream=$('messages');
       if(stream&&!stream.children.length){
        for(let i=0;i<32;i++){const row=document.createElement('div');row.className='bubbleRow'+(i%2?' mine':'');const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent='Example message '+(i+1)+' to test the single conversation scroll area.';row.append(bubble);stream.append(row);}
       }
      }
     }
     const visible=e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();return c.display!=='none'&&c.visibility!=='hidden'&&r.width>0&&r.height>0};
     if(!visible(target))return {name,state,width,height,skipped:true};
     const root=document.documentElement;
     const overflow=Math.max(0,root.scrollWidth-root.clientWidth);
     const targetOverflow=Math.max(0,target.scrollWidth-target.clientWidth);
     const rect=target.getBoundingClientRect();
     const outside=target.tagName==='DIALOG'&& (rect.left< -2||rect.right>width+2||rect.top< -2||rect.bottom>height+2);
     const children=[...target.querySelectorAll('input,select,textarea,button,a,header,main,section,form,canvas,table')].filter(visible).filter(e=>{
      const r=e.getBoundingClientRect();if(r.right<=width+3&&r.left>=-3)return false;
      for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const c=getComputedStyle(p);if(['auto','scroll','hidden','clip'].includes(c.overflowX)&&p.scrollWidth>p.clientWidth+2)return false}
      return true;
     }).slice(0,8).map(e=>({el:e.id||e.className?.toString().slice(0,70)||e.tagName,w:Math.round(e.getBoundingClientRect().width),right:Math.round(e.getBoundingClientRect().right)}));
     const checks=[];
     function control(id,minWidth){const e=$(id);if(!e||!visible(e))return;const r=e.getBoundingClientRect();if(r.width<minWidth||r.right>width+2||r.left< -2)checks.push({id,w:Math.round(r.width),right:Math.round(r.right),minWidth})}
     if(state==='chat'){control('message',width<=720?120:80);control('back',width<=720?32:0);for(const id of ['voice','video','ngContactOpen','attachBtn','emojiBtn'])control(id,30)}
     if(state==='groupChat'){control('groupText',width<=720?120:80);control('groupSendBtn',35)}
     if(name==='index.html'&&(state==='app'||state==='chat')){
      const expected=state==='chat'?(width<=720?['messages']:['contacts','messages']):['contacts'];
      const scrollable=[...document.querySelectorAll('body *')].filter(e=>{
       if(!visible(e))return false;
       const css=getComputedStyle(e);
       return !['TEXTAREA','INPUT','SELECT'].includes(e.tagName)&&['auto','scroll'].includes(css.overflowY)&&e.scrollHeight>e.clientHeight+3;
      }).map(e=>e.id||e.className?.toString().split(' ')[0]||e.tagName);
      const unexpected=scrollable.filter(id=>!expected.includes(id));
      const missing=expected.filter(id=>!scrollable.includes(id));
      if(unexpected.length||missing.length)checks.push({id:'vertical-scroll-regions',expected,actual:scrollable,unexpected,missing});
      const frame=document.documentElement,body=document.body,app=$('app');
      for(const [id,el] of [['document',frame],['body',body],['app',app]]){
       if(visible(el)&&el.scrollHeight>el.clientHeight+3)checks.push({id:'outer-vertical-overflow',element:id,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight});
      }
     }
     if(state==='signup50Dialog'){for(const id of ['signup50Username','signup50Name','signup50Password','signup50Confirm'])control(id,160);control('signup50Submit',160)}
     if(state==='callPanel'){for(const id of ['mute','hangup','callMore'])control(id,50)}
     return {name,state,width,height,overflow,targetOverflow,outside,children,checks};
    },{state,name,width,height});
    if(row)rows.push(row);
    if(row&&!row.skipped&&[390,768,1366].includes(width)&&(state==='initial'||(states[name]||[]).includes(state))){
      const dir=path.join(root,'audit-output','screenshots');fs.mkdirSync(dir,{recursive:true});
      await page.screenshot({path:path.join(dir,name.replace('.html','')+'-'+state+'-'+width+'.png'),animations:'disabled',timeout:10000});
    }
   }
  }
 }
 await ctx.close();
 const issues=rows.filter(r=>!r.skipped&&(r.overflow>3||r.outside||(r.children||[]).length||(r.checks||[]).length));
 fs.mkdirSync(path.join(root,'audit-output'),{recursive:true});fs.writeFileSync(path.join(root,'audit-output','responsive.json'),JSON.stringify({pages,viewports,rows,issues},null,2));
 console.log('AUDIT SUMMARY '+JSON.stringify({pages:pages.length,views:rows.length,skipped:rows.filter(r=>r.skipped).length,issues:issues.length}));
 const groups={};for(const r of issues){const k=r.name+' / '+r.state;const a=groups[k]||(groups[k]={widths:[],maxOverflow:0,examples:[]});a.widths.push(r.width);a.maxOverflow=Math.max(a.maxOverflow,r.overflow,r.targetOverflow);if(a.examples.length<2)a.examples.push({children:r.children,checks:r.checks})}
 for(const [k,v] of Object.entries(groups))console.log('ISSUE '+k+' '+JSON.stringify(v));
 if(issues.length)process.exitCode=1;
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});

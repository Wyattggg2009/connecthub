const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
   for (const locked of [false,true]) {
     const page=await browser.newPage({viewport:{width:240,height:320}});
     await page.addInitScript(()=>{window.fetch=undefined;window.RTCPeerConnection=undefined;});
     let verified=false;
     await page.route('**/*',async route=>{
       const req=route.request(),url=new URL(req.url());
       if(url.origin==='https://wyattggg2009.github.io'){
         const name=url.pathname.slice('/connecthub/'.length);
         if(!/^[a-z0-9.-]+$/i.test(name))return route.abort();
         const file=path.join(__dirname,'..',name);
         return fs.existsSync(file)?route.fulfill({path:file}):route.abort();
       }
       if(url.origin!=='https://fcefqdjjhmkwmavtrbop.supabase.co')return route.abort();
       const headers={'access-control-allow-origin':'https://wyattggg2009.github.io','access-control-allow-methods':'POST,GET,PATCH,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,prefer'};
       if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
       const signed=!!req.headers().authorization;
       const responses={
         '/auth/v1/token':{access_token:'fixture',refresh_token:'fixture',expires_in:3600,user:{id:'test'}},
         '/rest/v1/rpc/pack_aurora_status':{locked:locked&&signed,allowed:!(locked&&signed),account_locked:locked&&signed},
         '/rest/v1/ch_accounts':[{id:'test',active:true,role:'member'}],
         '/rest/v1/ch_profiles':[{id:'test',display_name:'Test'}],
         '/rest/v1/rpc/pack_contact_hub393':{contacts:[],direct:{},groups:{},favorites:[]},
         '/rest/v1/rpc/pack_friend50':{contacts:[]}
       };
       if(signed&&url.pathname.endsWith('pack_aurora_status'))verified=true;
       return route.fulfill({headers,json:responses[url.pathname]||[]});
     });
     await page.goto('https://wyattggg2009.github.io/connecthub/flip.html');
     page.setDefaultTimeout(6000);
     await page.fill('#username','fixture');
     await page.fill('#password','fixture-input');
     await page.click('#loginButton');
     await page.waitForSelector(locked?'#auroraMaintenance:not([hidden]), #loginError:not(:empty)':'#app:not([hidden])',{timeout:6000});
     assert(verified);
     assert.equal(await page.locator('#app').isVisible(),!locked);
     await page.close();
   }
   console.log('PASS flip 240x320 XHR sign-in and personal denial');
 } finally {await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});

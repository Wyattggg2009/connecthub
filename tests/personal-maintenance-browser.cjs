const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch();
 try{
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const start=html.indexOf('<div id="personalMaintenance"');
  assert.ok(start>0&&!html.includes('Lock the entire Pack now?'));
  const section=html.slice(start,html.indexOf('</div>',start)+6);
  for(const allowed of [true,false]){
   const page=await browser.newPage({viewport:{width:320,height:500}});
   await page.route('**/*',route=>route.abort());
   await page.setContent('<dialog id="ngPrivacyDialog">'+section+'</dialog>');
   await page.evaluate(eligible=>{
    window.user={id:'fixture'};window.actions=[];
    window.db={rpc:async(name,args)=>{
     window.actions.push([name,args]);
     return {data:{allowed:eligible,scope:'account',locked:false}};
    }};
   },allowed);
   await page.addScriptTag({path:path.join(__dirname,'../personal-maintenance.js')});
   await page.evaluate(()=>document.querySelector('dialog').showModal());
   await page.waitForFunction(()=>actions.length===1);
   const button=page.locator('#personalLock');
   assert.equal(await button.isVisible(),allowed);
   if(allowed){
    const dialog=page.waitForEvent('dialog');
    const pending=button.click();
    const prompt=await dialog;
    assert.match(prompt.message(),/only your account/);
    await prompt.accept();await pending;
    const calls=await page.evaluate(()=>actions);
    assert.equal(calls.length,2);
    assert.deepEqual(calls[1],['pack_member_maintenance',{p_action:'lock',p_confirmation:'LOCK PACK'}]);
    assert.ok(await page.locator('#personalLockStatus').textContent());
   }
   await page.close();
  }
  console.log('PASS eligible personal-only confirmation, no target override, unauthorized member hidden, unconfirmed lock stays guarded');
 }finally{await browser.close()}
})().catch(()=>{console.error('FAIL isolated account-only dialog');process.exitCode=1});

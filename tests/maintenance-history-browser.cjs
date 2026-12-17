const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const root=path.join(__dirname,'..');
    const html=fs.readFileSync(path.join(root,'admin.html'),'utf8');
    const snippet=html.slice(html.indexOf('<section id="maintenanceHistory"'),html.indexOf('<fieldset id="maintenanceRecipients"'));
    for (const width of [280,390,1366]) {
      const page=await browser.newPage({viewport:{width,height:768}});
      await page.route('**/*',r=>r.abort());
      await page.setContent('<button id="auroraRefresh">Refresh</button>'+snippet);
      await page.addStyleTag({path:path.join(root,'maintenance-history.css')});
      await page.evaluate(()=>{
        window.allowed=false;
        window.db={
          auth:{onAuthStateChange(fn){window.notify=fn;}},
          storage:{from(bucket){if(bucket!=='pack-avatars')throw Error();return {async download(){return {data:new Blob(['x'],{type:'image/jpeg'})}}}}},
          rpc:async(name,{p_before})=>name==='pack_maintenance_history' && window.allowed?
            {data:{locked:true,events:[{id:1,actor:'test',username:'tester',display_name:'<img onerror=alert(1)>',avatar_path:'test/photo.jpg',seconds:123,locked_at:'2026-01-01T00:00:00Z',reason:'Updates <script>x</script>'}]}}:{error:true}
        };
      });
      await page.addScriptTag({path:path.join(root,'maintenance-history.js')});
      assert.equal(await page.locator('#maintenanceHistory').isVisible(),false);
      await page.evaluate(()=>{window.allowed=true;window.notify('SIGNED_IN')});
      await page.locator('#historyEvents li').waitFor();
      assert.equal(await page.locator('#historyEvents script').count(),0);
      assert.match(await page.locator('#historyEvents').textContent(),/Updates <script>x<\/script>/);
      assert.equal(await page.locator('#historyEvents img').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.evaluate(()=>window.notify('SIGNED_OUT'));
      assert.equal(await page.locator('#historyEvents li').count(),0);
      await page.close();
    }
    console.log('PASS administrator history layout, private avatar, markup safety and logout at 280, 390 and 1366 px');
  } finally {await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});

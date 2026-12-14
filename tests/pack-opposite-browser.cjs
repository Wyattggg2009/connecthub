const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PACK_PLAYWRIGHT||'playwright');
(async()=>{
const html=fs.readFileSync('index.html','utf8');
const js=fs.readFileSync('app.js','utf8');
const dialog=html.match(/<dialog id="packOppositeDialog"[\s\S]*?<\/dialog>/)[0];
const launch=html.match(/<button id="packOppositeOpen"[^<]*<\/button>/)[0];
const code=js.slice(js.indexOf('function packOppositeContext'),js.indexOf('function packOwnerFunRepeat'));
const browser=await chromium.launch({headless:true,executablePath:process.env.PACK_TEST_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
try{
const page=await browser.newPage({viewport:{width:360,height:640}});
const errors=[]; page.on('pageerror',e=>errors.push(e.message));
await page.setContent(launch+dialog+'<script>'+ `
 const $=id=>document.getElementById(id);
 const user={id:'owner'},peer={id:'partner'},contacts=[peer],packOwnerFun={owner:'owner',partner:'partner'};
 let settings={enabled:false,rules:{}};
 const db={rpc:async (name,args)=>{if(name==='pack_opposite_teach'){if(args.p_action==='put')settings.rules[args.p_key]=args.p_reply;if(args.p_action==='list')return {data:{items:[],next:null}};return {data:{}};}if(args)settings={enabled:args.p_enabled??settings.enabled,rules:settings.rules};return {data:settings};}};
 const check=r=>r.data,notice=()=>{};
 `+code+`
 $('packOppositeOpen').hidden=false;$('packOppositeOpen').onclick=packOppositeOpen;
 $('packOppositeStart').onclick=()=>packOppositeSave('start');
 $('packOppositeOff').onclick=()=>packOppositeSave('stop');
 $('packOppositeClose').onclick=()=>$('packOppositeDialog').close();
 $('packOppositeForm').onsubmit=e=>{e.preventDefault();packOppositeSave('rules');};
 </script>`);
await page.getByRole('button',{name:'Opposite bot'}).click();
await page.getByText('Off',{exact:true}).waitFor();
await page.getByLabel('When they say').fill('up');
await page.getByLabel('Reply with').fill('Down');
await page.getByRole('button',{name:'Save rule',exact:true}).click();
await page.getByText('Rule saved for future messages.',{exact:true}).waitFor();
page.once('dialog',d=>d.accept());
await page.getByRole('button',{name:'Start bot'}).click();
await page.getByText('On for this chat',{exact:true}).waitFor();
assert.deepEqual(await page.evaluate(()=>settings),{enabled:true,rules:{up:'Down'}});
await page.getByRole('button',{name:'Stop bot'}).click();
await page.getByText('Off',{exact:true}).waitFor();
assert.equal(await page.evaluate(()=>settings.rules.up),'Down');
await page.getByRole('button',{name:'Close',exact:true}).click();
assert.equal(await page.locator('#packOppositeDialog').isVisible(),false);
assert.deepEqual(errors,[]);
console.log('Mobile settings dialog opens, saves rules, enables, switches off, and keeps rules');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

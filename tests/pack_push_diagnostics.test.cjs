const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'..','push.js'),'utf8');
const id='12345678-1234-1234-1234-123456789abc';
function fixture(){
 const storage=new Map([['ch-push-owner','self']]),calls=[],fields=new Map(['packPushReceipt','pushTest','pushCheckResult'].map(id=>[id,{textContent:'',hidden:true,disabled:true}]));
 const browser={permission:'granted'},reg={pushManager:{getSubscription:async()=>({endpoint:'this-browser'})}},httpError=(status,message)=>Object.assign(Error(message),{httpStatus:status});
 let api=async action=>action==='status'?{registered:true}:action==='test'?{ok:true,receipt:id}:{displayed:true};
 const f={window:{},document:{getElementById:id=>fields.get(id)},Notification:browser,localStorage:{getItem:k=>storage.get(k)??null},setTimeout:(fn,ms)=>setTimeout(fn,ms<=3000?0:ms),clearTimeout,reg,calls,api:(...args)=>{calls.push(args);return api(...args)}};
 vm.createContext(f);vm.runInContext(script,f);
 const run=code=>vm.runInContext(code,f);
 run("chPushOwner='self'; chPushSupported=()=>true; chPushStatus=()=>{};chPushBanner=()=>{};chPushReg=async()=>reg;chPushAPI=api;chPushTestControls()");
 return {run,browser,reg,storage,calls,fields,httpError,status:()=>fields.get('packPushReceipt').textContent,current:()=>fields.get('pushTest'),check:()=>fields.get('pushCheckResult'),api:fn=>api=fn};
}
test('test is enabled even without a subscription; stale Connected state cannot override blocked permission',async()=>{
 const f=fixture();assert.equal(f.current().disabled,false);
 f.browser.permission='denied';f.run('chPushActive=true');
 assert.equal(await f.run('chPushTest()'),false);
 assert.match(f.status(),/Browser blocked/);assert.deepEqual(f.calls,[]);assert.equal(f.run('chPushActive'),false);
 f.browser.permission='default';await f.run('chPushTest()');assert.match(f.status(),/permission not granted/);
});
test('missing or differently owned browser subscription cannot make any server requests',async()=>{
 const f=fixture();f.reg.pushManager.getSubscription=async()=>null;
 await f.run('chPushTest()');assert.match(f.status(),/Browser not connected/);assert.deepEqual(f.calls,[]);
 f.reg.pushManager.getSubscription=async()=>({endpoint:'other-account-browser'});f.storage.set('ch-push-owner','other');
 await f.run('chPushTest()');assert.match(f.status(),/Browser not connected/);assert.deepEqual(f.calls,[]);
});
test('an unregistered device is distinct from an unavailable registration check and neither sends a test',async()=>{
 const f=fixture();f.api(async()=>({registered:false}));
 await f.run('chPushTest()');assert.match(f.status(),/Device not registered/);assert.deepEqual(f.calls.map(x=>x[0]),['status']);
 f.api(async()=>{throw new TypeError('failed to fetch: secret-endpoint')});
 await f.run('chPushTest()');assert.match(f.status(),/Server check unavailable/);assert.doesNotMatch(f.status(),/secret-endpoint/);
});
test('a provider rejection is distinct from a send timeout and a throttle',async()=>{
 for(const [status,message,expected] of [[502,'Subscription expired. Tap Repair, then Enable.',/expired/],[502,'Push provider rejected credentials or subscription. Repair connection.',/provider refused/],[502,'Push provider did not accept the notification (HTTP 500)',/provider returned an error/],[502,'Push provider did not accept the notification',/Delivery not confirmed/],[429,'Wait 15 seconds',/Test limit/],[null,'test timeout',/Delivery not confirmed/]]){
  const f=fixture();f.api(async a=>{if(a==='status')return {registered:true};throw f.httpError(status,message)});
  await f.run('chPushTest()');assert.match(f.status(),expected);assert.deepEqual(f.calls.map(x=>x[0]),['status','test']);
 }
});
test('acceptance never means browser confirmation; manual receipt can confirm later',async()=>{
 const f=fixture();let confirmed=false;
 f.api(async a=>a==='status'?{registered:true}:a==='test'?{ok:true,receipt:id}:{displayed:confirmed});
 assert.equal(await f.run('chPushTest()'),false);assert.match(f.status(),/Provider accepted.*not confirmed/);assert.equal(f.check().hidden,false);
 confirmed=true;assert.equal(await f.run('chPushCheckReceipt()'),true);assert.match(f.status(),/Browser confirmed/);assert.equal(f.check().hidden,true);
 assert.deepEqual(f.calls.slice(0,2).map(x=>[x[0],x[1].endpoint,x[2]]),[['status','this-browser','self'],['test','this-browser','self']]);
});
test('test in flight is single-shot and an old account cannot update or send for a new one',async()=>{
 const f=fixture();let finish,called;
 const entered=new Promise(r=>called=r);f.api(async()=>{called();return new Promise(r=>finish=r)});
 const first=f.run('chPushTest()');await entered;assert.equal(f.current().disabled,true);
 assert.equal(await f.run('chPushTest()'),false);
 f.run("chPushOwner='new';chPushEpoch++;chPushResetTest()");
 finish({registered:true});
 assert.equal(await first,false);assert.equal(f.current().disabled,false);assert.deepEqual(f.calls.map(x=>x[0]),['status']);assert.match(f.status(),/Check browser permission/);
});

const assert=require('node:assert/strict');
const test=require('node:test');
const vm=require('node:vm');
const fs=require('node:fs');
const script=fs.readFileSync(require('node:path').join(__dirname,'../personal-maintenance.js'),'utf8');
class Element {
 constructor(){this.children=[];this.options=[];this.value='';this.disabled=false;this.hidden=false;this.open=true;this.textContent='';}
 append(...items){this.children.push(...items)}
 before(e){this.inserted=e}
 replaceChildren(...items){this.options=items;this.value=items[0]?.value||''}
 add(o){this.options.push(o)}
 setAttribute(){}
}
async function fixture(options={}){
 const {saved={recipient:null,message:null},approve=true,fail=false}=options;
 const elements=Object.fromEntries(['personalMaintenance','personalLock','ngPrivacyDialog','personalLockStatus'].map(x=>[x,new Element()]));
 const calls=[],prompts=[];let reloads=0;
 const context={document:{getElementById:id=>elements[id],createElement:()=>new Element(),addEventListener(){},hidden:false},window:{addEventListener(){}},
  MutationObserver:class{observe(){}},Option:class{constructor(text,value){this.textContent=text;this.value=value}},
  user:{id:'bella'},contacts:[{id:'wyatt',display_name:'Wyatt'}],setInterval(){},confirm:msg=>{prompts.push(msg);return approve;},
  location:{reload(){reloads++}},db:{auth:{async signOut(){}},async rpc(name,args){
   calls.push([name,args]);
   if(name==='pack_member_maintenance')return {data:{scope:'account',allowed:true,locked:false}};
   if(name==='pack_lock_message_preference'){
     if(args.p_action==='enable'){saved.recipient=args.p_recipient;saved.message=args.p_message;}
     if(args.p_action==='disable'){saved.recipient=null;saved.message=null;}
     return {data:{...saved}};
   }
   if(fail)return {error:true};
   return {data:{scope:'account',locked:true,message_sent:!!saved.recipient}};
  }}
 };
 vm.runInNewContext(script,context);
 await new Promise(resolve=>setImmediate(resolve));
 const button=elements.personalLock;
 const field=button.inserted;const select=field.children[3].children[0],note=field.children[4].children[0];
 return {button,select,note,save:field.children[5],disable:field.children[6],calls,prompts,context,reloads:()=>reloads,saved,
 lockCalls:()=>calls.filter(c=>c[0]==='pack_member_lock_message')};
}
test('private lock is default and has no recipient',async()=>{const f=await fixture();assert.equal(f.select.value,'');await f.button.onclick();assert.equal(f.lockCalls()[0][1].p_expected_recipient,null);assert.equal(f.reloads(),1)});
test('enable once, reload, then automatically send on subsequent lock',async()=>{const f=await fixture();f.select.value='wyatt';f.select.onchange();f.note.value='Talk later!';f.note.oninput();assert.equal(f.button.disabled,true);await f.save.onclick();assert.equal(f.saved.recipient,'wyatt');assert.equal(f.saved.message,'Talk later!');const g=await fixture({saved:f.saved});assert.equal(g.select.value,'wyatt');await g.button.onclick();assert.equal(g.lockCalls()[0][1].p_expected_recipient,'wyatt');assert.equal(g.lockCalls()[0][1].p_expected_message,'Talk later!');assert.equal(g.prompts.length,1);assert.equal(g.reloads(),1)});
test('turn off persists and later locks privately',async()=>{const f=await fixture({saved:{recipient:'wyatt',message:'Talk later!'}});await f.disable.onclick();const g=await fixture({saved:f.saved});await g.button.onclick();assert.equal(g.lockCalls()[0][1].p_expected_recipient,null)});
test('cancel or account switch does not send',async()=>{for(const switched of [false,true]){const f=await fixture({approve:switched,saved:{recipient:'wyatt',message:'Talk later!'}});if(switched)f.context.user={id:'other'};await f.button.onclick();assert.equal(f.lockCalls().length,0);assert.equal(f.reloads(),0)}});
test('RPC failure never signs out or reports success',async()=>{const f=await fixture({fail:true,saved:{recipient:'wyatt',message:'Talk later!'}});await f.button.onclick();assert.equal(f.reloads(),0);assert.equal(f.lockCalls().length,1)});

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
 get selectedOptions(){return this.options.filter(x=>x.value===this.value)}
}
async function fixture(approve=true, fail=false){
 const elements=Object.fromEntries(['personalMaintenance','personalLock','ngPrivacyDialog','personalLockStatus'].map(x=>[x,new Element()]));
 const calls=[];let reloads=0;
 const context={document:{getElementById:id=>elements[id],createElement:()=>new Element(),addEventListener(){},hidden:false},window:{addEventListener(){}},
  MutationObserver:class{observe(){}},Option:class{constructor(text,value){this.textContent=text;this.value=value}},
  user:{id:'bella'},contacts:[{id:'wyatt',display_name:'Wyatt'}],setInterval(){},confirm:()=>approve,
  location:{reload(){reloads++}},db:{auth:{async signOut(){}},async rpc(name,args){calls.push([name,args]);if(args.p_action==='status')return {data:{scope:'account',allowed:true,locked:false}};if(fail)return {error:true};return {data:{scope:'account',locked:true,message_sent:true}}}}
 };
 vm.runInNewContext(script,context);
 await new Promise(resolve=>setImmediate(resolve));
 const button=elements.personalLock;
 const field=button.inserted;const select=field.children[2].children[0],note=field.children[3].children[0];
 return {button,select,note,calls,context,reloads:()=>reloads};
}
test('private lock is the default',async()=>{const f=await fixture();assert.equal(f.select.value,'');await f.button.onclick();assert.equal(f.calls[1][0],'pack_member_maintenance');assert.equal(f.reloads(),1)});
test('opted-in recipient and message use atomic RPC',async()=>{const f=await fixture();f.select.value='wyatt';f.select.onchange();f.note.value='Talk later!';await f.button.onclick();assert.equal(f.calls[1][0],'pack_member_lock_message');assert.equal(f.calls[1][1].p_recipient,'wyatt');assert.equal(f.calls[1][1].p_message,'Talk later!');assert.equal(f.reloads(),1)});
test('cancel or account switch does not send',async()=>{for(const switched of [false,true]){const f=await fixture(switched);f.select.value='wyatt';f.select.onchange();if(switched)f.context.user={id:'other'};await f.button.onclick();assert.equal(f.calls.length,1);assert.equal(f.reloads(),0)}});
test('RPC failure never signs out or reports success',async()=>{const f=await fixture(true,true);f.select.value='wyatt';f.select.onchange();await f.button.onclick();assert.equal(f.reloads(),0);assert.match(f.calls[1][0],/lock_message/)});

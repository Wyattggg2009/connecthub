(function () {
  'use strict';
  const area = document.getElementById('personalMaintenance');
  const button = document.getElementById('personalLock');
  const dialog = document.getElementById('ngPrivacyDialog');
  const feedback = document.getElementById('personalLockStatus');
  if (!area || !button || !dialog || !feedback) return;

  const share = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = 'Automatic lock message';
  const details = document.createElement('p');
  details.textContent = 'Enable once to automatically send your message whenever you personally lock your Pack. You can change or disable it anytime.';
  const status = document.createElement('p');
  status.setAttribute('role','status');
  const recipientLabel = document.createElement('label');
  recipientLabel.textContent = 'Send to';
  const recipient = document.createElement('select');
  recipientLabel.append(recipient);
  const noteLabel = document.createElement('label');
  noteLabel.textContent = 'Message';
  const note = document.createElement('textarea');
  note.rows = 2;
  note.maxLength = 500;
  noteLabel.append(note);
  const save = document.createElement('button');
  save.type = 'button';
  save.textContent = 'Enable / save automatic message';
  const disable = document.createElement('button');
  disable.type = 'button';
  disable.textContent = 'Turn off automatic message';
  share.append(legend, details, status, recipientLabel, noteLabel, save, disable);
  button.before(share);

  const DEFAULT_MESSAGE = 'I’m locking my Pack. Talk to you later!';
  const privateChoice = () => ({recipient:null,message:null});
  let generation=0, actor=null, pending=null, busy=false, dirty=false, preference=privateChoice();
  const currentUser = () => typeof user !== 'undefined' ? user?.id : null;
  const currentContacts = () => typeof contacts !== 'undefined' && Array.isArray(contacts) ? contacts : [];
  const contactName = id => currentContacts().find(c=>c?.id===id)?.display_name || 'saved contact';
  function normalize(value){
    if (!value || (value.recipient!==null && (typeof value.recipient!=='string' || !value.recipient ||
        typeof value.message!=='string' || !value.message.trim()))) throw Error('Invalid preference');
    return value.recipient===null ? privateChoice() : {recipient:value.recipient,message:value.message};
  }
  function renderControls(){
    const valid=!!actor && !busy;
    status.textContent=preference.recipient
      ? 'ON — sends automatically to '+contactName(preference.recipient)
      : 'OFF — locks privately';
    if(dirty)status.textContent+=' · Unsaved changes';
    recipient.disabled=!valid;
    note.disabled=!valid || !recipient.value;
    save.disabled=!valid || !recipient.value || !note.value.trim();
    disable.disabled=!valid || !preference.recipient;
    button.disabled=!valid || dirty;
  }
  function fillChoices(){
    recipient.replaceChildren(new Option('Choose a contact',''));
    for(const c of currentContacts()){
      if(c?.id && c.id!==actor)recipient.add(new Option(c.display_name||'Contact',c.id));
    }
    if(preference.recipient && !Array.from(recipient.options).some(o=>o.value===preference.recipient))
      recipient.add(new Option('Saved contact (currently unavailable)',preference.recipient));
    recipient.value=preference.recipient||'';
    note.value=preference.message||'';
    dirty=false;
    renderControls();
  }
  function conceal(){
    actor=null; preference=privateChoice(); dirty=false;
    recipient.replaceChildren(new Option('Choose a contact',''));
    note.value=''; area.hidden=true; renderControls();
  }
  recipient.onchange=()=>{
    if(!recipient.value) note.value='';
    else if(!note.value)note.value=DEFAULT_MESSAGE;
    dirty=recipient.value!==(preference.recipient||'')||note.value.trim()!==(preference.message||'');
    renderControls();
  };
  note.oninput=()=>{
    dirty=recipient.value!==(preference.recipient||'')||note.value.trim()!==(preference.message||'');
    renderControls();
  };
  async function update(){
    const id=currentUser();
    if(!dialog.open||!id||typeof db==='undefined'||!db){
      generation++;pending=null;conceal();return;
    }
    if(busy||document.hidden||pending?.id===id)return;
    if(actor!==id)conceal();
    const request={id,ticket:++generation};pending=request;
    const valid=()=>generation===request.ticket&&dialog.open&&currentUser()===id&&!busy;
    try{
      const result=await db.rpc('pack_member_maintenance',{p_action:'status'});
      if(!valid())return;
      if(result.error||result.data?.scope!=='account'||result.data.allowed!==true||result.data.locked!==false){conceal();return;}
      const settings=await db.rpc('pack_lock_message_preference',{p_action:'get'});
      if(!valid())return;
      if(settings.error)throw Error();
      const next=normalize(settings.data);
      const changed=actor!==id||next.recipient!==preference.recipient||next.message!==preference.message;
      actor=id;preference=next;area.hidden=false;
      if(changed||!dirty)fillChoices();else renderControls();
    }catch(_){if(valid()){conceal();feedback.textContent='Could not load personal lock and message settings. Reload and try again.';}}
    finally{if(pending===request)pending=null;}
  }
  async function change(action){
    const id=currentUser(),target=recipient.value,body=note.value.trim();
    if(!id||actor!==id||busy||!dialog.open)return;
    if(action==='enable'){
      if(!target||!body||!currentContacts().some(c=>c?.id===target))return;
      if(!confirm('Automatically send this message to '+contactName(target)+' every time you personally lock your Pack? You can turn it off anytime.\n\n'+body))return;
    }
    generation++;pending=null;busy=true;renderControls();feedback.textContent='';
    try{
      const payload=action==='enable'?{p_action:action,p_recipient:target,p_message:body}:{p_action:action};
      const result=await db.rpc('pack_lock_message_preference',payload);
      if(result.error)throw Error();
      if(currentUser()!==id||!dialog.open)return;
      preference=normalize(result.data);dirty=false;
      feedback.textContent=action==='enable'?'Automatic message saved.':'Automatic message turned off.';
    }catch(_){if(currentUser()===id&&dialog.open)feedback.textContent='Could not confirm settings. Refresh before locking.';}
    finally{busy=false;if(currentUser()===id&&dialog.open){fillChoices();await update();}else conceal();}
  }
  save.onclick=()=>change('enable');
  disable.onclick=()=>change('disable');
  conceal();
  new MutationObserver(()=>{feedback.textContent='';update();}).observe(dialog,{attributes:true,attributeFilter:['open']});
  window.addEventListener('focus',update);
  window.addEventListener('pageshow',update);
  document.addEventListener('visibilitychange',update);
  setInterval(()=>{if(dialog.open&&!document.hidden)update();},10000);
  if(dialog.open)update();

  button.onclick=async()=>{
    const id=currentUser();
    if(busy||dirty||area.hidden||!dialog.open||button.disabled||!id||id!==actor)return;
    const chosen={...preference};
    // Only the original personal-lock confirmation; there is no separate message prompt.
    const warning='Lock only your account? You will need the site owner to unlock it.'+
      (chosen.recipient?' Your saved automatic message will be sent to '+contactName(chosen.recipient)+'.':'');
    if(!confirm(warning))return;
    generation++;pending=null;busy=true;renderControls();feedback.textContent='';
    let leaving=false;
    try{
      const result=await db.rpc('pack_member_lock_message',{p_confirmation:'LOCK PACK',
        p_expected_recipient:chosen.recipient,p_expected_message:chosen.message});
      if(result.error||result.data?.scope!=='account'||result.data.locked!==true||
         result.data.message_sent!==!!chosen.recipient)throw Error();
      if(currentUser()!==id)return;
      leaving=true;conceal();
      try{await db.auth.signOut();}catch(_){}
      location.reload();
    }catch(_){
      if(currentUser()===id&&dialog.open)feedback.textContent='Could not confirm the lock. Refresh settings; if the message cannot be sent, turn it off and lock privately.';
    }finally{if(!leaving){busy=false;await update();}}
  };
})();

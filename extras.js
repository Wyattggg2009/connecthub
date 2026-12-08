// ConnectHub 4: private attachments, reactions, saved messages, replies and screen sharing.
let extraReply=null,extraFile=null,extraReactions=[],extraSaved=new Set(),extraAt=0,extraBusy=false,extraRecord=null,extraRecordStream=null,extraRecordTimer=null;
const extraEmoji=['❤️','👍','😂','😍','😮','😢','🔥'];
const extraTypes=['image/jpeg','image/png','image/webp','image/gif','application/pdf','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav','video/mp4','video/webm','text/plain'];
function extraButton(t,fn){const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=safe(fn);return b}
function extraSummary(m){return m.removed?'Message removed':m.attachment_name?(m.body==='Attachment'?'':m.body+' · ')+m.attachment_name:m.body}
function extraComposer(){show('replyBar',!!extraReply);$('replyText').textContent=extraReply?'Replying to '+(extraReply.sender===user?.id?'yourself':nameFor(extraReply.sender))+': '+extraSummary(extraReply).slice(0,110):'';show('attachmentBar',!!extraFile);$('attachmentText').textContent=extraFile?extraFile.name+' · '+Math.max(1,Math.round(extraFile.size/1024))+' KB':'';$('message').required=!extraFile;photoPreview($('attachmentPreview'),extraFile);}
function extraReset(){extraReply=null;extraFile=null;$('filePicker').value='';extraComposer()}
function extraChoose(f){if(!f)return;const type=f.type.split(';')[0];if(!extraTypes.includes(type))throw Error('Choose a supported photo, video, audio, PDF or text file.');if(f.size>10485760)throw Error('Maximum attachment size is 10 MB.');extraFile=f;extraComposer()}
async function extraSend() {
  if (!peer || !user) return;
  const dest = peer.id, owner = user.id, session = ngRecentGeneration;
  const composer = $('message'), draft = composer.value, body = draft.trim();
  const file = extraFile, reply = extraReply, silent = $('ngSilent').checked, ttl = $('packTTL').value;
  if (!body && !file) return;
  const button = $('messageForm').querySelector('button[type=submit]'), status = $('genesisSendStatus');
  if (button.disabled) return;
  if (navigator.onLine === false) {
    ngSaveDraft();
    throw Error('You are offline. Your text remains in the composer; reconnect to send.');
  }
  const current = () => user?.id === owner && ngOwner === owner && ngRecentGeneration === session;
  const paint = text => {
    if (current() && peer?.id === dest && status) {
      status.textContent = text;
      status.hidden = !text;
    }
  };
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  ngSaveDraft();
  paint(file ? 'Uploading attachment…' : 'Sending…');
  try {
    const fields = {recipient: dest, body: body || 'Attachment', silent};
    if (ttl) fields.ttl_seconds = Number(ttl);
    if (reply) fields.reply_to = reply.id;
    const storage = file ? db.storage.from('ch-media') : null;
    if (storage) {
      fields.attachment_path = owner + '/' + dest + '/' + crypto.randomUUID();
      fields.attachment_name = file.name.slice(0, 180);
      fields.attachment_type = file.type.split(';')[0];
      check(await storage.upload(fields.attachment_path, file, {contentType: fields.attachment_type, upsert: false}));
      paint('Sending attachment…');
    }
    if (!current()) throw Error('Session changed');
    const result = await db.from('ch_messages').insert(fields).select().single();
    // A timeout can arrive after the insert commits. Only clean up a confirmed rejection.
    if (storage && current() && result.error?.code && result.status >= 400 && result.status < 500 && ![408, 499].includes(result.status)) {
      await storage.remove([fields.attachment_path]).catch(() => {});
    }
    const message = check(result);
    if (!current()) return;
    ngSent(dest, draft);
    if (peer?.id === dest) {
      if (composer.value === draft) composer.value = '';
      if (extraFile === file) {
        extraFile = null;
        $('filePicker').value = '';
      }
      if (extraReply === reply) extraReply = null;
      extraComposer();
      if ($('ngSilent').checked === silent) $('ngSilent').checked = false;
      ngSaveDraft();
      $('messageForm').dataset.typing = String(!!composer.value.trim());
    }
    onMessage(message);
    paint(messageHistory.before ? 'Sent.' : '');
  } catch (error) {
    paint('Send not confirmed. Check the conversation before retrying.');
    if (current() && peer?.id === dest) ngSaveDraft();
    throw error;
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}
async function extraLoad(force=false){if(!user||!peer||extraBusy||(!force&&Date.now()-extraAt<6000))return;extraBusy=true;extraAt=Date.now();const me=user.id,id=peer.id,history=messageHistory,page=history.before;try{const ids=[...messages.keys()];const [r,s]=await Promise.all([ids.length?db.from('ch_reactions').select('message_id,user_id,emoji').in('message_id',ids):Promise.resolve({data:[]}),db.from('ch_saved').select('message_id').eq('user_id',me).limit(1000)]);if(user?.id!==me||peer?.id!==id||history!==messageHistory||page!==history.before)return;const next=check(r),saved=new Set(check(s).map(x=>x.message_id));const changed=JSON.stringify(next)!==JSON.stringify(extraReactions)||JSON.stringify([...saved])!==JSON.stringify([...extraSaved]);extraReactions=next;extraSaved=saved;if(changed)renderMessages()}finally{extraBusy=false}}
async function extraReact(m,emoji){const old=extraReactions.find(x=>x.message_id===m.id&&x.user_id===user.id);if(old?.emoji===emoji)check(await db.from('ch_reactions').delete().eq('message_id',m.id).eq('user_id',user.id));else if(old)check(await db.from('ch_reactions').update({emoji}).eq('message_id',m.id).eq('user_id',user.id));else check(await db.from('ch_reactions').insert({message_id:m.id,emoji}));extraReactions=extraReactions.filter(x=>!(x.message_id===m.id&&x.user_id===user.id));if(old?.emoji!==emoji)extraReactions.push({message_id:m.id,user_id:user.id,emoji});renderMessages();extraLoad(true).catch(()=>{})}
async function extraSave(m){if(extraSaved.has(m.id)){check(await db.from('ch_saved').delete().eq('message_id',m.id).eq('user_id',user.id));extraSaved.delete(m.id);notice('Removed from saved messages')}else{check(await db.from('ch_saved').insert({message_id:m.id}));extraSaved.add(m.id);notice('Message saved')}renderMessages()}
async function extraDownload(m){const blob=check(await db.storage.from('ch-media').download(m.attachment_path));const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=m.attachment_name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
let extraPreviewRequest = 0;
async function extraPreview(message) {
  const request = ++extraPreviewRequest, owner = user;
  const box = $('mediaContent'), dialog = $('mediaDialog');
  box.replaceChildren();
  $('mediaTitle').textContent = message.attachment_name;
  dialog.showModal();
  const type = message.attachment_type || '';
  let node;
  if (type.startsWith('image/')) {
    node = document.createElement('img');
    node.alt = message.attachment_name;
  } else if (type.startsWith('audio/')) {
    node = document.createElement('audio');
    node.controls = true;
  } else if (type.startsWith('video/')) {
    node = document.createElement('video');
    node.controls = true;
    node.playsInline = true;
  } else {
    box.append(extraButton('Download file', () => extraDownload(message)));
    return;
  }
  box.textContent = 'Loading attachment…';
  const current = () => dialog.open && user === owner && extraPreviewRequest === request;
  try {
    const result = await db.storage.from('ch-media').download(message.attachment_path);
    if (!current()) return;
    const url = URL.createObjectURL(check(result));
    node.src = url;
    box.replaceChildren(node);
    dialog.addEventListener('close', () => {
      node.removeAttribute('src');
      URL.revokeObjectURL(url);
    }, {once: true});
  } catch (error) {
    if (!current()) return;
    box.replaceChildren(document.createTextNode('Could not load the attachment. '), extraButton('Retry', () => extraPreview(message)));
  }
}
function extraDecorate(m,row,b,t){if(m.reply_to&&!m.removed){const quoted=messages.get(m.reply_to);const text=quoted?extraSummary(quoted).slice(0,150):'Earlier message';const q=quoted?.removed?document.createElement('div'):extraButton(text,()=>openReplyTarget(m.reply_to));q.className='quote genesisReplyQuote';q.textContent=text;if(q.tagName==='BUTTON')q.setAttribute('aria-label','Go to original message: '+text);b.prepend(q)}if(m.removed){b.classList.add('removed');return}if(m.edited_at)t.append(' · Edited');if(m.expires_at)t.append(' · Disappears '+new Date(m.expires_at).toLocaleString());if(m.attachment_path){const file=document.createElement('div');file.className='fileCard';file.append(document.createTextNode('📎 '+m.attachment_name),extraButton('Open',()=>extraPreview(m)),extraButton('Download',()=>extraDownload(m)));if(m.attachment_type?.startsWith('image/'))b.append(photoInline('ch-media',m.attachment_path,m.attachment_name,()=>extraPreview(m)));b.append(file)}const reactions=extraReactions.filter(x=>x.message_id===m.id);if(reactions.length){const line=document.createElement('div');line.className='reactionLine';for(const emoji of [...new Set(reactions.map(x=>x.emoji))]){line.append(extraButton(emoji+' '+reactions.filter(x=>x.emoji===emoji).length,()=>extraReact(m,emoji)))}row.append(line)}const actions=document.createElement('div');actions.className='messageActions';actions.append(packSpeakButton(m,m.sender===user.id?profile.display_name:nameFor(m.sender)),extraButton('↩ Reply',()=>{extraReply=m;extraComposer();$('message').focus()}),extraButton('☺ React',()=>{const el=$('reactionGrid');el.replaceChildren(...extraEmoji.map(e=>extraButton(e,async()=>{$('reactionDialog').close();await extraReact(m,e)})));$('reactionDialog').showModal()}),extraButton(extraSaved.has(m.id)?'★ Saved':'☆ Save',()=>extraSave(m)));if(!m.attachment_path&&!m.expires_at)actions.append(extraButton('Forward',()=>packForward(m)));if(m.sender===user.id){actions.append(extraButton('Edit',()=>{ $('editMessageValue').value=m.body;$('editMessageDialog').dataset.id=m.id;$('editMessageDialog').showModal()}),extraButton('Remove',async()=>{if(!confirm('Remove this message for both participants?'))return;const r=check(await db.from('ch_messages').update({removed:true}).eq('id',m.id).select().single());applyMessageUpdate(r)}))}row.append(actions)}
async function extraLibrary(kind){const me=user.id,d=$('libraryDialog'),box=$('libraryList');$('libraryTitle').textContent=kind==='saved'?'Saved messages':'Shared files';box.replaceChildren();d.showModal();let rows;if(kind==='saved'){const refs=check(await db.from('ch_saved').select('message_id').order('created_at',{ascending:false}).limit(100));rows=refs.length?check(await db.from('ch_messages').select('*').in('id',refs.map(x=>x.message_id)).eq('removed',false).order('created_at',{ascending:false})):[]}else if(peer){const id=peer.id;rows=check(await db.from('ch_messages').select('*').or('and(sender.eq.'+me+',recipient.eq.'+id+'),and(sender.eq.'+id+',recipient.eq.'+me+')').not('attachment_path','is',null).eq('removed',false).order('created_at',{ascending:false}).limit(100))}else rows=[];if(user?.id!==me||!d.open)return;for(const m of rows){const row=document.createElement('div');row.className='libraryRow';const t=document.createElement('strong');t.textContent=extraSummary(m);const sub=document.createElement('small');sub.textContent=new Date(m.created_at).toLocaleString();row.append(t,sub);if(m.attachment_path)row.append(extraButton('Open attachment',()=>{d.close();return extraPreview(m)}));row.append(extraButton('Open conversation',async()=>{const id=m.sender===me?m.recipient:m.sender;const c=contacts.find(x=>x.id===id);if(!c)throw Error('Contact not available');d.close();await selectPeer(c)}));box.append(row)}if(!rows.length)box.textContent='Nothing here yet.'}
async function extraRecordVoice(){if(extraRecord){extraRecord.stop();return}if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Voice recording is not supported by this browser');const dest=peer?.id,me=user?.id;const stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!peer||peer.id!==dest||user?.id!==me){stream.getTracks().forEach(t=>t.stop());return}extraRecordStream=stream;let rec;try{rec=new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());throw e}const chunks=[];extraRecord=rec;rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=()=>{clearTimeout(extraRecordTimer);stream.getTracks().forEach(t=>t.stop());extraRecord=null;extraRecordStream=null;$('voiceNote').textContent='🎙';if(peer?.id!==dest||user?.id!==me||!chunks.length)return;try{const type=(rec.mimeType||chunks[0].type).split(';')[0],ext=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';extraChoose(new File(chunks,'voice-note-'+Date.now()+'.'+ext,{type}));notice('Voice note ready. Press Send to share.')}catch(e){report(e)}};rec.start();$('voiceNote').textContent='⏹ Stop';extraRecordTimer=setTimeout(()=>{if(rec.state==='recording')rec.stop()},60000)}
function extraStopRecord(){if(extraRecord?.state==='recording'){extraRecord.onstop=null;extraRecord.stop()}extraRecordStream?.getTracks().forEach(t=>t.stop());clearTimeout(extraRecordTimer);extraRecord=null;extraRecordStream=null;$('voiceNote').textContent='🎙'}
function extraScreenDraw(context, video, x, y, width, height) {
  const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
  const frameWidth = video.videoWidth * scale;
  const frameHeight = video.videoHeight * scale;
  context.drawImage(video, x + (width - frameWidth) / 2, y + (height - frameHeight) / 2, frameWidth, frameHeight);
}

async function extraScreenComposite(screen, camera, cameraTrack) {
  const canvas = document.createElement('canvas');
  if (typeof canvas.captureStream !== 'function') return null;
  const context = canvas.getContext('2d', {alpha: false});
  if (!context) return null;
  const source = document.createElement('video');
  source.muted = true;
  source.playsInline = true;
  source.srcObject = screen;
  let output, timer;
  const stop = () => {
    clearInterval(timer);
    source.pause();
    source.srcObject = null;
    output?.getTracks().forEach(track => track.stop());
  };
  try {
    await source.play();
    canvas.width = 1280;
    canvas.height = 720;
    const paint = () => {
      if (!source.videoWidth || !source.videoHeight) return;
      context.fillStyle = '#101820';
      context.fillRect(0, 0, canvas.width, canvas.height);
      extraScreenDraw(context, source, 0, 0, canvas.width, canvas.height);
      if (!cameraTrack.enabled || cameraTrack.muted || cameraTrack.readyState !== 'live' || !camera.videoWidth || !camera.videoHeight || camera.readyState < 2) return;
      const width = 256, height = 144, inset = 20;
      const x = canvas.width - width - inset, y = canvas.height - height - inset;
      context.fillStyle = '#101820';
      context.fillRect(x - 3, y - 3, width + 6, height + 6);
      extraScreenDraw(context, camera, x, y, width, height);
    };
    paint();
    output = canvas.captureStream(20);
    const track = output.getVideoTracks()[0];
    if (!track) throw Error('Could not prepare the shared video');
    try { track.contentHint = 'detail'; } catch {}
    timer = setInterval(paint, 50);
    return {track, stop};
  } catch (error) {
    stop();
    return null;
  }
}

function extraScreenRelease(c) {
  c.screenComposite?.stop();
  for (const track of c.share?.getTracks() || []) {
    track.onended = null;
    track.stop();
  }
  c.screenComposite = null;
  c.screenSender = null;
  c.share = null;
}

function extraScreenButton(sharing) {
  const control = $('screenShare');
  control.textContent = sharing ? 'Stop sharing' : 'Share screen';
  control.setAttribute('aria-pressed', String(sharing));
}

async function extraScreen() {
  const c = call;
  if (!c?.video || !c.pc) throw Error('Connect a video call first');
  if (c.share) return extraScreenStop(c);
  if (!stableConnected(c)) throw Error('Connect a video call first');
  if (c.recovery.mediaBusy) throw Error('Another media change is in progress');
  const camera = c.stream?.getVideoTracks()[0];
  const sender = c.pc.getSenders().find(item => item.track === camera);
  if (!sender) throw Error('No video track');
  if (!navigator.mediaDevices?.getDisplayMedia) throw Error('Screen sharing is not supported here');

  c.recovery.mediaBusy = true;
  let screen, composite;
  try {
    screen = await navigator.mediaDevices.getDisplayMedia({video: true, audio: false});
    if (call !== c) return;
    const track = screen.getVideoTracks()[0];
    if (!track || track.readyState !== 'live') return;
    const preview = $('localVideo');
    composite = await extraScreenComposite(screen, preview, camera);
    if (call !== c || track.readyState !== 'live') return;
    await sender.replaceTrack(composite?.track || track);
    if (call !== c) return;
    if (track.readyState !== 'live') {
      await sender.replaceTrack(camera);
      return;
    }
    c.share = screen;
    c.screenComposite = composite;
    c.screenSender = sender;
    track.onended = () => extraScreenStop(c).catch(report);
    if (!composite) {
      preview.srcObject = screen;
      notice('Sharing your screen only on this browser.');
    }
    extraScreenButton(true);
  } finally {
    if (c.share !== screen) {
      composite?.stop();
      screen?.getTracks().forEach(track => track.stop());
    }
    c.recovery.mediaBusy = false;
  }
}

async function extraScreenStop(c) {
  if (!c.share || c.screenStopping) return;
  c.screenStopping = true;
  try {
    if (call === c) await c.screenSender?.replaceTrack(c.stream?.getVideoTracks()[0] || null);
  } finally {
    extraScreenRelease(c);
    c.screenStopping = false;
    if (call === c) {
      $('localVideo').srcObject = c.stream;
      extraScreenButton(false);
      c.recovery.lastMode = null;
      stableQuality(c).catch(() => {});
    }
  }
}
function extraWire(){photoPaste($('message'),extraChoose);button('attachBtn',()=>$('filePicker').click());$('filePicker').onchange=safe(()=>extraChoose($('filePicker').files[0]));button('clearAttachment',()=>{extraFile=null;$('filePicker').value='';extraComposer()});button('cancelReply',()=>{extraReply=null;extraComposer()});button('voiceNote',extraRecordVoice);button('savedLibrary',()=>extraLibrary('saved'));button('sharedLibrary',()=>extraLibrary('files'));for(const [id,d] of [['closeLibrary','libraryDialog'],['closeMedia','mediaDialog'],['closeReact','reactionDialog'],['cancelEditMessage','editMessageDialog'],['forwardCancel','forwardDialog']])button(id,()=>$(d).close());form('forwardForm',extraForward);form('editMessageForm',async()=>{const id=$('editMessageDialog').dataset.id,body=$('editMessageValue').value.trim();if(!body)return;const r=check(await db.from('ch_messages').update({body}).eq('id',id).select().single());applyMessageUpdate(r);if($('editMessageDialog').open&&$('editMessageDialog').dataset.id===id)$('editMessageDialog').close()});button('screenShare',extraScreen)}

let packForwardDraft = null;
function packForward(message) {
  if (!contacts.length) throw Error('No contacts available');
  packForwardDraft = {body: message.body};
  $('forwardContact').replaceChildren(...contacts.map(contact => new Option(contact.display_name, contact.id)));
  $('forwardPreview').textContent = message.body;
  $('forwardDialog').showModal();
}

async function extraForward() {
  const owner = user, session = ngRecentGeneration, draft = packForwardDraft;
  const dialog = $('forwardDialog'), button = $('forwardForm').querySelector('button[type=submit]');
  const recipient = $('forwardContact').value;
  if (!owner || !dialog.open || button.disabled) return;
  if (!draft?.body || !contacts.some(contact => contact.id === recipient)) throw Error('Contact unavailable');
  button.disabled = true;
  try {
    const row = check(await db.from('ch_messages').insert({recipient, body: ('Forwarded message:\n' + draft.body).slice(0, 4000)}).select().single());
    if (user !== owner || ngRecentGeneration !== session) return;
    if (packForwardDraft === draft) {
      dialog.close();
      packForwardDraft = null;
    }
    notice('Message forwarded');
    onMessage(row);
  } finally {
    button.disabled = false;
  }
}

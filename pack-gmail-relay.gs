/**
 * The Pack 40 — optional Gmail delivery relay.
 * Install as a standalone Google Apps Script. Never publish its secret.
 * Run setupRelay once, then deploy as a web app executing as you, access Anyone.
 * Only HMAC-authenticated server requests may send mail.
 */
function setupRelay() {
  var p=PropertiesService.getScriptProperties();
  if(!p.getProperty('PACK_RELAY_SECRET'))p.setProperty('PACK_RELAY_SECRET',Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,''));
  // Authorize MailApp before deploying; this does not send an email.
  Logger.log('Remaining recipient quota: '+MailApp.getRemainingDailyQuota());
  Logger.log('Open Project Settings > Script Properties to copy PACK_RELAY_SECRET securely.');
}
function reply(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
function hex(bytes){return bytes.map(function(x){return ('0'+((x+256)%256).toString(16)).slice(-2)}).join('');}
function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;var diff=0;for(var i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
function doGet(){return reply({ok:true,service:'pack-mail-relay',version:1});}
function doPost(e){
  var lock=null;
  try{
    var raw=e&&e.postData&&e.postData.contents;
    if(typeof raw!=='string'||raw.length>25000)return reply({ok:false,error:'Invalid request'});
    var w=JSON.parse(raw),p=PropertiesService.getScriptProperties(),secret=p.getProperty('PACK_RELAY_SECRET');
    if(!secret||!/^\d{10}$/.test(String(w.ts))||Math.abs(Date.now()/1000-Number(w.ts))>90||typeof w.payload!=='string'||! /^[a-f0-9]{64}$/.test(String(w.sig)))return reply({ok:false,error:'Forbidden'});
    var expected=hex(Utilities.computeHmacSha256Signature(String(w.ts)+'.'+w.payload,secret,Utilities.Charset.UTF_8));
    if(!same(expected,w.sig))return reply({ok:false,error:'Forbidden'});
    var b=JSON.parse(w.payload);
    if(b.action==='status')return reply({ok:true,remaining:MailApp.getRemainingDailyQuota()});
    if(b.action!=='send'||typeof b.id!=='string'||b.id.length<8||b.id.length>160||typeof b.to!=='string'||b.to.length>254||! /^[^\s@,;<>]+@[^\s@,;<>]+\.[A-Za-z]{2,}$/.test(b.to)||typeof b.subject!=='string'||b.subject.length>150||/[\r\n]/.test(b.subject)||typeof b.text!=='string'||b.text.length>6000)return reply({ok:false,error:'Invalid mail'});
    lock=LockService.getScriptLock();if(!lock.tryLock(5000))return reply({ok:false,error:'Busy'});
    var now=Date.now(),props=p.getProperties(),total=0;
    Object.keys(props).forEach(function(k){if(k.indexOf('sent:')!==0)return;var t=Number(props[k]);if(!isFinite(t)||now-t>86400000)p.deleteProperty(k);else total++;});
    var id='sent:'+hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,b.id,Utilities.Charset.UTF_8));
    if(p.getProperty(id))return reply({ok:true,id:b.id,deduplicated:true});
    if(total>=80||MailApp.getRemainingDailyQuota()<1)return reply({ok:false,error:'Free daily email allowance reached'});
    // Reserve before sending: uncertain delivery is never automatically duplicated.
    p.setProperty(id,String(now));
    try{MailApp.sendEmail({to:b.to,subject:b.subject,body:b.text,name:'The Pack'});}
    catch(err){p.deleteProperty(id);return reply({ok:false,error:'Mail delivery rejected'});}
    return reply({ok:true,id:b.id});
  }catch(err){return reply({ok:false,error:'Relay request failed'});}
  finally{if(lock)try{lock.releaseLock();}catch(err){}}
}

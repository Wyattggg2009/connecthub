/* Nostalgia Mode: an email-style presentation for an existing Pack direct conversation. */
(function(root){
'use strict';
if(!root||!root.document)return;
var doc=root.document;
var $=function(id){return doc.getElementById(id)};
var MODE_KEY='pack-nostalgia-mode-v1';
var FILTER_KEY='pack-nostalgia-filter-v1';
var modes={},filters={},lastPeer='';
var app,thread,compose,toggleChat,toggleSide,subject,fromLine,toLine,folderButtons=[];
var originalPlaceholder='',originalSendLabel='',originalPresence='';
function read(key){
 try{var value=JSON.parse(root.localStorage.getItem(key)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}
 catch(e){return {}}
}
function write(key,value){try{root.localStorage.setItem(key,JSON.stringify(value))}catch(e){}}
modes=read(MODE_KEY);filters=read(FILTER_KEY);
function peerId(){return $('messages')?.dataset.peer||''}
function peerName(){return $('peerName')?.textContent?.trim()||'Your person'}
function myName(){return $('me')?.textContent?.trim()||'Me'}
function active(){var id=peerId();return !!id&&modes[id]===true}
function make(tag,text,cls){
 var n=doc.createElement(tag);
 if(text!==undefined)n.textContent=text;
 if(cls)n.className=cls;
 return n;
}
function makeButton(text,label,cls,fn){
 var b=make('button',text,cls);b.type='button';b.setAttribute('aria-label',label);b.title=label;b.addEventListener('click',fn);return b;
}
function build(){
 app=$('app');
 var chat=$('chat'),contacts=$('contacts'),sideTitle=doc.querySelector('.ngContactTitle'),header=chat?.querySelector(':scope > header');
 if(!app||!chat||!contacts||!sideTitle||!header||$('packNostalgiaThread'))return false;
 originalPlaceholder=$('message')?.getAttribute('placeholder')||'Message';
 originalSendLabel=$('messageForm')?.querySelector('.genesisSendLabel')?.textContent||'Send';
 originalPresence=$('peerPresence')?.textContent||'Private conversation';

 toggleSide=makeButton('✉ Letters','Toggle Nostalgia Mode for this conversation','packNostalgiaToggle packNostalgiaSideToggle',toggle);
 sideTitle.append(toggleSide);
 toggleChat=makeButton('✉','Toggle Nostalgia Mode','packNostalgiaToggle packNostalgiaChatToggle',toggle);
 var contactButton=$('ngContactOpen');
 if(contactButton)header.insertBefore(toggleChat,contactButton);else header.append(toggleChat);

 thread=make('section',undefined,'packNostalgiaThread');
 thread.id='packNostalgiaThread';
 thread.hidden=true;
 thread.setAttribute('aria-label','Email-style conversation details');

 var top=make('div',undefined,'packNostalgiaTopline');
 top.append(make('strong','PACK MAIL'),make('span','PRIVATE CORRESPONDENCE'));
 var subjectLine=make('div',undefined,'packNostalgiaSubject');
 subjectLine.append(make('span','SUBJECT'),make('strong','Our first hello'));
 var people=make('div',undefined,'packNostalgiaPeople');
 fromLine=make('span');toLine=make('span');
 people.append(fromLine,toLine);
 var folders=make('nav',undefined,'packNostalgiaFolders');
 folders.setAttribute('aria-label','Mail folders');
 [['all','All mail'],['received','Inbox'],['sent','Sent']].forEach(function(item){
  var b=makeButton(item[1],item[1],'',function(){setFilter(item[0])});
  b.dataset.mailFilter=item[0];folders.append(b);folderButtons.push(b);
 });
 var note=make('p','A little mailbox for the messages that began your story.','packNostalgiaNote');
 thread.append(top,subjectLine,people,folders,note);
 var loc=$('locBanner');
 if(loc)loc.after(thread);else header.after(thread);

 compose=make('div',undefined,'packNostalgiaCompose');
 compose.id='packNostalgiaCompose';
 compose.hidden=true;
 compose.append(make('span','↩','packNostalgiaComposeIcon'),make('span','Your reply stays in this same letter thread.','packNostalgiaComposeText'));
 var form=$('messageForm');
 if(form)form.before(compose);

 var messageBox=$('messages');
 if(messageBox&&typeof root.MutationObserver==='function'){
  var observer=new MutationObserver(function(){
   var id=peerId();
   if(id!==lastPeer){lastPeer=id;paint()}
   if(active())decorateMessages();
  });
  observer.observe(messageBox,{childList:true,subtree:true,attributes:true,attributeFilter:['data-peer']});
 }
 var peerLabel=$('peerName');
 if(peerLabel&&typeof root.MutationObserver==='function'){
  new MutationObserver(function(){if(active())decorateMessages()}).observe(peerLabel,{childList:true,characterData:true,subtree:true});
 }
 paint();
 return true;
}
function setFilter(next){
 var id=peerId();if(!id)return;
 filters[id]=next;write(FILTER_KEY,filters);
 applyFilter(next);
}
function applyFilter(next){
 var box=$('messages');if(!box)return;
 box.dataset.packNostalgiaFilter=next;
 folderButtons.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.mailFilter===next))});
}
function decorateMessages(){
 if(!active())return;
 var rows=$('messages')?.querySelectorAll('.bubbleRow')||[];
 var me=myName(),other=peerName();
 rows.forEach(function(row){
  var mine=row.classList.contains('mine');
  var from=mine?me:other,to=mine?other:me;
  var head=row.querySelector('.packNostalgiaMailHead');
  if(!head){
   head=make('div',undefined,'packNostalgiaMailHead');
   var fromWrap=make('div',undefined,'packNostalgiaFrom');
   var toWrap=make('div',undefined,'packNostalgiaTo');
   fromWrap.append(make('span','From'),make('strong',''));
   toWrap.append(make('span','To'),make('strong',''));
   head.append(fromWrap,toWrap);
   row.insertBefore(head,row.firstChild);
  }
  var f=head.querySelector('.packNostalgiaFrom strong'),t=head.querySelector('.packNostalgiaTo strong');
  if(f)f.textContent=from;if(t)t.textContent=to;
 });
}
function paint(){
 if(!app)return;
 var id=peerId(),enabled=!!id&&modes[id]===true;
 app.classList.toggle('packNostalgiaMode',enabled);
 doc.documentElement.toggleAttribute('data-pack-nostalgia',enabled);
 if(toggleSide){toggleSide.disabled=!id;toggleSide.setAttribute('aria-pressed',String(enabled));toggleSide.textContent=enabled?'✉ Letters on':'✉ Letters'}
 if(toggleChat){toggleChat.disabled=!id;toggleChat.setAttribute('aria-pressed',String(enabled));toggleChat.textContent=enabled?'✉':'✉';toggleChat.title=enabled?'Turn Nostalgia Mode off':'Turn Nostalgia Mode on'}
 if(thread)thread.hidden=!enabled;
 if(compose)compose.hidden=!enabled;
 var message=$('message'),sendLabel=$('messageForm')?.querySelector('.genesisSendLabel'),presence=$('peerPresence');
 if(message)message.placeholder=enabled?'Write a letter to '+peerName()+'…':originalPlaceholder;
 if(sendLabel)sendLabel.textContent=enabled?'Send letter':originalSendLabel;
 if(presence)presence.textContent=enabled?'Email thread · Private between you two':originalPresence;
 if(enabled){
  if(fromLine)fromLine.textContent='From: '+myName();
  if(toLine)toLine.textContent='To: '+peerName();
  applyFilter(filters[id]||'all');
  decorateMessages();
 }else if($('messages'))delete $('messages').dataset.packNostalgiaFilter;
}
function toggle(){
 var id=peerId();if(!id)return;
 modes[id]=!active();write(MODE_KEY,modes);paint();
}
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',build,{once:true});else build();
})(typeof window==='object'?window:null);

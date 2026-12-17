/* Isolated, mock-only messaging contract. No live backend calls. */
(function(root){
"use strict";
function createMockMessaging({actor, contacts, clock=()=>Date.now()}){
  const allowed=new Set(contacts);
  const messages=[];
  let serial=0;
  function peer(id){if(id===actor||!allowed.has(id))throw Error("Contact unavailable");}
  return Object.freeze({
    send(id,body,ttlSeconds=null){
      peer(id);
      if(typeof body!=="string"||!body.trim()||body.length>4000)throw Error("Invalid message");
      if(ttlSeconds!==null&&![3600,86400,604800].includes(ttlSeconds))throw Error("Invalid expiration");
      const now=clock();
      const row={id:String(++serial),sender:actor,recipient:id,body,created_at:new Date(now).toISOString(),expires_at:ttlSeconds===null?null:new Date(now+ttlSeconds*1000).toISOString(),removed:false};
      messages.push(row);
      return {...row};
    },
    list(id){
      peer(id);
      return messages.filter(m=>!m.removed&&(!m.expires_at||Date.parse(m.expires_at)>clock())&&((m.sender===actor&&m.recipient===id)||(m.recipient===actor&&m.sender===id))).map(m=>({...m}));
    }
  });
}
root.PackNhostMockMessaging=Object.freeze({createMockMessaging});
})(globalThis);

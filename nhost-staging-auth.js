/* Development preview only. One in-memory synthetic session per instance. */
(function(root) {
  'use strict';
  const project='https://youlkhqgkymnkcsrvhmk';
  const auth=project+'.auth.us-east-1.nhost.run/v1';
  const functions=project+'.functions.us-east-1.nhost.run/v1/';
  const graphql=project+'.hasura.us-east-1.nhost.run/v1/graphql';
  const services=['pack-turn','pack-ntfy','pack-opposite-ai','pack-reach40','pack-email','pack-signup50','connecthub-push','connecthub-admin'];
  function createClient(fetcher=root.fetch.bind(root)) {
    let session=null,generation=0,listing=null;
    const requests=new Set();
    function clear(){
      generation++;
      session=null;listing=null;
      for(const controller of requests)controller.abort();
      requests.clear();
    }
    async function post(url,body,token,requestId){
      const controller=new AbortController(),epoch=generation;
      requests.add(controller);
      const timer=setTimeout(()=>controller.abort(),15000);
      try{
        const headers={'Content-Type':'application/json'};
        if(token)headers.Authorization='Bearer '+token;
        if(requestId)headers['x-pack-request']=requestId;
        const response=await fetcher(url,{method:'POST',headers,body:JSON.stringify(body),
          credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
        if(!response.ok)throw Error('Staging request rejected ('+response.status+')');
        const result=await response.json();
        if(epoch!==generation)throw Error('Session changed');
        return result;
      } finally {clearTimeout(timer);requests.delete(controller)}
    }
    function requireSession(){
      if(!session)throw Error('Synthetic sign-in required');
      return session.accessToken;
    }
    function chat(payload,nonce){
      return post(functions+'pack-chat',payload,requireSession(),nonce||root.crypto.randomUUID());
    }
    async function signOut(){
      const old=session;
      clear();
      if(old)await post(auth+'/signout',{refreshToken:old.refreshToken,all:false},old.accessToken);
    }
    return Object.freeze({
      async signInSynthetic(email,password){
        if(!/^migration-test-[a-z0-9-]+@example\.com$/i.test(email))throw Error('Only synthetic migration accounts are permitted.');
        if(session)await signOut();
        clear();
        const result=await post(auth+'/signin/email-password',{email,password});
        const s=result.session;
        if(!s?.accessToken||!s.refreshToken||!s.user?.id||s.user.email!==email)throw Error('Unexpected authentication response.');
        session=s;
        return {id:s.user.id};
      },
      async probe(){
        const result=await post(graphql,{query:'query PackAuthenticatedProbe { __typename }'},requireSession());
        if(result.errors||!result.data?.__typename)throw Error('GraphQL probe rejected.');
        return true;
      },
      async status(service){
        if(!services.includes(service))throw Error('Unknown staging service');
        return post(functions+service,{action:'status'},requireSession(),root.crypto.randomUUID());
      },
      list(){
        if(!listing){
          const task=chat({action:'list'}).finally(()=>{if(listing===task)listing=null});
          listing=task;
        }
        return listing;
      },
      send(text,requestId){
        if(typeof text!=='string'||!text.trim()||text.length>500)throw Error('Enter up to 500 characters.');
        return chat({action:'send',text},requestId);
      },
      edit:(id,text)=>chat({action:'edit',id,text}),
      acknowledge:id=>chat({action:'read',id}),
      remove:id=>chat({action:'remove',id}),
      testOffer:()=>chat({action:'call'}),
      incoming:()=>chat({action:'incoming'}),
      signOut
    });
  }
  root.PackNhostStaging=Object.freeze({createClient,services:Object.freeze(services)});
})(globalThis);

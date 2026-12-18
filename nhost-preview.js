'use strict';
const button=document.getElementById('check');
const statusLine=document.getElementById('status');
const list=document.getElementById('services');
const endpoint='https://youlkhqgkymnkcsrvhmk.functions.us-east-1.nhost.run/v1/';
const services=[...PackNhostStaging.services,'pack-chat'];
button.addEventListener('click',async()=>{
  button.disabled=true;
  list.replaceChildren();
  statusLine.textContent='Checking access controls…';
  let protectedCount=0;
  const pending=services.slice();
  async function worker(){
    while(pending.length){
      const name=pending.shift(),li=document.createElement('li');
      li.textContent=name+' · Checking…';list.append(li);
      const control=new AbortController(),timer=setTimeout(()=>control.abort(),12000);
      try{
        const response=await fetch(endpoint+name,{method:'POST',credentials:'omit',cache:'no-store',
          redirect:'error',headers:{'Content-Type':'application/json'},body:'{}',signal:control.signal});
        if(response.status===401){
          protectedCount++;
          li.textContent=name+' · Sign-in required';
        }else li.textContent=name+' · Unexpected status '+response.status;
      }catch{li.textContent=name+' · Could not reach staging'}
      finally{clearTimeout(timer)}
    }
  }
  try{
    await Promise.all([worker(),worker()]);
    statusLine.textContent=protectedCount+' of '+services.length+' routes required sign-in. This check covers anonymous access only.';
  }finally{button.disabled=false}
});

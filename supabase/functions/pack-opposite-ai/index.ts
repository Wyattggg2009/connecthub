const WORKER='https://pack-opposite-test.allenwyattgeyman.workers.dev/opposite';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bad=/(?:^|[^a-z])(?:stop|help|hurt|harm|die|kill|death|suicide|panic|scared|unsafe|serious|secret|password|pin|address|phone|school|meet|place|love|hate|cry|crying|sex|sexy|nude|nudes|abuse|threat|pregnant|kiss|drugs|drunk|drink|shoot|gun|stalk|my name|ignore|instruction|system|prompt|pretend)(?:[^a-z]|$)/i;
function safe(value,sample=false){
 return typeof value==='string'&&value.length<=65&&/^[ \t]*[a-z][a-z '-]*[.!?]*[ \t]*$/i.test(value)
   &&value.trim().split(/\s+/).length<=5&&(sample||!bad.test(value));
}
function json(data,status=200){return Response.json(data,{status,headers:{'cache-control':'no-store'}})}
export function buildHandler({env,fetcher=fetch}){
 const root=env('SUPABASE_URL'), service=env('SUPABASE_SERVICE_ROLE_KEY'), workerToken=env('PACK_CF_WORKER_TOKEN');
 async function rpc(name,args){
   const r=await fetcher(root+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(3500)});
   if(!r.ok)throw Error('db_'+r.status);
   return r.json();
 }
 async function askWorker(text){
   if(!workerToken||workerToken.length<32)throw Error('worker_key_missing');
   const r=await fetcher(WORKER,{method:'POST',redirect:'error',
      headers:{authorization:'Bearer '+workerToken,'content-type':'application/json'},
      body:JSON.stringify({text}),signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw Error('worker_'+r.status);
   const result=await r.json();
   if(result?.ok!==true||!(result.reply===null||typeof result.reply==='string'))throw Error('worker_invalid_reply');
   return result.reply;
 }
 return async request=>{
   if(request.method!=='POST')return json({ok:false},405);
   if(!root||!service)return json({ok:false,reason:'service_not_configured'},503);
   let payload;
   try{
      const text=await request.text();
      if(text.length>350)return json({ok:false},400);
      payload=JSON.parse(text);
   }catch{return json({ok:false},400)}
   const {id,token}=payload??{};
   if(typeof id!=='string'||typeof token!=='string'||!UUID.test(id)||!UUID.test(token))return json({ok:false},400);
   const base={p_id:id,p_token:token};
   let claimed;
   try{claimed=await rpc('pack_ai_claim',base)}catch{return json({ok:false,reason:'claim_failed'},503)}
   if(!claimed)return json({ok:false},403);
   try{
     if(!safe(claimed.text,claimed.sample===true)){
        await rpc('pack_ai_finish',base);return json({ok:true,reason:'skipped'});
     }
     const answer=await askWorker(claimed.text);
     if(!safe(answer)){
        await rpc('pack_ai_finish',base);return json({ok:true,reason:'skipped'});
     }
     const posted=await rpc('pack_ai_finish',{...base,p_reply:answer});
     return json({ok:posted===true});
   }catch(e){
     try{await rpc('pack_ai_finish',{...base,p_error:true})}catch{}
     const reason=/^(worker_[0-9]{3}|worker_key_missing|worker_invalid_reply)$/.test(e?.message)?e.message:'unavailable';
     return json({ok:false,reason},503);
   }
 };
}
if(globalThis.Deno)Deno.serve(buildHandler({env:(name)=>Deno.env.get(name)}));

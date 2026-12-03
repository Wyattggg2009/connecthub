import {createClient} from "npm:@supabase/supabase-js@2.49.4";
const allowed=new Set(["https://thepack-app.github.io","https://wyattggg2009.github.io"]);
const url=Deno.env.get("SUPABASE_URL")!;
const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const ttl=43200;
const cache=new Map<string,{until:number,data:unknown}>();
const pending=new Map<string,Promise<unknown>>();
const retry=new Map<string,number>();
async function issue(id:string){
 const key=Deno.env.get("TURN_KEY_ID")||"",secret=Deno.env.get("TURN_KEY_API_TOKEN")||"";
 if(!/^[a-zA-Z0-9_-]{16,128}$/.test(key)||!secret)return {configured:false};
 const now=Date.now(),old=cache.get(id);
 if(old&&old.until>now+7200000)return old.data;
 if(pending.has(id))return await pending.get(id);
 if((retry.get(id)||0)>now)throw Error("Temporarily unavailable");
 if(retry.size>500){for(const [k,t] of retry)if(t<now)retry.delete(k)}
 if(retry.size>=1000||pending.size>=20)throw Error("Temporarily unavailable");
 retry.set(id,now+15000);
 const task=(async()=>{
  const r=await fetch("https://rtc.live.cloudflare.com/v1/turn/keys/"+encodeURIComponent(key)+"/credentials/generate-ice-servers",{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify({ttl}),signal:AbortSignal.timeout(4500)});
  if(!r.ok)throw Error("Provider unavailable");
  const j=await r.json();if(!Array.isArray(j.iceServers))throw Error("Invalid provider response");
  const servers=j.iceServers.map((s:any)=>({urls:(Array.isArray(s.urls)?s.urls:[s.urls]).filter((u:unknown)=>typeof u==="string"&&/^(stun:stun\.cloudflare\.com|turns?:turn\.cloudflare\.com):/.test(u as string)&&!/:53(?:\?|$)/.test(u as string)),...(typeof s.username==="string"&&typeof s.credential==="string"?{username:s.username,credential:s.credential}:{})})).filter((s:any)=>s.urls.length);
  if(!servers.some((s:any)=>s.username&&s.credential&&s.urls.some((u:string)=>/^turns?:/.test(u))))throw Error("No relay returned");
  const expiresAt=Date.now()+ttl*1000-60000,data={configured:true,iceServers:servers,expiresAt};
  if(cache.size>=500){for(const [k,v] of cache)if(v.until<Date.now())cache.delete(k);if(cache.size>=500)cache.delete(cache.keys().next().value!)}
  cache.set(id,{until:expiresAt,data});return data;
 })();pending.set(id,task);try{return await task}finally{pending.delete(id)}
}
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin")||"";
 const headers={"Access-Control-Allow-Origin":allowed.has(origin)?origin:"null","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin"};
 const out=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!allowed.has(origin))return out(403,{error:"Forbidden"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out(405,{error:"Method not allowed"});
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return out(401,{error:"Sign in first"});
 try{
  const db=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const u=await db.auth.getUser(token);const id=u.data.user?.id;if(u.error||!id)return out(401,{error:"Sign in first"});
  const [gate,account]=await Promise.all([db.rpc("pack_aurora_status"),db.from("ch_accounts").select("active").eq("id",id).maybeSingle()]);
  if(gate.error||gate.data?.allowed!==true||account.error||account.data?.active!==true)return out(403,{error:"Account unavailable"});
  return out(200,await issue(id));
 }catch{return out(503,{error:"Relay temporarily unavailable"})}
});
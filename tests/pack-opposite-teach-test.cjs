const assert=require('node:assert/strict'),fs=require('node:fs'),{PGlite}=require(process.env.PACK_PGLITE||'@electric-sql/pglite');
const owner='00000000-0000-0000-0000-000000000001',partner='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003';
const read=p=>fs.readFileSync(p,'utf8');
(async()=>{
const db=new PGlite();
await db.exec(read('tests/pack-yayu-reverse-chunks-test.sql').split('\\ir')[0].replace(/^\\set[^\n]*\n/,''));
await db.exec(read('supabase/genesis-drafts/yayu-reverse-and-chunks.sql'));await db.exec(read('supabase/migrations/20261214142000_pack_opposite_bot.sql'));
const one=async(sql,args=[])=> (await db.query(sql,args)).rows[0];
const claim=u=>one("select set_config('request.jwt.claim.sub',$1,true)",[u]);
const api=async(act,key=null,reply=null,msg=null,after=null)=>(await one('select public.pack_opposite_teach($1,$2,$3,$4,$5) as v',[act,key,reply,msg,after])).v;
const insert=async(body,from=partner,to=owner)=>{
 await db.exec('update ch_internal.pack_yayu_settings set last_reply_at=null');
 await claim(from);return (await one('insert into public.ch_messages(sender,recipient,body) values($1,$2,$3) returning id',[from,to,body])).id;
};
await claim(owner);await one('select public.pack_opposite_settings(false,$1)',[{'old cue':'old reply'}]);
await db.exec(read('supabase/migrations/20261214144000_pack_opposite_teach.sql'));
let d=await api('list');assert.equal(d.items[0].trigger,'old cue');
let mid=await insert('unknown phrase');await claim(owner);assert.equal(await api('miss',null,null,mid),null);
await one('select public.pack_opposite_settings(true)');
assert.equal((await api('miss',null,null,mid)).trigger,'unknown phrase');
await api('put','unknown phrase','opposite phrase');assert.equal(await api('miss',null,null,mid),null);
assert.equal((await one('select count(*)::int as n from public.ch_messages where reply_to=$1',[mid])).n,0);
mid=await insert('unknown phrase');assert.equal((await one('select body from public.ch_messages where reply_to=$1',[mid])).body,'[Auto-reply] opposite phrase');
await claim(owner);await api('put','quiet time','');mid=await insert('quiet time');await claim(owner);assert.equal(await api('miss',null,null,mid),null);
await api('remove','old cue');mid=await insert('old cue');await claim(owner);assert.equal((await api('miss',null,null,mid)).trigger,'old cue');
mid=await insert('side phrase',other,owner);await claim(owner);assert.equal(await api('miss',null,null,mid),null);
mid=await insert('I need help');await claim(owner);assert.equal(await api('miss',null,null,mid),null);
mid=await insert('yes');await claim(owner);assert.equal(await api('miss',null,null,mid),null);
for(let i=0;i<75;i++)await api('put','new '+String(i).padStart(3,'0'),'answer');
let cursor=null,total=0;do{d=await api('list',null,null,null,cursor);total+=d.items.length;cursor=d.next;}while(cursor);
assert.equal(total,77);
await claim(partner);await db.exec('savepoint forbidden_case');await assert.rejects(api('list'),/Owner access/);await db.exec('rollback to forbidden_case');
await db.close();console.log('Miss handling, no retroactive messages, 75 added rules, paginated access, preservation and scope passed');
})().catch(e=>{console.error(e);process.exit(1)});


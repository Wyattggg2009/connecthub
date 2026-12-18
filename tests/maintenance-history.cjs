const {PGlite} = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migrations = path.join(__dirname,'../supabase/migrations');
const migration = fs.readFileSync(path.join(migrations,fs.readdirSync(migrations).find(s=>s.endsWith('_pack_maintenance_history.sql'))),'utf8');
const id = n => '10000000-0000-4000-8000-00000000000'+n;
(async () => {
 const personal = fs.readFileSync(path.join(migrations,fs.readdirSync(migrations).find(s=>s.endsWith('_pack_personal_maintenance.sql'))),'utf8');
 const db = new PGlite();
 const run = q => db.exec(q);
 const one = async q => (await db.query('select '+q+' as result')).rows[0].result;
 const actor = async n => run("reset role;set test.actor='"+id(n)+"';set role authenticated");
 // Fixture only. The live implementation uses auth.uid() and ch_internal.aurora_verified_session.
 await run(`
 create role authenticated; create role anon;
 create schema auth; create schema ch_internal; create schema pack_aurora_gate;
 create table ch_internal.aurora_session_pass(member uuid,approved_session uuid,approved_at timestamptz,code_digest bytea,code_expires timestamptz);
 grant usage on schema ch_internal,pack_aurora_gate to authenticated;
 create function auth.uid() returns uuid language sql as $$select current_setting('test.actor',true)::uuid$$;
 create table ch_internal.aurora141_state(singleton boolean primary key,locked boolean,owner_id uuid,changed_at timestamptz,alert_cycle uuid,member_lock_cycle uuid);
 create table ch_internal.member_maintenance_grants(member_id uuid primary key);
 create table public.ch_accounts(id uuid primary key,username text,active boolean,role text);
 create table public.ch_profiles(id uuid primary key,display_name text,avatar_path text);
 create table public.pack_audit(id bigint,actor uuid,target uuid,created_at timestamptz,action text);
 insert into ch_internal.aurora141_state values(true,true,'${id(1)}',now(),null,null);
 insert into ch_internal.member_maintenance_grants values('${id(2)}');
 insert into public.ch_accounts values ('${id(1)}','owner',true,'admin'),('${id(2)}','delegate',true,'member'),
 ('${id(3)}','unrelated',true,'member'),('${id(4)}','suspended',false,'admin'),('${id(5)}','other',true,'admin');
 insert into public.ch_profiles values('${id(2)}','Delegate','${id(2)}/photo.jpg');
 create function ch_internal.aurora_verified_session(u uuid) returns uuid language sql as $$
 select case when current_setting('test.revoked',true) is distinct from 'yes' then u end $$;
 create function ch_internal.aurora141_set(v boolean,phrase text) returns jsonb language plpgsql security definer as $$
 begin
 if not exists(select from ch_internal.aurora141_state where owner_id=auth.uid()) or
 phrase is distinct from (case when v then 'LOCK PACK' else 'REOPEN PACK' end) then raise insufficient_privilege; end if;
 update ch_internal.aurora141_state set locked=v;return '{}'::jsonb;
 end $$;
 ${process.env.TRANSFER_TEST ? '' : 'begin;'+migration+'commit;'}
 `);
 if (process.env.TRANSFER_TEST) {
    const transfer=fs.readFileSync(process.env.TRANSFER_TEST,'utf8').replace('-- APPLY_HISTORY',()=>migration).replace('-- APPLY_PERSONAL',()=>personal);
    await run(`alter table ch_internal.aurora141_state add alert_cycle_recipients uuid[] default '{}';
      update ch_internal.aurora141_state set alert_cycle='${id(6)}',member_lock_cycle='${id(6)}';
      insert into public.pack_audit select 7,'${id(2)}',owner_id,changed_at,'maintenance_member_lock' from ch_internal.aurora141_state;`);
    const key=require('node:crypto').createHash('sha256').update(id(6)+':'+id(2)+':7:'+id(1)).digest('hex');
    await assert.rejects(run('begin;'+transfer+'commit;'));
    await run('rollback;');
    assert.equal(await one('(select locked from ch_internal.aurora141_state)'),true);
    await run('begin;'+transfer.replace('EXPECTED_FINGERPRINT',key)+'commit;');
    assert.equal(await one('(select locked from ch_internal.aurora141_state)'),false);
    assert.equal(await one("pack_history.locked('"+id(2)+"')"),true);
    assert.equal(await one("ch_internal.aurora141_allowed('"+id(3)+"')"),true);
    console.log('PASS transaction rejects stale cycle, transfers only the delegate, reopens others');
    await db.close();
    return;
 }
 const history = () => one('public.pack_maintenance_history()');
 const lock = () => one("public.pack_maintenance_lock('LOCK PACK','  Testing <div>  ')");
 const transition = async v => run('reset role; update ch_internal.aurora141_state set locked='+v);
 await run('set role anon');
 await assert.rejects(history);
 await actor(1);
 assert.equal((await history()).events[0].actor,null);
 await transition(false);
 await actor(2);
 await assert.rejects(history);
 await assert.rejects(lock);
 await transition(true);
 await transition(true);
 await assert.rejects(transition(false));
 for (const n of [3,4,5]) {
   await actor(n);
   await assert.rejects(history);
   await assert.rejects(transition(false));
 }
 await actor(1);
 const e = (await history()).events;
 assert.equal(e.length,2);
 assert.equal(e[0].actor,id(2));
 assert.equal(e[0].avatar_path,id(2)+'/photo.jpg');
 assert.equal(e[0].display_name,'Delegate');
 assert.equal(e[1].reopened_by,id(1));
 await transition(false);
 await actor(1);
 await lock();
 await transition(false);
 await actor(1);
 const result = await history();
 assert.equal(result.locked,false);
 assert.equal(result.events[0].reason,'Testing <div>');
 assert.equal(result.events[0].reopened_by,id(1));
 assert.equal(result.events[0].actor,id(1));
 assert.ok(result.events[0].seconds>=0);
 assert.equal((await one('public.pack_maintenance_history('+result.events[0].id+')')).events.length,2);
 await assert.rejects(one("public.pack_maintenance_lock('LOCK PACK',repeat('x',501))"));
 await run("set test.revoked='yes'");
 await assert.rejects(history);
 await assert.rejects(lock);
 await assert.rejects(run('delete from pack_history.events'));
 await run('reset role');
 for (const sql of ['delete from pack_history.events','truncate pack_history.events','update pack_history.events set actor=null']) await assert.rejects(run(sql));
 assert.equal(await one('(select count(*)::int from pack_history.events)'),6);
 await run(`begin;${personal}commit;
 create function pack_aurora_gate.allowed() returns boolean language sql security definer as $$select ch_internal.aurora141_allowed(auth.uid())$$;
 create function pack_aurora_gate.status() returns jsonb language sql security definer as $$select ch_internal.aurora141_status()$$;
 grant execute on all functions in schema pack_aurora_gate to authenticated;
 set test.revoked='no';`);
 const memberLock=()=>one("ch_internal.member_maintenance('lock','LOCK PACK')");
 const release=event=>one("public.pack_maintenance_release("+event+",'UNLOCK ACCOUNT')");
 const status=()=>one("pack_aurora_gate.status()");
 await actor(2);
 await assert.rejects(transition(true));
 await actor(2);
 await assert.rejects(one("ch_internal.member_maintenance('lock','wrong')"));
 assert.equal((await memberLock()).scope,'account');
 assert.equal((await memberLock()).already_locked,true);
 assert.equal((await status()).account_locked,true);
 assert.equal((await status()).allowed,false);
 await assert.rejects(one('public.pack_aurora_pre_request()'));
 await assert.rejects(one("ch_internal.member_maintenance('unlock','UNLOCK ACCOUNT')"));
 await actor(3);
 assert.equal((await status()).locked,false);
 assert.equal((await status()).allowed,true);
 assert.equal((await memberLock()).allowed,false);
 await actor(1);
 const latest=await history();
 assert.equal(latest.account_locks,1);
 assert.equal(latest.locked,false);
 const item=latest.events[0];
 assert.equal(item.account_id,id(2));
 for (const n of [2,3,4,5]) {
   await actor(n);
   await assert.rejects(release(item.id));
   await assert.rejects(history);
 }
 await actor(1);
 await lock();
 await transition(false);
 await actor(2);
 assert.equal((await status()).account_locked,true);
 await actor(1);
 await run("set test.revoked='yes'");
 await assert.rejects(release(item.id));
 await run("set test.revoked='no'");
 assert.equal(await release(item.id),true);
 await assert.rejects(release(item.id));
 assert.equal((await history()).account_locks,0);
 await actor(2);
 assert.equal((await status()).allowed,true);
 assert.equal((await status()).locked,false);
 // Exercise the real personal lock migration, invoker RPCs and fixture-only message RLS.
 const lockMessage = fs.readFileSync(path.join(migrations,fs.readdirSync(migrations).find(s=>s.endsWith('_pack_member_lock_message.sql'))),'utf8');
 await run(`reset role;
 grant usage on schema auth to authenticated;
 insert into public.ch_profiles values ('${id(1)}','Owner',null),('${id(3)}','Unrelated',null);
 create function public.pack_member_maintenance(p_action text,p_confirmation text default null)
 returns jsonb language sql set search_path='' as $$select ch_internal.member_maintenance(p_action,p_confirmation)$$;
 grant execute on function public.pack_member_maintenance(text,text) to authenticated;
 create table public.ch_messages (sender uuid not null default auth.uid(), recipient uuid not null, body text not null);
 alter table public.ch_messages enable row level security;
 grant insert on public.ch_messages to authenticated;
 create policy own_message on public.ch_messages for insert to authenticated
 with check (sender=auth.uid() and recipient='${id(1)}' and pack_aurora_gate.allowed());
 ${lockMessage}`);
 const preference=()=>one("public.pack_lock_message_preference('get')");
 const enable=(to)=>one("public.pack_lock_message_preference('enable','"+id(to)+"','Talk later!')");
 const disable=()=>one("public.pack_lock_message_preference('disable')");
 const sendLock=to=>one("public.pack_member_lock_message('LOCK PACK',"+(to?"'"+id(to)+"','Talk later!'":"null,null")+")");
 const countMessages=async()=>{await run('reset role');return one('(select count(*)::int from public.ch_messages)')};
 await actor(3);
 await assert.rejects(enable(1));
 await assert.rejects(sendLock(null));
 assert.equal(await countMessages(),0);
 await actor(2);
 assert.equal((await preference()).recipient,null);
 await enable(3);
 await assert.rejects(sendLock(3)); // Existing message RLS disallows recipient.
 assert.equal((await status()).account_locked,false);
 assert.equal(await countMessages(),0);
 await actor(2);
 assert.equal((await enable(1)).recipient,id(1));
 await actor(3);
 assert.equal(await one('(select count(*)::int from public.pack_lock_message_preferences)'),0);
 await assert.rejects(run("insert into public.pack_lock_message_preferences values ('"+id(2)+"','"+id(3)+"','forged')"));
 await actor(2);
 assert.equal((await preference()).message,'Talk later!');
 await assert.rejects(sendLock(null)); // Stale UI cannot silently bypass the saved option.
 assert.equal((await sendLock(1)).message_sent,true);
 assert.equal((await status()).account_locked,true);
 await assert.rejects(sendLock(1));
 assert.equal(await countMessages(),1);
 assert.equal(await one('(select sender::text from public.ch_messages)'),id(2));
 assert.equal(await one('(select body from public.ch_messages)'),'[Automatic lock message] Talk later!');
 await actor(1);
 const lockedAgain=(await history()).events[0];
 assert.equal(await release(lockedAgain.id),true);
 await actor(2);
 assert.equal((await preference()).recipient,id(1));
 assert.equal((await sendLock(1)).message_sent,true); // No reconfiguration after reopening.
 assert.equal(await countMessages(),2);
 await actor(1);
 const lockedThird=(await history()).events[0];
 assert.equal(await release(lockedThird.id),true);
 await actor(2);
 assert.equal((await disable()).recipient,null);
 assert.equal((await sendLock(null)).message_sent,false);
 assert.equal(await countMessages(),2);
 await db.close();
 console.log('PASS maintenance history, delegation, denial, reopening, session revocation, pagination and immutability');
})().catch(e=>{console.error(e.message,e.position,e.where,e.query?.slice(e.position-50,Number(e.position)+70));process.exitCode=1});

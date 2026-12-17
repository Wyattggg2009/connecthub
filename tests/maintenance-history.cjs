const {PGlite} = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migrations = path.join(__dirname,'../supabase/migrations');
const migration = fs.readFileSync(path.join(migrations,fs.readdirSync(migrations).find(s=>s.endsWith('_pack_maintenance_history.sql'))),'utf8');
const id = n => '10000000-0000-4000-8000-00000000000'+n;
(async () => {
 const db = new PGlite();
 const run = q => db.exec(q);
 const one = async q => (await db.query('select '+q+' as result')).rows[0].result;
 const actor = async n => run("reset role;set test.actor='"+id(n)+"';set role authenticated");
 // Fixture only. The live implementation uses auth.uid() and ch_internal.aurora_verified_session.
 await run(`
 create role authenticated; create role anon;
 create schema auth; create schema ch_internal;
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
 begin;${migration}commit;
 `);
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
 await db.close();
 console.log('PASS maintenance history, delegation, denial, reopening, session revocation, pagination and immutability');
})().catch(e=>{console.error(e.message,e.position,e.where,e.query?.slice(e.position-50,Number(e.position)+70));process.exitCode=1});

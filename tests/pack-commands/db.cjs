const { PGlite } = require('@electric-sql/pglite');
const fs = require('node:fs');
const uuid = (i) => '00000000-0000-4000-8000-' + String(i).padStart(12, '0');
async function fixture() {
  const db = new PGlite();
  const [a, b, c, d, g, h] = [1, 2, 3, 4, 5, 6].map(uuid);
  await db.exec(`
 create role anon;create role authenticated;
 create schema auth;create schema ch_internal;
 grant usage on schema ch_internal to authenticated;
 create function auth.uid() returns uuid language sql as $$select current_setting('mock.uid')::uuid$$;
 create table ch_accounts(id uuid primary key,active boolean default true,role text default 'member');
 insert into ch_accounts(id) values('${a}'),('${b}'),('${c}'),('${d}');
 update ch_accounts set role='admin' where id in ('${a}','${c}');
 create table ch_internal.pack_default_contact1403(owner_id uuid);
 insert into ch_internal.pack_default_contact1403 values('${a}');
 create table ch_groups(id uuid primary key,owner_id uuid,announcement_only boolean default false);
 insert into ch_groups(id,owner_id) values('${g}','${a}'),('${h}','${a}');
 create table ch_group_members(group_id uuid,user_id uuid,primary key(group_id,user_id));
 insert into ch_group_members values ('${g}','${a}'),('${g}','${b}'),('${g}','${c}'),('${h}','${a}'),('${h}','${b}');
 create table ch_internal.debate_club(group_id uuid);insert into ch_internal.debate_club values('${h}');
 create table ch_internal.friends50(a uuid,b uuid,state text);insert into ch_internal.friends50 values('${a}','${b}','accepted'),('${a}','${c}','accepted');
 create table ch_hidden_pairs(user_a uuid,user_b uuid);
 create table mock_archive(owner_id uuid primary key, cutoff timestamptz);
 create function ch_internal.dm_archive_cutoff() returns timestamptz language sql as $$select cutoff from public.mock_archive where owner_id=auth.uid()$$;
 create table mock_block_writes(actor uuid primary key);
 create function ch_internal.velocity_consume(actor_id uuid,feature text) returns void language plpgsql as $$
 begin
   if actor_id is distinct from auth.uid() or feature<>'messages' or exists(select from public.mock_block_writes where actor=actor_id) then raise exception 'Rate limit';end if;
 end $$;
 create function ch_internal.launch_message_rate_guard() returns trigger language plpgsql as $$
 begin
   if new.sender is distinct from auth.uid() then raise exception 'Invalid sender';end if;
   return new;
 end $$;
 create function ch_internal.cp_account_ready() returns boolean language sql as $$select active from public.ch_accounts where id=auth.uid()$$;
 create function ch_internal.pair_allowed(uuid,uuid) returns boolean language sql as $$
 select exists(select from ch_internal.friends50 where a=least($1,$2) and b=greatest($1,$2) and state='accepted')
   and not exists(select from public.ch_hidden_pairs where user_a=least($1,$2) and user_b=greatest($1,$2))$$;
 create function ch_internal.can_see(uuid) returns boolean language sql as $$
 select ch_internal.pair_allowed(auth.uid(),$1) and exists(select from public.ch_accounts where id=$1 and active)$$;
 create function ch_internal.member(uuid) returns boolean language sql as $$select exists(select from public.ch_group_members where group_id=$1 and user_id=auth.uid())$$;
 create function ch_internal.belmont_debate_unblocked(uuid,uuid) returns boolean language sql as $$select not exists(select from public.ch_hidden_pairs where user_a=least($1,$2) and user_b=greatest($1,$2))$$;
 `);
  await db.exec(fs.readFileSync('supabase/migrations/20261215152801_pack_commands.sql', 'utf8'));
  const beta = fs
    .readdirSync('supabase/migrations')
    .find((name) => name.endsWith('_pack_commands_owner_beta.sql'));
  await db.transaction((tx) => tx.exec(fs.readFileSync('supabase/migrations/' + beta, 'utf8')));
  const call = async (uid, dest, group, op = 'list', data = {}, claim = uid) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('mock.uid',$1,true)", [uid]);
      await tx.exec('set local role authenticated');
      return (
        await tx.query('select public.pack_commands($1,$2,$3,$4,$5) as data', [
          claim,
          dest,
          group,
          op,
          JSON.stringify(data),
        ])
      ).rows[0].data;
    });
  return { db, a, b, c, d, g, h, call };
}
module.exports = { fixture };

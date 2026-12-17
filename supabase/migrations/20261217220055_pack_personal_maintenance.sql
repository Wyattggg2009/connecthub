-- A member can lock only the account bound to the current verified session.
-- This leaves approval, suspension, global status and other accounts unchanged.
set local lock_timeout='3s';
alter table pack_history.events add column if not exists account_id uuid;
create index if not exists maintenance_by_account on pack_history.events(account_id,id desc)
  where account_id is not null and started is null;
create function pack_history.locked(u uuid) returns boolean language sql stable security definer
set search_path='' as $$
  select exists(select from pack_history.events e where e.account_id=u and e.started is null
    and not exists(select from pack_history.events r where r.started=e.id))
$$;
revoke all on function pack_history.locked(uuid) from public,anon,authenticated;

create or replace function ch_internal.aurora141_allowed(p_actor uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select not pack_history.locked(p_actor) and coalesce((select not s.locked
    or (p_actor=s.owner_id and exists(select from public.ch_accounts a
      where a.id=p_actor and a.active and a.role='admin'))
    or (p_actor=(select auth.uid()) and exists(
      select from ch_internal.aurora_session_pass p join public.ch_accounts a on a.id=p.member
      where p.member=p_actor and a.active and a.role='member'
        and p.approved_session=ch_internal.aurora_verified_session(p_actor)
    )) from ch_internal.aurora141_state s where singleton),false)
$$;
create or replace function ch_internal.aurora141_status() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('locked',s.locked or l.personal,'account_locked',l.personal,
   'allowed',ch_internal.aurora141_allowed(auth.uid()),'release','1.51','changed_at',s.changed_at)
 from ch_internal.aurora141_state s cross join
   (select pack_history.locked(auth.uid()) personal) l where s.singleton
$$;

create or replace function public.pack_aurora_pre_request() returns void
language plpgsql set search_path='' as $$
declare path text:=coalesce(current_setting('request.path',true),'');
begin
  if current_user not in ('anon','authenticated') or path='/rpc/pack_aurora_status' then return; end if;
  if current_user='authenticated' and (pack_aurora_gate.status()->>'account_locked')::boolean then
    raise sqlstate 'PT403' using message='Your account is locked. Contact the owner to unlock it.';
  end if;
  if current_user='authenticated' and path in ('/rpc/pack_maintenance_pass','/rpc/pack_archive_my_dms_once')
    and (select auth.uid()) is not null then return; end if;
  if not coalesce(pack_aurora_gate.allowed(),false) then
    raise sqlstate 'PT503' using message='The Pack is updating. Administrator access only.';
  end if;
end $$;

create or replace function ch_internal.member_maintenance(p_action text,p_confirmation text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); owner_account uuid; already boolean;
begin
  if u is null or ch_internal.aurora_verified_session(u) is null or not exists(
    select from ch_internal.member_maintenance_grants g join public.ch_accounts a on a.id=g.member_id
    where g.member_id=u and a.active and a.role='member')
  then return jsonb_build_object('allowed',false); end if;
  if p_action is null or p_action not in ('status','lock') then raise exception 'Unsupported action'; end if;
  if p_action='lock' then
    if p_confirmation is distinct from 'LOCK PACK' then raise exception 'Confirmation required'; end if;
    select owner_id into strict owner_account from ch_internal.aurora141_state where singleton for update;
    perform 1 from ch_internal.member_maintenance_grants g join public.ch_accounts a on g.member_id=a.id
      where g.member_id=u and a.active and a.role='member' for update of g,a;
    if not found or u=owner_account or ch_internal.aurora_verified_session(u) is null then
      raise insufficient_privilege;
    end if;
  end if;
  already:=pack_history.locked(u);
  if p_action='lock' and not already then
    update ch_internal.aurora_session_pass set approved_session=null,approved_at=null,code_digest=null,code_expires=null where member=u;
    insert into pack_history.events(at_time,actor,username,display_name,avatar_path,account_id)
      select clock_timestamp(),a.id,a.username,coalesce(p.display_name,a.username),p.avatar_path,u
      from public.ch_accounts a left join public.ch_profiles p on p.id=a.id where a.id=u;
  end if;
  return jsonb_build_object('allowed',true,'scope','account','locked',already or p_action='lock',
    'already_locked',already,'owner_ping_queued',false);
end $$;

create function pack_history.release_account(p_event bigint,p_confirmation text) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); target uuid;
begin
  if p_confirmation is distinct from 'UNLOCK ACCOUNT' or u is null or
    ch_internal.aurora_verified_session(u) is null then raise insufficient_privilege; end if;
  perform 1 from ch_internal.aurora141_state s join public.ch_accounts a on a.id=s.owner_id
    where s.singleton and a.id=u and a.active and a.role='admin' for update of s,a;
  if not found then raise insufficient_privilege; end if;
  select e.account_id into target from pack_history.events e
    where e.id=p_event and e.account_id is not null and e.started is null
    and not exists(select from pack_history.events r where r.started=e.id);
  if not found or target=u then raise exception 'No matching open account lock'; end if;
  insert into pack_history.events(started,at_time,actor,username,display_name,avatar_path,account_id)
    select p_event,clock_timestamp(),a.id,a.username,coalesce(p.display_name,a.username),p.avatar_path,target
    from public.ch_accounts a left join public.ch_profiles p on p.id=a.id where a.id=u;
  return true;
end $$;
create function public.pack_maintenance_release(p_event bigint,p_confirmation text) returns boolean
language sql security invoker set search_path='' as $$
  select pack_history.release_account(p_event,p_confirmation)
$$;
revoke all on function pack_history.release_account(bigint,text),public.pack_maintenance_release(bigint,text) from public,anon,authenticated;
grant execute on function pack_history.release_account(bigint,text),public.pack_maintenance_release(bigint,text) to authenticated;

-- Protect the remaining client-readable relations on direct subscriptions as well.
do $guard$
declare t text;
begin
  foreach t in array array['pack_cit105_tracker','pack_cit105_grade_snapshot','pack_console_anniversary_letters'] loop
    if to_regclass('public.'||t) is not null then
      execute format('create policy personal_lock_guard on public.%I as restrictive for all to authenticated
        using ((select pack_aurora_gate.allowed())) with check ((select pack_aurora_gate.allowed()))',t);
    end if;
  end loop;
end $guard$;

create or replace function pack_history.capture() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  previous bigint;
  note text;
begin
  if u is null or ch_internal.aurora_verified_session(u) is null or not exists (
    select 1 from public.ch_accounts a where a.id=u and a.active and
      u=old.owner_id and a.role='admin'
  ) then raise exception 'Verified maintenance permission required' using errcode='42501'; end if;
  if new.locked then
    delete from pack_history.pending_reason where tx=txid_current() returning reason into note;
  else
    select e.id into strict previous from pack_history.events e where e.started is null and e.account_id is null
      and not exists (select from pack_history.events r where r.started=e.id);
  end if;
  insert into pack_history.events(started,at_time,actor,username,display_name,avatar_path,reason)
    select previous,clock_timestamp(),a.id,a.username,coalesce(p.display_name,a.username),p.avatar_path,note
      from public.ch_accounts a left join public.ch_profiles p on p.id=a.id where a.id=u;
  if not found then raise exception 'Account unavailable'; end if;
  return new;
end $$;

create or replace function pack_history.list_events(p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); current_lock boolean;
begin
  select s.locked into current_lock from ch_internal.aurora141_state s
    join public.ch_accounts a on s.owner_id=a.id
    where s.singleton and a.id=u and a.active and a.role='admin';
  if not found or ch_internal.aurora_verified_session(u) is null then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  return jsonb_build_object('locked',current_lock,'account_locks',(select count(*) from pack_history.events x
    where x.account_id is not null and x.started is null and not exists(select from pack_history.events y where y.started=x.id)),
    'events',coalesce((
    select jsonb_agg(to_jsonb(item) order by item.id desc) from (
      select e.id,e.account_id,e.actor,e.username,e.display_name,e.avatar_path,e.reason,e.baseline,
        e.at_time as locked_at,r.at_time as reopened_at,r.actor as reopened_by,
        r.username as admin_username,r.display_name as admin_name,
        greatest(0,extract(epoch from (coalesce(r.at_time,statement_timestamp())-e.at_time))::bigint) as seconds
      from pack_history.events e left join pack_history.events r on r.started=e.id
      where e.started is null and (p_before is null or e.id<p_before)
      order by e.id desc limit 25
    ) item),'[]'::jsonb));
end $$;


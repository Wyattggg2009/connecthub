-- Apply atomically. No maintenance transitions or notifications during installation.
set local lock_timeout = '3s';
create schema pack_history;
revoke all on schema pack_history from public, anon, authenticated;
create table pack_history.events (
  id bigint generated always as identity primary key,
  started bigint unique references pack_history.events(id),
  at_time timestamptz not null,
  actor uuid,
  username text,
  display_name text,
  avatar_path text,
  reason text check (char_length(reason) <= 500),
  baseline boolean not null default false,
  check (actor is not null or baseline),
  check (started is null or (not baseline and reason is null))
);
create table pack_history.pending_reason (
  tx bigint primary key, reason text not null check (char_length(reason) <= 500)
);
alter table pack_history.events enable row level security;
alter table pack_history.pending_reason enable row level security;
revoke all on all tables in schema pack_history from public, anon, authenticated;
revoke all on all sequences in schema pack_history from public, anon, authenticated;
create index maintenance_start_desc on pack_history.events(id desc) where started is null;

create function pack_history.immutable() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Maintenance events are permanent' using errcode='42501';
end $$;
create trigger maintenance_immutable before update or delete or truncate on pack_history.events
  for each statement execute function pack_history.immutable();

create function pack_history.capture() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  previous bigint;
  note text;
begin
  if u is null or ch_internal.aurora_verified_session(u) is null or not exists (
    select 1 from public.ch_accounts a where a.id=u and a.active and
      ((u=old.owner_id and a.role='admin') or
       (new.locked and a.role='member' and exists (
         select 1 from ch_internal.member_maintenance_grants g where g.member_id=u)))
  ) then raise exception 'Verified maintenance permission required' using errcode='42501'; end if;
  if new.locked then
    delete from pack_history.pending_reason where tx=txid_current() returning reason into note;
  else
    select e.id into strict previous from pack_history.events e where e.started is null
      and not exists (select from pack_history.events r where r.started=e.id);
  end if;
  insert into pack_history.events(started,at_time,actor,username,display_name,avatar_path,reason)
    select previous,clock_timestamp(),a.id,a.username,coalesce(p.display_name,a.username),p.avatar_path,note
      from public.ch_accounts a left join public.ch_profiles p on p.id=a.id where a.id=u;
  if not found then raise exception 'Account unavailable'; end if;
  return new;
end $$;

-- Preserve the original owner-only RPC, confirmation phrase and delegated member path.
-- Only a reason is supplied by the client. The row trigger verifies the actual actor.
create function pack_history.start_lock(p_confirmation text,p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if char_length(p_reason)>500 then raise exception 'Reason too long'; end if;
  if nullif(trim(p_reason),'') is not null then
    insert into pack_history.pending_reason values(txid_current(),trim(p_reason));
  end if;
  result := ch_internal.aurora141_set(true,p_confirmation);
  delete from pack_history.pending_reason where tx=txid_current();
  return result;
end $$;

create function pack_history.list_events(p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); current_lock boolean;
begin
  select s.locked into current_lock from ch_internal.aurora141_state s
    join public.ch_accounts a on s.owner_id=a.id
    where s.singleton and a.id=u and a.active and a.role='admin';
  if not found or ch_internal.aurora_verified_session(u) is null then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  return jsonb_build_object('locked',current_lock,'events',coalesce((
    select jsonb_agg(to_jsonb(item) order by item.id desc) from (
      select e.id,e.actor,e.username,e.display_name,e.avatar_path,e.reason,e.baseline,
        e.at_time as locked_at,r.at_time as reopened_at,r.actor as reopened_by,
        r.username as admin_username,r.display_name as admin_name,
        greatest(0,extract(epoch from (coalesce(r.at_time,statement_timestamp())-e.at_time))::bigint) as seconds
      from pack_history.events e left join pack_history.events r on r.started=e.id
      where e.started is null and (p_before is null or e.id<p_before)
      order by e.id desc limit 25
    ) item),'[]'::jsonb));
end $$;

create function public.pack_maintenance_history(p_before bigint default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select pack_history.list_events(p_before)
$$;
create function public.pack_maintenance_lock(p_confirmation text,p_reason text)
returns jsonb language sql security invoker set search_path = '' as $$
  select pack_history.start_lock(p_confirmation,p_reason)
$$;
revoke all on all functions in schema pack_history from public, anon, authenticated;
revoke all on function public.pack_maintenance_history(bigint),public.pack_maintenance_lock(text,text) from public, anon, authenticated;
grant usage on schema pack_history to authenticated;
grant execute on function pack_history.list_events(bigint),pack_history.start_lock(text,text),
  public.pack_maintenance_history(bigint),public.pack_maintenance_lock(text,text) to authenticated;

-- Existing delegated lock entries are trustworthy only when the timestamp, recipient
-- and current member alert cycle agree. Otherwise explicitly mark the actor unknown.
lock table ch_internal.aurora141_state in share row exclusive mode;
insert into pack_history.events(at_time,actor,username,display_name,avatar_path,baseline)
  select s.changed_at,l.actor,a.username,coalesce(p.display_name,a.username),p.avatar_path,true
  from ch_internal.aurora141_state s
  left join lateral (
    select x.actor from public.pack_audit x where x.action='maintenance_member_lock'
      and x.target=s.owner_id and x.created_at=s.changed_at and s.alert_cycle=s.member_lock_cycle
      and exists (select from ch_internal.member_maintenance_grants g where g.member_id=x.actor)
    order by x.id desc limit 1
  ) l on true
  left join public.ch_accounts a on a.id=l.actor left join public.ch_profiles p on p.id=l.actor
  where s.singleton and s.locked;
create trigger maintenance_history_capture after update of locked on ch_internal.aurora141_state
  for each row when (old.locked is distinct from new.locked) execute function pack_history.capture();

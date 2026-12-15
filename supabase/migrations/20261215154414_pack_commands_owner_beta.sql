-- Pack Commands beta. The app's single default contact owns the invitation list.
set local lock_timeout = '4s';

create table ch_internal.pack_command_testers (
  user_id uuid primary key references public.ch_accounts(id) on delete cascade,
  granted_by uuid not null references public.ch_accounts(id) on delete cascade,
  granted_at timestamptz not null default now(),
  check (user_id <> granted_by)
);
alter table ch_internal.pack_command_testers enable row level security;
revoke all on table ch_internal.pack_command_testers from public, anon, authenticated;

-- Preserve the original audience, validation, rate limits and game logic behind
-- a single entry point. Neither the client nor a direct RPC can bypass the gate.
alter function ch_internal.pack_commands(uuid,uuid,boolean,text,jsonb) rename to pack_commands_core;
revoke all on function ch_internal.pack_commands_core(uuid,uuid,boolean,text,jsonb)
  from public, anon, authenticated;

create function ch_internal.pack_commands(p_owner uuid,p_dest uuid,p_group boolean,p_op text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  host uuid;
  beta text := 'viewer';
begin
  if u is null or p_owner is distinct from u or p_dest is null or p_group is null
     or ch_internal.cp_account_ready() is not true then
    raise exception 'Unavailable' using errcode='42501';
  end if;
  select o.owner_id into host from ch_internal.pack_default_contact1403 o
    join public.ch_accounts a on a.id=o.owner_id where a.active and a.role='admin';
  if u=host then
    beta := 'owner';
  elsif exists (select 1 from ch_internal.pack_command_testers t
                where t.user_id=u and t.granted_by=host)
        and ch_internal.pair_allowed(host,u) is true then
    beta := 'tester';
  end if;

  if p_op in ('allow','revoke','access') then
    if p_data is distinct from '{}'::jsonb then
      raise exception 'Unexpected arguments' using errcode='22023';
    end if;
    if p_op='access' then
      return jsonb_build_object('beta',beta);
    end if;
    if beta <> 'owner' or p_group or p_dest=u then
      raise exception 'Owner direct chat required' using errcode='42501';
    end if;
    if p_op='allow' then
      if ch_internal.can_see(p_dest) is not true then
        raise exception 'Contact unavailable' using errcode='42501';
      end if;
      insert into ch_internal.pack_command_testers(user_id,granted_by) values(p_dest,u)
        on conflict (user_id) do update set granted_by=excluded.granted_by, granted_at=now();
    else
      delete from ch_internal.pack_command_testers where user_id=p_dest;
    end if;
    return jsonb_build_object('beta',beta,'allowed',p_op='allow');
  end if;

  if p_op='post' and beta='viewer' then
    raise exception 'Pack Commands is in beta testing' using errcode='42501';
  end if;
  -- Everyone eligible to see a card can still play it, vote or answer an
  -- invitation. Return current access even on an unchanged feed.
  return ch_internal.pack_commands_core(p_owner,p_dest,p_group,p_op,p_data)
         || jsonb_build_object('beta',beta);
end $$;

create or replace function public.pack_commands(p_owner uuid,p_dest uuid,p_group boolean,p_op text,p_data jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select ch_internal.pack_commands(p_owner,p_dest,p_group,p_op,p_data)
$$;
revoke all on function ch_internal.pack_commands(uuid,uuid,boolean,text,jsonb),
  public.pack_commands(uuid,uuid,boolean,text,jsonb) from public,anon,authenticated;
grant execute on function ch_internal.pack_commands(uuid,uuid,boolean,text,jsonb),
  public.pack_commands(uuid,uuid,boolean,text,jsonb) to authenticated;

-- Development migration: opt-in lock messages, scoped to the signed-in account.
-- No preferences are seeded. Other users (including administrators using normal
-- member credentials) cannot read or modify a member's preference.
create table public.pack_lock_message_preferences (
  owner_id uuid primary key references public.ch_profiles(id) on delete cascade default auth.uid(),
  recipient_id uuid not null references public.ch_profiles(id) on delete cascade,
  message_body text not null check (char_length(btrim(message_body)) between 1 and 500),
  check (owner_id <> recipient_id)
);
alter table public.pack_lock_message_preferences enable row level security;
revoke all on public.pack_lock_message_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.pack_lock_message_preferences to authenticated;
create policy own_lock_message_preference on public.pack_lock_message_preferences
  for all to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create function public.pack_lock_message_preference(p_action text, p_recipient uuid default null, p_message text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare actor uuid := auth.uid(); result jsonb;
begin
  if actor is null then raise insufficient_privilege; end if;
  result := public.pack_member_maintenance('status', null);
  if result->>'scope' is distinct from 'account' or result->>'allowed' is distinct from 'true'
     or result->>'locked' is distinct from 'false' then raise insufficient_privilege; end if;
  if p_action = 'enable' then
    insert into public.pack_lock_message_preferences(owner_id, recipient_id, message_body)
      values (actor, p_recipient, btrim(p_message))
      on conflict(owner_id) do update set recipient_id=excluded.recipient_id,message_body=excluded.message_body;
  elsif p_action = 'disable' then
    delete from public.pack_lock_message_preferences where owner_id=actor;
  elsif p_action is distinct from 'get' then
    raise exception 'Unsupported action' using errcode='22023';
  end if;
  select jsonb_build_object('recipient',recipient_id,'message',message_body)
    into result from public.pack_lock_message_preferences where owner_id=actor;
  return coalesce(result,'{"recipient":null,"message":null}'::jsonb);
end $$;

-- SECURITY INVOKER preserves normal direct-message grants, RLS and triggers.
-- Read the saved preference server-side and reject a stale UI confirmation.
-- The send and lock share a transaction, avoiding duplicate or premature notices.
create function public.pack_member_lock_message(p_confirmation text, p_expected_recipient uuid, p_expected_message text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare actor uuid := auth.uid(); result jsonb; target uuid; message_text text;
begin
  if actor is null or p_confirmation is distinct from 'LOCK PACK' then raise insufficient_privilege; end if;
  result := public.pack_member_maintenance('status', null);
  if result->>'scope' is distinct from 'account' or result->>'allowed' is distinct from 'true'
     or result->>'locked' is distinct from 'false' then raise insufficient_privilege; end if;
  select recipient_id, message_body into target, message_text
    from public.pack_lock_message_preferences where owner_id=actor for update;
  if target is distinct from p_expected_recipient or message_text is distinct from p_expected_message then
    raise exception 'Lock message settings changed; reload and try again' using errcode='22023';
  end if;
  if target is not null then
    insert into public.ch_messages(recipient, body)
      values (target, '[Automatic lock message] ' || message_text);
  end if;
  result := public.pack_member_maintenance('lock', p_confirmation);
  if result->>'scope' is distinct from 'account' or result->>'locked' is distinct from 'true'
     or result->>'already_locked' is distinct from 'false' then
    raise exception 'Account lock was not newly confirmed';
  end if;
  return result || jsonb_build_object('message_sent',target is not null);
end $$;
revoke all on function public.pack_lock_message_preference(text,uuid,text), public.pack_member_lock_message(text,uuid,text)
  from public, anon, authenticated;
grant execute on function public.pack_lock_message_preference(text,uuid,text), public.pack_member_lock_message(text,uuid,text) to authenticated;

-- Optional, explicit message on personal account lock. No stored recipients or tracking.
-- SECURITY INVOKER preserves the normal direct-message grants, RLS and triggers.
-- The insert and lock are one transaction: a rejected or duplicate lock rolls back the message.
create function public.pack_member_lock_message(p_recipient uuid, p_message text, p_confirmation text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare actor uuid := auth.uid(); result jsonb; message_body text := btrim(p_message);
begin
  if actor is null or p_confirmation is distinct from 'LOCK PACK' then
    raise insufficient_privilege;
  end if;
  if p_recipient is null or p_recipient = actor or message_body is null
     or char_length(message_body) not between 1 and 500 then
    raise exception 'Choose a contact and a message of 1 to 500 characters' using errcode = '22023';
  end if;
  result := public.pack_member_maintenance('status', null);
  if result->>'scope' is distinct from 'account' or result->>'allowed' is distinct from 'true'
     or result->>'locked' is distinct from 'false' then raise insufficient_privilege; end if;
  insert into public.ch_messages(recipient, body)
    values (p_recipient, '[Automatic lock message] ' || message_body);
  result := public.pack_member_maintenance('lock', p_confirmation);
  if result->>'scope' is distinct from 'account' or result->>'locked' is distinct from 'true'
     or result->>'already_locked' is distinct from 'false' then
    raise exception 'Account lock was not newly confirmed';
  end if;
  return result || jsonb_build_object('message_sent',true);
end $$;
revoke all on function public.pack_member_lock_message(uuid,text,text) from public, anon, authenticated;
grant execute on function public.pack_member_lock_message(uuid,text,text) to authenticated;

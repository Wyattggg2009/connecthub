-- Scoped, indexed bot rules. Existing JSON rules are copied without enabling anyone.
create table if not exists ch_internal.pack_opposite_rules_v2 (
 owner_id uuid not null references public.ch_accounts(id) on delete cascade,
 term text collate "C" not null check (length(term) between 1 and 80),
 response text not null check (length(response)<=160),
 primary key (owner_id,term)
);
revoke all on ch_internal.pack_opposite_rules_v2 from public,anon,authenticated;
insert into ch_internal.pack_opposite_rules_v2(owner_id,term,response)
select s.owner_id,p.key,p.value from ch_internal.pack_yayu_settings s
 join public.ch_accounts a on a.id=s.owner_id
 cross join lateral jsonb_each_text(s.opposite_rules) p
 where length(p.key) between 1 and 80 and length(p.value)<=160
on conflict (owner_id,term) do nothing;

create or replace function ch_internal.pack_opposite_teach_rpc(p_action text default 'list',p_key text default null,p_reply text default null,p_message uuid default null,p_after text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); k text; val text; rows jsonb; m record; setting record; old_rule text;
begin
 -- Existing owner guard; no client can pick the account or the contact.
 perform ch_internal.pack_opposite_settings_rpc(null,null);
 if not ch_internal.bond_allowed() then raise exception 'Bond access required' using errcode='42501'; end if;

 if p_action='list' then
   select coalesce(jsonb_agg(jsonb_build_object('trigger',term,'reply',response) order by term),'[]'::jsonb) into rows
   from (select term,response from ch_internal.pack_opposite_rules_v2
    where owner_id=u and (p_after is null or term>p_after collate "C") order by term limit 26) page;
   return jsonb_build_object('items', rows - 25, 'next', case when jsonb_array_length(rows)>25 then rows->24->>'trigger' end);
 end if;

 if p_action='miss' then
   select opposite_enabled,opposite_rules into setting from ch_internal.pack_yayu_settings where owner_id=u and opposite_enabled;
   if not found or (select count(*) from public.pack_bond_members)<>2
      or not exists(select 1 from public.pack_bond_members where user_id=u) then return null; end if;
   select sender,body into m from public.ch_messages
    where id=p_message and recipient=u and sender<>u and not removed and attachment_path is null
      and ttl_seconds is null and expires_at is null and created_at>=now()-interval '90 seconds';
   if not found or not exists(select 1 from public.pack_bond_members where user_id=m.sender)
    or not exists(select 1 from public.ch_accounts where id=m.sender and active)
    or not ch_internal.pair_allowed(m.sender,u)
    or not ch_internal.aurora141_allowed(m.sender) or not ch_internal.aurora141_allowed(u)
    or exists(select 1 from public.pack_features where user_id in(m.sender,u) and not enabled) then return null; end if;
   if length(m.body)>80 or m.body !~* E'^[[:blank:]]*[a-z][a-z ''_-]*[.!?]*[[:blank:]]*$' then return null; end if;
   k:=ch_internal.pack_opposite_key(m.body);
   if k !~ '^[a-z]+([ ''_-][a-z]+){0,3}$'
      or k ~ '(^|[[:space:]])(stop|help|emergency|scared|panic|hurt|unsafe|suicide|die|death|serious|password|secret|address|school|love|hate|crying)([[:space:]]|$)'
      or k in ('u','hu','uhu','yu','ayu','ahu','nuhu','yayu','yahu')
      or m.body ~* '^[[:space:]]*(n[[:blank:]_-]{0,3}u[[:blank:]_-]{0,3}h[[:blank:]_-]{0,3}u|y[[:blank:]_-]{0,3}a[[:blank:]_-]{0,3}[yh][[:blank:]_-]{0,3}u)[.!?]*[[:space:]]*$'
      or exists(select 1 from ch_internal.pack_opposite_rules_v2 where owner_id=u and term=k)
      or setting.opposite_rules ? k
      or ch_internal.pack_opposite_pick(k,'{}'::jsonb) is not null
      or exists(select 1 from public.pack_yayu_receipts where source_id=p_message and owner_id=u)
   then return null; end if;
   return jsonb_build_object('trigger',k);
 end if;

 if p_action not in ('put','remove') then raise exception 'Invalid bot action'; end if;
 k:=ch_internal.pack_opposite_key(p_key);
 if k is null or length(k) not between 1 and 80 or k in ('stop','stop bot','pause bot','stop the bot','nuhu','yayu','yahu')
   or p_key ~ E'[\\r\\n]' then raise exception 'Pick a short, non-reserved phrase'; end if;
 if p_action='put' then
   val:=btrim(coalesce(p_reply,''));
   if length(val)>160 or val ~ E'[\\r\\n]' then raise exception 'Use a one-line reply up to 160 characters'; end if;
   insert into ch_internal.pack_opposite_rules_v2(owner_id,term,response) values (u,k,val)
   on conflict (owner_id,term) do update set response=excluded.response;
 else
   delete from ch_internal.pack_opposite_rules_v2 where owner_id=u and term=k;
   -- Prevent a deleted pre-migration rule from coming back through the old fallback.
   update ch_internal.pack_yayu_settings set opposite_rules=opposite_rules-k where owner_id=u and opposite_rules ? k;
 end if;
 return jsonb_build_object('trigger',k,'removed',p_action='remove');
end $$;
create or replace function public.pack_opposite_teach(p_action text default 'list',p_key text default null,p_reply text default null,p_message uuid default null,p_after text default null)
returns jsonb language sql set search_path='' as $$
 select ch_internal.pack_opposite_teach_rpc(p_action,p_key,p_reply,p_message,p_after)
$$;
revoke all on function ch_internal.pack_opposite_teach_rpc(text,text,text,uuid,text) from public,anon;
revoke all on function public.pack_opposite_teach(text,text,text,uuid,text) from public,anon;
grant execute on function ch_internal.pack_opposite_teach_rpc(text,text,text,uuid,text) to authenticated;
grant execute on function public.pack_opposite_teach(text,text,text,uuid,text) to authenticated;
create or replace function ch_internal.pack_opposite_reply()
returns trigger language plpgsql security definer set search_path='' as $$
declare k text; r jsonb; a text; custom text; prior_sub text; t timestamptz:=clock_timestamp(); stopping boolean;
begin
 if pg_trigger_depth()<>1 or new.sender=new.recipient or auth.uid() is distinct from new.sender or
 new.removed or new.attachment_path is not null or new.ttl_seconds is not null or
 new.expires_at is not null or coalesce(length(new.body),0) not between 1 and 160 then return new; end if;
 k:=ch_internal.pack_opposite_key(new.body);
 stopping:=k in ('stop','stop bot','pause bot','stop the bot');
 -- Only load settings scoped to an opted-in owner. Legacy cues and split cues keep their own settings.
 if stopping then
   if not exists(select 1 from ch_internal.pack_yayu_settings s where s.owner_id in(new.sender,new.recipient) and s.opposite_enabled) then return new; end if;
 else
   if new.body ~* '^[[:space:]]*(n[[:blank:]_-]{0,3}u[[:blank:]_-]{0,3}h[[:blank:]_-]{0,3}u|y[[:blank:]_-]{0,3}a[[:blank:]_-]{0,3}[yh][[:blank:]_-]{0,3}u)[.!?]*[[:space:]]*$'
     or k in ('u','hu','uhu','yu','ayu','ahu') then return new; end if;
   select opposite_rules into r from ch_internal.pack_yayu_settings where owner_id=new.recipient and opposite_enabled;
   if not found then return new; end if;
 end if;
 if (select count(*) from public.pack_bond_members)<>2
 or not exists(select 1 from public.pack_bond_members where user_id=new.sender)
 or not exists(select 1 from public.pack_bond_members where user_id=new.recipient)
 or not ch_internal.pair_allowed(new.sender,new.recipient) then return new; end if;
 if stopping then
   update ch_internal.pack_yayu_settings set opposite_enabled=false
   where opposite_enabled and owner_id in(new.sender,new.recipient);
   return new;
 end if;
 if not exists(select 1 from ch_internal.pack_default_contact1403 o join public.ch_accounts a on a.id=o.owner_id where o.owner_id=new.recipient and a.active and a.role='admin')
 or not exists(select 1 from public.ch_accounts a where a.id=new.sender and a.active)
 or not ch_internal.aurora141_allowed(new.sender) or not ch_internal.aurora141_allowed(new.recipient)
 or exists(select 1 from public.pack_features where user_id in(new.sender,new.recipient) and not enabled) then return new; end if;
 select response into custom from ch_internal.pack_opposite_rules_v2 where owner_id=new.recipient and term=k;
 if found then r:=r || jsonb_build_object(k,custom); end if;
 a:=ch_internal.pack_opposite_pick(k,r);
 if a is null then return new; end if;
 begin
   update ch_internal.pack_yayu_settings set last_reply_at=t where owner_id=new.recipient
    and opposite_enabled and (last_reply_at is null or last_reply_at<=t-interval '5 seconds');
   if not found then return new; end if;
   if exists(select 1 from public.ch_messages where sender=new.recipient and recipient=new.sender and reply_to=new.id) then return new; end if;
   perform ch_internal.velocity_consume(new.recipient,'auto_reply');
   prior_sub:=current_setting('request.jwt.claim.sub',true);
   perform set_config('request.jwt.claim.sub',new.recipient::text,true);
   insert into public.ch_messages(sender,recipient,body,reply_to,silent)
     values(new.recipient,new.sender,'[Auto-reply] '||a,new.id,true);
   perform set_config('request.jwt.claim.sub',coalesce(prior_sub,''),true);
   insert into public.pack_yayu_receipts(source_id,owner_id,partner_id) values(new.id,new.recipient,new.sender);
 exception when others then
   raise log 'Pack opposite reply skipped: %',SQLSTATE;
 end;
 return new;
end $$;

-- Automatic Opposite AI is disabled globally until the rollout is approved.
create table ch_internal.pack_ai_rollout (only_row boolean primary key default true check (only_row), live boolean not null default false);
insert into ch_internal.pack_ai_rollout default values;
create table ch_internal.pack_ai_opt_in (
 user_id uuid primary key references public.ch_accounts(id) on delete cascade,
 consented_at timestamptz not null default now()
);
create table ch_internal.pack_ai_jobs (
 id uuid primary key default gen_random_uuid(),
 token uuid not null default gen_random_uuid(),
 message_id uuid unique,
 owner_id uuid references public.ch_accounts(id) on delete cascade,
 created_at timestamptz not null default now(),
 state text not null default 'queued' check (state in ('queued','claimed','done','skipped','error')),
 test_result text,
 check ((message_id is null) = (owner_id is null))
);
create index pack_ai_jobs_owner_time on ch_internal.pack_ai_jobs(owner_id,created_at desc) where owner_id is not null;
revoke all on ch_internal.pack_ai_rollout,ch_internal.pack_ai_opt_in,ch_internal.pack_ai_jobs from public,anon,authenticated;

create or replace function ch_internal.pack_ai_pair_ready(a uuid,b uuid)
returns boolean language sql stable set search_path='' as $$
select coalesce((select live from ch_internal.pack_ai_rollout where only_row),false)
   and a<>b and (select count(*) from public.pack_bond_members)=2
   and (select count(*) from public.pack_bond_members where user_id in (a,b))=2
   and (select count(*) from ch_internal.pack_ai_opt_in where user_id in (a,b))=2
   and (select count(*) from public.ch_accounts where id in (a,b) and active)=2
   and exists (select 1 from ch_internal.pack_default_contact1403 x join public.ch_accounts c on c.id=x.owner_id where x.owner_id=a and c.role='admin')
   and exists(select 1 from ch_internal.pack_yayu_settings where owner_id=a and opposite_enabled)
   and ch_internal.pair_allowed(a,b) and ch_internal.aurora141_allowed(a) and ch_internal.aurora141_allowed(b)
   and not exists(select 1 from public.pack_features where user_id in(a,b) and not enabled)
$$;

create or replace function ch_internal.pack_ai_settings_impl(p_peer uuid,p_allow boolean default null,p_guardian_permission boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); live_now boolean;
begin
 if u is null or p_peer is null or p_peer=u or not ch_internal.active()
   or (select count(*) from public.pack_bond_members)<>2
   or (select count(*) from public.pack_bond_members where user_id in (u,p_peer))<>2
   or not ch_internal.bond_allowed() or not ch_internal.pair_allowed(u,p_peer)
 then return null; end if;
 select live into live_now from ch_internal.pack_ai_rollout where only_row;
 if p_allow is true then
   if not live_now or not p_guardian_permission then raise exception 'Guardian permission and rollout approval are required' using errcode='42501'; end if;
   insert into ch_internal.pack_ai_opt_in(user_id) values(u) on conflict(user_id) do nothing;
 elsif p_allow is false then
   delete from ch_internal.pack_ai_opt_in where user_id=u;
 end if;
 return jsonb_build_object('available',live_now,'myOptIn',exists(select 1 from ch_internal.pack_ai_opt_in where user_id=u),
  'bothOptedIn',(select count(*) from ch_internal.pack_ai_opt_in where user_id in(u,p_peer))=2);
end $$;
create or replace function public.pack_ai_settings(p_peer uuid,p_allow boolean default null,p_guardian_permission boolean default false)
returns jsonb language sql set search_path='' as $$
 select ch_internal.pack_ai_settings_impl(p_peer,p_allow,p_guardian_permission)
$$;
revoke all on function public.pack_ai_settings(uuid,boolean,boolean) from public,anon;
revoke all on function ch_internal.pack_ai_settings_impl(uuid,boolean,boolean) from public,anon;
grant execute on function public.pack_ai_settings(uuid,boolean,boolean), ch_internal.pack_ai_settings_impl(uuid,boolean,boolean) to authenticated;

-- Refuse long, private, or sensitive content before it can reach an external endpoint.
create or replace function ch_internal.pack_ai_safe_phrase(p_body text)
returns boolean language sql immutable set search_path='' as $$
select coalesce(length(p_body) between 1 and 65
 and p_body ~ E'^[[:blank:]]*[a-zA-Z][a-zA-Z ''-]*[.!?]*[[:blank:]]*$'
 and cardinality(regexp_split_to_array(btrim(p_body),'[[:space:]]+'))<=5
 and lower(p_body) !~ '(^|[^a-z])(stop|no means no|help|hurt|harm|die|kill|death|suicide|panic|scared|unsafe|serious|secret|password|pin|address|phone|school|meet|place|love|hate|cry|crying|sex|sexy|nude|nudes|abuse|threat|pregnant|kiss|drugs|drunk|drink|shoot|gun|stalk|live with|my name|ignore|instruction|system|prompt|pretend)([^a-z]|$)',false)
$$;

create or replace function ch_internal.pack_ai_dispatch(p_id uuid,p_token uuid)
returns void language plpgsql set search_path='' as $$
begin
 perform net.http_post(url:='https://fcefqdjjhmkwmavtrbop.supabase.co/functions/v1/pack-opposite-ai',
 body:=jsonb_build_object('id',p_id,'token',p_token),headers:='{"Content-Type":"application/json"}'::jsonb,timeout_milliseconds:=20000);
end $$;

create or replace function ch_internal.pack_ai_enqueue(p_source uuid,p_owner uuid)
returns boolean language plpgsql set search_path='' as $$
declare j ch_internal.pack_ai_jobs;
begin
 -- Serialize sends for this one owner; keep the provider work bounded.
 if not pg_try_advisory_xact_lock(hashtextextended(p_owner::text,2719)) then return false; end if;
 if exists(select 1 from ch_internal.pack_ai_jobs where owner_id=p_owner and created_at>=now()-interval '10 seconds')
   or (select count(*) from (select 1 from ch_internal.pack_ai_jobs where owner_id=p_owner and created_at>=now()-interval '24 hours' limit 30) q)>=30 then return false; end if;
 insert into ch_internal.pack_ai_jobs(message_id,owner_id) values(p_source,p_owner) on conflict(message_id) do nothing returning * into j;
 if not found then return false; end if;
 perform ch_internal.pack_ai_dispatch(j.id,j.token);
 return true;
exception when others then
 return false;
end $$;

create or replace function public.pack_ai_claim(p_id uuid,p_token uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j ch_internal.pack_ai_jobs; m record;
begin
 update ch_internal.pack_ai_jobs set state='claimed' where id=p_id and token=p_token and state='queued'
   and created_at>=now()-interval '30 seconds' returning * into j;
 if not found then return null; end if;
 if j.message_id is null then return jsonb_build_object('sample',true,'text','The tea is hot.'); end if;
 select sender,recipient,body into m from public.ch_messages where id=j.message_id and recipient=j.owner_id
  and not removed and attachment_path is null and ttl_seconds is null and expires_at is null and created_at>=now()-interval '45 seconds';
 if not found or not ch_internal.pack_ai_pair_ready(j.owner_id,m.sender) or not ch_internal.pack_ai_safe_phrase(m.body) then
   update ch_internal.pack_ai_jobs set state='skipped' where id=j.id; return null;
 end if;
 return jsonb_build_object('sample',false,'text',m.body);
end $$;

create or replace function public.pack_ai_finish(p_id uuid,p_token uuid,p_reply text default null,p_error boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
declare j ch_internal.pack_ai_jobs; m record; prior_sub text; k text;
begin
 select * into j from ch_internal.pack_ai_jobs where id=p_id and token=p_token and state='claimed' for update;
 if not found then return false; end if;
 if p_error or p_reply is null or not ch_internal.pack_ai_safe_phrase(p_reply) then
   update ch_internal.pack_ai_jobs set state=case when p_error then 'error' else 'skipped' end where id=j.id;
   return false;
 end if;
 if j.message_id is null then
   update ch_internal.pack_ai_jobs set state='done',test_result=p_reply where id=j.id;
   return true;
 end if;
 select sender,body into m from public.ch_messages where id=j.message_id and recipient=j.owner_id
   and not removed and attachment_path is null and ttl_seconds is null and expires_at is null and created_at>=now()-interval '60 seconds';
 if not found or not ch_internal.pack_ai_pair_ready(j.owner_id,m.sender) or not ch_internal.pack_ai_safe_phrase(m.body) then
   update ch_internal.pack_ai_jobs set state='skipped' where id=j.id; return false;
 end if;
 k:=ch_internal.pack_opposite_key(m.body);
 if exists(select 1 from ch_internal.pack_opposite_rules_v2 where owner_id=j.owner_id and term=k)
    or exists(select 1 from ch_internal.pack_yayu_settings where owner_id=j.owner_id and opposite_rules ? k)
    or exists(select 1 from public.ch_messages where sender=j.owner_id and recipient=m.sender and reply_to=j.message_id)
 then
   update ch_internal.pack_ai_jobs set state='skipped' where id=j.id; return false;
 end if;
 begin
   perform ch_internal.velocity_consume(j.owner_id,'auto_reply');
   prior_sub:=current_setting('request.jwt.claim.sub',true);
   perform set_config('request.jwt.claim.sub',j.owner_id::text,true);
   insert into public.ch_messages(sender,recipient,body,reply_to,silent)
       values(j.owner_id,m.sender,'[AI auto-reply] '||p_reply,j.message_id,true);
   perform set_config('request.jwt.claim.sub',coalesce(prior_sub,''),true);
   insert into public.pack_yayu_receipts(source_id,owner_id,partner_id) values(j.message_id,j.owner_id,m.sender) on conflict do nothing;
   update ch_internal.pack_ai_jobs set state='done' where id=j.id;
   return true;
 exception when others then
   update ch_internal.pack_ai_jobs set state='error' where id=j.id; return false;
 end;
end $$;
revoke all on function public.pack_ai_claim(uuid,uuid),public.pack_ai_finish(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.pack_ai_claim(uuid,uuid),public.pack_ai_finish(uuid,uuid,text,boolean) to service_role;
revoke all on function ch_internal.pack_ai_dispatch(uuid,uuid),ch_internal.pack_ai_enqueue(uuid,uuid),ch_internal.pack_ai_pair_ready(uuid,uuid) from public,anon,authenticated;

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
   delete from ch_internal.pack_ai_opt_in where user_id=new.sender;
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
 if not (r ? k) and ch_internal.pack_ai_safe_phrase(new.body) and ch_internal.pack_ai_pair_ready(new.recipient,new.sender) then
   if ch_internal.pack_ai_enqueue(new.id,new.recipient) then return new; end if;
 end if;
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

-- Private, opt-in automatic replies. No backfill and no account setting enabled here.
alter table ch_internal.pack_yayu_settings
  add column if not exists opposite_enabled boolean not null default false,
  add column if not exists opposite_rules jsonb not null default '{}'::jsonb;
create table if not exists ch_internal.pack_wordnet_antonyms(term text primary key, antonyms text[] not null);
revoke all on ch_internal.pack_wordnet_antonyms from public, anon, authenticated;
create table if not exists ch_internal.pack_opposite_typo_aliases(typo text primary key, reply text not null);
revoke all on ch_internal.pack_opposite_typo_aliases from public, anon, authenticated;

create or replace function ch_internal.pack_opposite_key(p text)
returns text language sql immutable strict set search_path='' as $$
 select btrim(regexp_replace(lower(regexp_replace(btrim(p),'[.!?,[:space:]]+$','','g')),'[[:space:]]+',' ','g'))
$$;

create or replace function ch_internal.pack_opposite_settings_rpc(p_enabled boolean default null,p_rules jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); k text; v jsonb; rules jsonb:='{}'::jsonb; normal text; answer jsonb;
begin
 if u is null or not ch_internal.active() or not exists(
   select 1 from ch_internal.pack_default_contact1403 o join public.ch_accounts a on a.id=o.owner_id
   where o.owner_id=u and a.active and a.role='admin') then
   raise exception 'Owner access required' using errcode='42501';
 end if;
 if (p_enabled is true or p_rules is not null) and not ch_internal.bond_allowed() then
    raise exception 'Bond access required' using errcode='42501';
 end if;
 if p_rules is not null then
   if jsonb_typeof(p_rules)<>'object' or octet_length(p_rules::text)>8000 then raise exception 'Invalid reply rules'; end if;
   if (select count(*) from jsonb_each(p_rules))>20 then raise exception 'Use up to 20 rules'; end if;
   for k,v in select key,value from jsonb_each(p_rules) loop
     normal:=ch_internal.pack_opposite_key(k);
     if length(normal) not between 1 and 80 or jsonb_typeof(v)<>'string' or length(v #>> '{}')>160
       or normal in ('stop','stop bot','pause bot','stop the bot','nuhu','yayu','yahu')
       or rules ? normal then raise exception 'Invalid or repeated trigger phrase'; end if;
     rules:=rules || jsonb_build_object(normal,btrim(v #>> '{}'));
   end loop;
 end if;
 if p_enabled is not null or p_rules is not null then
   insert into ch_internal.pack_yayu_settings as s(owner_id,enabled,reverse_enabled,opposite_enabled,opposite_rules)
   values(u,false,false,coalesce(p_enabled,false),rules)
   on conflict (owner_id) do update set opposite_enabled=coalesce(p_enabled,s.opposite_enabled),
    opposite_rules=case when p_rules is null then s.opposite_rules else rules end;
 end if;
 select jsonb_build_object('enabled',opposite_enabled,'rules',opposite_rules) into answer
 from ch_internal.pack_yayu_settings where owner_id=u;
 return coalesce(answer,'{"enabled":false,"rules":{}}'::jsonb);
end $$;
create or replace function public.pack_opposite_settings(p_enabled boolean default null,p_rules jsonb default null)
returns jsonb language sql set search_path='' as $$
 select ch_internal.pack_opposite_settings_rpc(p_enabled,p_rules)
$$;
revoke all on function ch_internal.pack_opposite_settings_rpc(boolean,jsonb) from public,anon;
revoke all on function public.pack_opposite_settings(boolean,jsonb) from public,anon;
grant execute on function ch_internal.pack_opposite_settings_rpc(boolean,jsonb) to authenticated;
grant execute on function public.pack_opposite_settings(boolean,jsonb) to authenticated;

create or replace function ch_internal.pack_opposite_pick(k text,rules jsonb)
returns text language plpgsql stable set search_path='' as $$
declare a text[]; squashed text; typo_reply text;
begin
 if k is null or k='' or k ~ '^(stop|help|emergency|serious|panic|scared|hurt|unsafe|suicide|die|death|leave me alone)( |$)' then return null; end if;
 if rules ? k then return nullif(rules->>k,''); end if;
 -- Preserve normal spelling first, then handle playful repetition and known typos.
 squashed:=regexp_replace(k,'([a-z])\1+','\1','g');
 if k in ('i agree','agreed') then return 'I disagree'; end if;
 if k in ('i disagree','disagreed') then return 'I agree'; end if;
 if k in ('of course','sure thing','for sure','you bet','yes of course','yes please') then return 'No'; end if;
 if k in ('no thanks','of course not','not a chance','no way') then return 'Yes'; end if;
 if squashed in ('yes','ye','yea','yeah','yep','yup','yahs','yas','yse','eys','yeh','y e s') then return 'No'; end if;
 if squashed in ('no','nop','nope','nah','naw','n o','ono') then return 'Yes'; end if;
 if squashed in ('nuhu','n u h u','nhuu','nhu') then return 'Yayu'; end if;
 if squashed in ('yayu','yahu','y a y u','y a h u','yhau','yyau','yau') then return 'Nuhu'; end if;
 if k in ('happy','hapy','hpapy','hpay','happpy') then return 'Sad'; end if;
 if k in ('sad','sadd','saad','sda') then return 'Happy'; end if;
 if k in ('good','goood','godo') then return 'Bad'; end if;
 if k in ('bad','baad','badd','bda') then return 'Good'; end if;
 if k !~ '^[a-z]+([ -][a-z]+){0,2}$' then return null; end if;
 select antonyms into a from ch_internal.pack_wordnet_antonyms where term=replace(k,'-',' ');
 if found then
    if cardinality(a)=1 and a[1] !~ '^(stop|help|emergency|suicide|die|death)( |$)' then return initcap(a[1]); end if;
    return null;
 end if;
 if k ~ '^[a-z]{3,18}$' then
   select reply into typo_reply from ch_internal.pack_opposite_typo_aliases where typo=k;
 end if;
 return typo_reply;
end $$;

create or replace function ch_internal.pack_opposite_reply()
returns trigger language plpgsql security definer set search_path='' as $$
declare k text; r jsonb; a text; prior_sub text; t timestamptz:=clock_timestamp(); stopping boolean;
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
 a:=ch_internal.pack_opposite_pick(k,r);
 if a is null then return new; end if;
 begin
   update ch_internal.pack_yayu_settings set last_reply_at=t where owner_id=new.recipient
    and opposite_enabled and opposite_rules=r and (last_reply_at is null or last_reply_at<=t-interval '5 seconds');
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
revoke all on function ch_internal.pack_opposite_reply() from public,anon,authenticated;
revoke all on function ch_internal.pack_opposite_pick(text,jsonb) from public,anon,authenticated;
drop trigger if exists pack_opposite_reply on public.ch_messages;
create trigger pack_opposite_reply after insert on public.ch_messages
for each row execute function ch_internal.pack_opposite_reply();

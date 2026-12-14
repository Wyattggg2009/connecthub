-- Let both participants enroll without enabling external processing.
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
   if not p_guardian_permission then raise exception 'Guardian permission is required' using errcode='42501'; end if;
   insert into ch_internal.pack_ai_opt_in(user_id) values(u) on conflict(user_id) do nothing;
 elsif p_allow is false then
   delete from ch_internal.pack_ai_opt_in where user_id=u;
 end if;
 return jsonb_build_object('available',true,'live',live_now,'myOptIn',exists(select 1 from ch_internal.pack_ai_opt_in where user_id=u),
  'bothOptedIn',(select count(*) from ch_internal.pack_ai_opt_in where user_id in(u,p_peer))=2);
end $$;

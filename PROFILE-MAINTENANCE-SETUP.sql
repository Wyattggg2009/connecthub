-- Aurora profile and maintenance metadata; additive, no account or message resets.
alter table ch_internal.aurora141_state add column if not exists target_release text check (char_length(target_release) between 1 and 64);
alter table ch_internal.aurora141_state add column if not exists target_summary text check (char_length(target_summary)<=240);
create or replace function ch_internal.aurora141_status() returns jsonb language sql stable security definer set search_path to '' as $$
select jsonb_build_object('locked',s.locked,'allowed',ch_internal.aurora141_allowed(auth.uid()),'release','1.51','changed_at',s.changed_at,'target_release',case when s.locked then s.target_release end,'target_summary',case when s.locked then s.target_summary end) from ch_internal.aurora141_state s
$$;
create or replace function ch_internal.aurora_profile_maintenance(p_locked boolean,p_confirmation text,p_target text,p_summary text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
-- Existing setter verifies owner, administrator, active session and confirmation.
if p_locked and (p_target is null or char_length(trim(p_target)) not between 1 and 64 or char_length(coalesce(p_summary,''))>240) then raise exception 'Enter a target release (1–64 characters) and optional summary (240 characters maximum)'; end if;
perform ch_internal.aurora141_set(p_locked,p_confirmation);
if p_locked then update ch_internal.aurora141_state set target_release=trim(p_target),target_summary=nullif(trim(coalesce(p_summary,'')),'') where singleton; end if;
return ch_internal.aurora141_status();
end $$;
revoke all on function ch_internal.aurora_profile_maintenance(boolean,text,text,text) from public,anon;
grant execute on function ch_internal.aurora_profile_maintenance(boolean,text,text,text) to authenticated;
create or replace function public.pack_maintenance_target(p_locked boolean,p_confirmation text,p_target text,p_summary text) returns jsonb language sql security invoker set search_path to '' as $$select ch_internal.aurora_profile_maintenance(p_locked,p_confirmation,p_target,p_summary)$$;
revoke all on function public.pack_maintenance_target(boolean,text,text,text) from public,anon;
grant execute on function public.pack_maintenance_target(boolean,text,text,text) to authenticated;

create table if not exists public.pack_member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  bio text not null default '' check (char_length(bio)<=300),
  status_text text not null default '' check (char_length(status_text)<=80),
  accent text not null default '#50b8ff' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  banner_style text not null default 'moon' check (banner_style in ('moon','forest','rose','galaxy','sunset','ocean')),
  layout text not null default 'card' check (layout in ('card','social')),
  visibility text not null default 'friends' check (visibility in ('friends','private')),
  banner_path text check (banner_path is null or (split_part(banner_path,'/',1)=user_id::text and banner_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$'))
);
alter table public.pack_member_profiles enable row level security;
revoke all on public.pack_member_profiles from public,anon,authenticated;
grant select,insert,update on public.pack_member_profiles to authenticated;
create policy member_profile_read on public.pack_member_profiles for select to authenticated using (ch_internal.active() and (user_id=auth.uid() or (visibility='friends' and ch_internal.can_see(user_id))));
create policy member_profile_insert on public.pack_member_profiles for insert to authenticated with check (ch_internal.active() and user_id=auth.uid());
create policy member_profile_update on public.pack_member_profiles for update to authenticated using (ch_internal.active() and user_id=auth.uid()) with check (ch_internal.active() and user_id=auth.uid());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('pack-profile-banners','pack-profile-banners',false,2097152,array['image/jpeg']) on conflict(id) do nothing;
create policy member_banner_read on storage.objects for select to authenticated using (bucket_id='pack-profile-banners' and ch_internal.active() and ((storage.foldername(name))[1]=auth.uid()::text or exists(select 1 from public.pack_member_profiles p where p.banner_path=objects.name and p.visibility='friends' and ch_internal.can_see(p.user_id))));
create policy member_banner_insert on storage.objects for insert to authenticated with check (bucket_id='pack-profile-banners' and ch_internal.active() and (storage.foldername(name))[1]=auth.uid()::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$');
create policy member_banner_delete on storage.objects for delete to authenticated using (bucket_id='pack-profile-banners' and ch_internal.active() and (storage.foldername(name))[1]=auth.uid()::text);

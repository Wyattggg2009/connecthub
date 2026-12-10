-- Show authorized ongoing calls without stretching the notification ring window.
-- Existing public call/incoming RPCs and grants are unchanged.
create or replace function ch_internal.gc49_live()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $f$
 select coalesce(jsonb_agg(to_jsonb(q) order by q.group_id),'[]'::jsonb)
 from (
   select r.group_id, r.id as room_id, r.video, x.participant_count
   from ch_internal.gc49_rooms r
   join public.ch_group_members own on own.group_id=r.group_id and own.user_id=auth.uid()
   cross join lateral (
     select count(*) as participant_count,
            count(*) filter (where m.user_id=auth.uid()) as self_count,
            count(*) filter (where blocked.user_a is not null) as blocked_count
     from ch_internal.gc49_members m
     join public.ch_group_members gm on gm.group_id=r.group_id and gm.user_id=m.user_id
     join public.ch_accounts a on a.id=m.user_id and a.active
     left join public.ch_hidden_pairs blocked
       on blocked.user_a=least(auth.uid(),m.user_id) and blocked.user_b=greatest(auth.uid(),m.user_id)
     where m.room=r.id and m.seen>=now()-interval '60 seconds'
   ) x
   where ch_internal.active()
     and exists(select 1 from auth.sessions s
                where s.id=nullif(auth.jwt()->>'session_id','')::uuid
                  and s.user_id=auth.uid() and (s.not_after is null or s.not_after>now()))
     and x.participant_count between 1 and 4 and x.self_count=0 and x.blocked_count=0
   order by r.group_id
   limit 240
 ) q;
$f$;

create or replace function public.pack_gc49_live()
returns jsonb language sql stable set search_path = ''
as $f$ select ch_internal.gc49_live() $f$;

-- A stale row cannot create a new call or join a replacement call.
-- Acquire the same lock as the existing backend and reuse its eligibility,
-- pruning, capacity, block-list checks, signaling payload and membership.
create or replace function ch_internal.gc49_join_live(p_group uuid, p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $f$
declare existing jsonb;
        camera boolean;
begin
 if auth.uid() is null or p_group is null or p_room is null or not ch_internal.active()
   or not ch_internal.member(p_group)
   or not exists(select 1 from auth.sessions s where s.id=nullif(auth.jwt()->>'session_id','')::uuid
       and s.user_id=auth.uid() and (s.not_after is null or s.not_after>now())) then
   return jsonb_build_object('ok',false,'error','Group access unavailable');
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_group::text,49));
 existing:=ch_internal.gc49('state',p_group,null,false,null,null,null,0);
 if existing->'ok' is distinct from 'true'::jsonb then return existing; end if;
 select r.video into camera
   from ch_internal.gc49_rooms r where r.group_id=p_group and r.id=p_room;
 if not found then return jsonb_build_object('ok',false,'error','This call ended or changed.'); end if;
 return ch_internal.gc49('join',p_group,null,camera,null,'hyperlink2',null,0);
end
$f$;

create or replace function public.pack_gc49_join_live(p_group uuid,p_room uuid)
returns jsonb language sql set search_path = ''
as $f$ select ch_internal.gc49_join_live(p_group,p_room) $f$;

revoke all on function ch_internal.gc49_live(), ch_internal.gc49_join_live(uuid,uuid),
 public.pack_gc49_live(), public.pack_gc49_join_live(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function ch_internal.gc49_live(), ch_internal.gc49_join_live(uuid,uuid),
 public.pack_gc49_live(), public.pack_gc49_join_live(uuid,uuid) to authenticated;

-- Pack Commands. Shared cards never insert ordinary messages or enqueue push or AI jobs.
begin;
set local lock_timeout = '4s';
create table ch_internal.pack_command_rules (
  command text primary key, kind text not null, rule text not null, club boolean not null
);
insert into ch_internal.pack_command_rules values
-- begin registry
  ('bunny','effect','none',false),
  ('bunnyrain','effect','none',false),
  ('bunnygift','effect','none',false),
  ('bunnypeek','effect','none',false),
  ('bunnythief','effect','none',false),
  ('bunnyband','effect','none',false),
  ('bunnynap','effect','none',false),
  ('bunnyrace','effect','none',false),
  ('bunnyhat','effect','none',false),
  ('bunnytrail','effect','none',false),
  ('bunnydelivery','card','text',false),
  ('lion','effect','none',false),
  ('fox','effect','none',false),
  ('duck','effect','none',false),
  ('cat','effect','none',false),
  ('penguin','effect','none',false),
  ('butterfly','effect','none',false),
  ('confetti','effect','none',false),
  ('fireworks','effect','none',false),
  ('birthday','effect','none',false),
  ('highfive','effect','none',false),
  ('hearts','effect','none',false),
  ('balloons','effect','none',false),
  ('trophy','effect','none',false),
  ('gg','effect','none',false),
  ('snow','effect','none',false),
  ('rain','effect','none',false),
  ('stars','effect','none',false),
  ('aurora','effect','none',false),
  ('meteor','effect','none',false),
  ('bubble','effect','none',false),
  ('fireflies','effect','none',false),
  ('sparkle','effect','none',false),
  ('ufo','effect','none',false),
  ('portal','effect','none',false),
  ('ghost','effect','none',false),
  ('boop','effect','none',false),
  ('roll','card','sides',false),
  ('flip','card','none',false),
  ('choose','card','list',false),
  ('spoiler','card','text',false),
  ('shrug','card','none',false),
  ('tableflip','card','none',false),
  ('poll','vote','poll',false),
  ('rocket','effect','none',false),
  ('monster','effect','none',false),
  ('bison','effect','none',false),
  ('dino','effect','none',false),
  ('train','effect','emoji',false),
  ('canoe','effect','none',false),
  ('tinydoor','effect','none',false),
  ('paperplane','card','text',false),
  ('treasure','card','text',false),
  ('film','card','text',false),
  ('pixel','card','text',false),
  ('levelup','card','text',false),
  ('postcard','card','text',false),
  ('comic','card','text',false),
  ('breaking','card','text',false),
  ('compliment','card','text',false),
  ('capsule','card','text',false),
  ('receipt','card','text',false),
  ('slowclap','effect','none',false),
  ('micdrop','effect','none',false),
  ('stamp','effect','emoji',false),
  ('rps','invite','none',false),
  ('tictactoe','invite','none',false),
  ('connect4','invite','none',false),
  ('guess','invite','range',false),
  ('challenge','invite','text',false),
  ('thisorthat','vote','pair',false),
  ('riddle','card','pair',false),
  ('bingo','card','none',false),
  ('drawcard','card','none',false),
  ('checklist','vote','list',false),
  ('countdown','card','minutes',false),
  ('copycode','card','text',false),
  ('shoutout','card','text',false),
  ('bunnychef','effect','none',false),
  ('bunnyastronaut','effect','none',false),
  ('bunnybuilder','effect','none',false),
  ('bunnydetective','effect','none',false),
  ('bunnyumbrella','effect','none',false),
  ('bunnypaint','effect','none',false),
  ('bunnyknock','effect','none',false),
  ('bunnyphotos','effect','none',false),
  ('bunnybook','effect','none',false),
  ('bunnysnow','effect','none',false),
  ('raccoon','effect','none',false),
  ('frog','effect','none',false),
  ('otter','effect','none',false),
  ('axolotl','effect','none',false),
  ('snail','effect','none',false),
  ('bee','effect','none',false),
  ('owl','effect','none',false),
  ('seal','effect','none',false),
  ('dragon','effect','none',false),
  ('chameleon','effect','color',false),
  ('campfire','effect','none',false),
  ('snowglobe','effect','none',false),
  ('aquarium','effect','none',false),
  ('skatepark','effect','none',false),
  ('cloudcastle','effect','none',false),
  ('moonbase','effect','none',false),
  ('volcano','effect','none',false),
  ('nightdrive','effect','none',false),
  ('island','effect','none',false),
  ('observatory','effect','none',false),
  ('vending','effect','text',false),
  ('flipbook','effect','none',false),
  ('origami','effect','shape',false),
  ('banner','effect','text',false),
  ('doodle','effect','drawing',false),
  ('fortune','card','none',false),
  ('gachapod','card','none',false),
  ('ticket','card','text',false),
  ('goldstar','card','text',false),
  ('reveal','card','text',false),
  ('wordchain','invite','none',false),
  ('scramble','invite','word',false),
  ('minigolf','invite','none',false),
  ('cooppuzzle','invite','none',false),
  ('plan','vote','pair',false),
  ('checkin','vote','none',false),
  ('agenda','card','list',false),
  ('timestamps','card','time',false),
  ('quote','card','text',false),
  ('linkcard','card','url',false),
  ('evidence','card','pair',true),
  ('round','card','pair',true),
  ('spar','invite','text',true),
  ('moviepick','vote','list',false),
  ('snackpick','card','pair',false),
  ('stargift','card','text',false),
  ('mixcard','card','pair',false),
  ('samepage','invite','none',false),
  ('flower','effect','color',false),
  ('goodnight','effect','none',false),
  ('sunrise','effect','none',false)
-- end registry
;
create table ch_internal.pack_cards (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references public.ch_accounts(id) on delete cascade,
  peer uuid references public.ch_accounts(id) on delete cascade,
  room uuid references public.ch_groups(id) on delete cascade,
  guest uuid references public.ch_accounts(id) on delete cascade,
  command text not null references ch_internal.pack_command_rules,
  arg text not null, result text not null,
  state jsonb not null default '{}', secret jsonb not null default '{}',
  version integer not null default 0, created_at timestamptz not null default clock_timestamp(),
  check ((peer is null)<>(room is null)), check(sender<>guest), check(sender<>peer),
  foreign key(room,sender) references public.ch_group_members(group_id,user_id) on delete cascade,
  foreign key(room,guest) references public.ch_group_members(group_id,user_id) on delete cascade
);
create index pack_card_dm on ch_internal.pack_cards(sender,peer,created_at desc);
create index pack_card_room on ch_internal.pack_cards(room,created_at desc);
create index pack_card_expiry on ch_internal.pack_cards(created_at);
create index pack_card_author on ch_internal.pack_cards(sender,created_at desc);
-- Reuse the normal sender check and shared hourly/minute quota.
create trigger pack_card_post_rate before insert on ch_internal.pack_cards
  for each row execute function ch_internal.launch_message_rate_guard();
alter table ch_internal.pack_cards enable row level security;
alter table ch_internal.pack_command_rules enable row level security;
revoke all on ch_internal.pack_cards,ch_internal.pack_command_rules from public,anon,authenticated;

create function ch_internal.pack_card_validate(c text,r text,a text,v text)
returns boolean language plpgsql immutable set search_path='' as $$
declare p text[]:=string_to_array(a,'|');
begin
 if a is null or v is null or length(a)>500 or length(v)>180 or a<>btrim(a)
   or replace(a,E'\n','') ~ '[[:cntrl:]]' or (a||v) ~ U&'[\202a-\202e\2066-\2069]' then return false;end if;
 if not coalesce(case (case when r in ('pair','poll') then 'list' else r end)
   when 'none' then a=''
   when 'text' then length(a) between 1 and case when c in ('vending','banner') then 32 else 500 end
   when 'sides' then a='' or (a~'^[1-9][0-9]{0,3}$' and a::int>=2)
   when 'minutes' then a~'^[1-9][0-9]{0,3}$' and a::int<=1440
   when 'range' then a~'^[0-9]{1,4} [0-9]{1,4}$' and split_part(a,' ',1)::int<split_part(a,' ',2)::int
   when 'list' then cardinality(p) between (case when r='poll' then 3 else 2 end) and (case when r='pair' then 2 else 8 end)
     and not exists(select from unnest(p) t where length(btrim(t)) not between 1 and 180 or t~'^[[:space:]]*$')
   when 'word' then a~'^[a-zA-Z]{3,18}$' and lower(a)<>repeat(lower(left(a,1)),length(a))
   when 'color' then a in ('red','orange','yellow','green','blue','purple','pink','teal')
   when 'shape' then a in ('crane','boat','star')
   when 'drawing' then a in ('star','heart','flower','planet')
   when 'emoji' then length(a)<=24 and a ~ U&'^[\2600-\27ff\+01f000-\+01faff\00a9\00ae\2122\2190-\25ff\2b00-\2bff][\200d\fe0f\2600-\27ff\+01f000-\+01faff\2190-\25ff\2b00-\2bff]*$'
   when 'time' then a~'^([01][0-9]|2[0-3]):[0-5][0-9]$'
   when 'url' then a~*'^https://[^/@[:space:]\\]+([/?#][^[:space:]\\]*)?$'
   else false end,false) then return false;end if;
 return case (case when c='snackpick' then 'choose' else c end)
   when 'roll' then v~'^[1-9][0-9]{0,3}$' and v::int<=coalesce(nullif(a,'')::int,6)
   when 'flip' then v in ('Heads','Tails')
   when 'choose' then exists(select from unnest(p) t where btrim(t)=v)
   when 'drawcard' then v~'^(10|[2-9JQKA])[♠♥♦♣]$'
   when 'timestamps' then v~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:00.000Z$' and v::timestamptz is not null
   when 'fortune' then v in ('Tiny pancakes need tiny spatulas.','A group of bunnies is a committee of ears.','Every great snack deserves a sequel.','Socks are just sleeping bags for toes.')
   when 'gachapod' then v in ('🪩','🐌','🐳','🌈','🐲','🍄')
   else v='' end;
end $$;

-- Called only under a row lock. The client can submit one input, never a board,
-- role, point total, other player's pick, or proposed state.
create function ch_internal.pack_card_move(x ch_internal.pack_cards,u uuid,v text)
returns ch_internal.pack_cards language plpgsql set search_path='' as $$
declare
 c text:=x.command; s jsonb:=x.state; h jsonb:=x.secret; parts text[]:=string_to_array(x.arg,'|');
 seat int:=case u when x.sender then 1 when x.guest then 2 end;
 n int; i int; j int; k int; y int; w int; z int; a int; b int; winner int;
 board text; key text; answer text; vals jsonb; counts jsonb; finished boolean:=false;
begin
 if v is null or length(v) not between 1 and 100 or v ~ '[[:cntrl:]]' or s?'done' then raise exception 'Invalid move';end if;
 if c in ('poll','moviepick','thisorthat','plan','checkin','checklist') then
   n:=case c when 'checkin' then 5 when 'plan' then 2 when 'poll' then cardinality(parts)-1 else cardinality(parts) end;
   if v!~'^[0-7]$' or v::int>=n then raise exception 'Invalid choice';end if;
   i:=v::int;
   if c='checklist' then
     vals:=coalesce(s->'marks','[]');
     if vals @> jsonb_build_array(i) then select coalesce(jsonb_agg(t),'[]') into vals from jsonb_array_elements(vals) t where t<>to_jsonb(i);
     else vals:=vals||jsonb_build_array(i);end if;
     s:=jsonb_build_object('marks',vals);
   else
     h:=h||jsonb_build_object(u::text,i);
     select jsonb_agg((select count(*) from jsonb_each_text(h) t where t.value=g::text) order by g)
       into counts from generate_series(0,n-1) g;
     s:=jsonb_build_object('counts',counts);
   end if;
 elsif x.guest is null then
   if u=x.sender or v not in ('Accept','Pass') then raise exception 'Invite required';end if;
   if v='Pass' then
     if x.room is null then s:='{"done":"Passed"}';else h:=h||jsonb_build_object(u::text,'pass');end if;
   else
     if h?u::text then raise exception 'Already passed';end if;
     x.guest:=u;h:='{}';
     case c
       when 'challenge','spar' then s:='{"done":"Accepted"}';
       when 'rps','samepage' then s:='{}';
       when 'tictactoe','connect4' then
         w:=case c when 'connect4' then 7 else 3 end;
         s:=jsonb_build_object('width',w,'board',repeat('.',case w when 7 then 42 else 9 end),'turn',1);
       when 'wordchain' then s:='{"turn":1,"words":[]}';
       when 'guess' then
         a:=split_part(x.arg,' ',1)::int;b:=split_part(x.arg,' ',2)::int;
         h:=jsonb_build_object('answer',a+floor(random()*(b-a+1))::int);s:='{"turn":1}';
       when 'scramble' then
         h:=jsonb_build_object('answer',lower(x.arg));
         select string_agg(ch,'' order by random()) into answer from regexp_split_to_table(lower(x.arg),'') ch;
         if answer=lower(x.arg) then answer:=substr(answer,2)||left(answer,1);end if;
         x.arg:=answer;s:='{"turn":2}';
       when 'cooppuzzle' then
         a:=1+floor(random()*40)::int;b:=41+floor(random()*40)::int;
         h:=jsonb_build_object('1',a,'2',b,'answer',a+b);
       when 'minigolf' then s:='{"hole":1,"left":[6,6],"shots":[0,0],"turn":1}';
       else raise exception 'Unknown game';
     end case;
   end if;
 else
   if seat is null or (s?'turn' and (s->>'turn')::int<>seat) then raise exception 'Wait your turn';end if;
   key:=seat::text;
   case c
     when 'rps','samepage' then
       if h?key or (c='rps' and v not in ('Rock','Paper','Scissors')) then raise exception 'Invalid pick';end if;
       h:=h||jsonb_build_object(key,v);
       if h?'1' and h?'2' then
         s:=jsonb_build_object('answers',jsonb_build_array(h->'1',h->'2'),'done','Revealed');
         if c='rps' then
           a:=array_position(array['Rock','Paper','Scissors'],h->>'1');
           b:=array_position(array['Rock','Paper','Scissors'],h->>'2');
           if a=b then s:=s||'{"done":"Tie"}';else winner:=case when (3+a-b)%3=1 then 1 else 2 end;end if;
         end if;
       end if;
     when 'tictactoe','connect4' then
       w:=(s->>'width')::int;board:=s->>'board';n:=length(board);z:=case w when 7 then 4 else 3 end;
       if v!~'^[0-8]$' then raise exception 'Invalid cell';end if;
       i:=v::int;
       if w=7 then
         if i>=7 then raise exception 'Invalid column';end if;
         while i+w<n and substr(board,i+w+1,1)='.' loop i:=i+w;end loop;
       end if;
       if substr(board,i+1,1)<>'.' then raise exception 'Occupied';end if;
       board:=overlay(board placing key from i+1 for 1);
       s:=s||jsonb_build_object('board',board,'turn',3-seat);
       foreach j in array array[1,w,w-1,w+1] loop
         for k in 0..z-1 loop
           a:=i-j*k;b:=a+(z-1)*j;
           if a>=0 and b<n and abs(b%w-a%w)= (case when j=w then 0 else z-1 end)
             and not exists(select from generate_series(0,z-1) g where substr(board,1+a+j*g,1)<>key)
             then winner:=seat;end if;
         end loop;
       end loop;
       if winner is null and position('.' in board)=0 then s:=s||'{"done":"Draw"}';end if;
     when 'wordchain' then
       v:=lower(v);answer:=s->'words'->>-1;
       if v!~'^[a-z]{1,24}$' or s->'words'?v or (answer is not null and right(answer,1)<>left(v,1)) then raise exception 'Invalid word';end if;
       s:=jsonb_build_object('turn',3-seat,'words',(s->'words')||jsonb_build_array(v));
       if jsonb_array_length(s->'words')>=20 then s:=s||'{"done":"20 words linked!"}';end if;
     when 'guess','scramble','cooppuzzle' then
       if c='scramble' then
         if lower(v)=h->>'answer' then winner:=seat;x.arg:=lower(v);else s:=s||'{"hint":"Try again"}';end if;
       else
         if v!~'^[0-9]{1,4}$' then raise exception 'Number required';end if;
         i:=v::int;
         if c='guess' and i not between split_part(x.arg,' ',1)::int and split_part(x.arg,' ',2)::int then raise exception 'Out of bounds';end if;
         if i=(h->>'answer')::int then
           s:=s||jsonb_build_object('done','Solved · '||i);
           if c='guess' then winner:=seat;end if;
         elsif c='guess' then s:=s||jsonb_build_object('turn',3-seat,'hint',i||case when i<(h->>'answer')::int then ' · Go higher' else ' · Go lower' end);
         else s:=s||'{"hint":"Try adding the clues again"}';end if;
       end if;
     when 'minigolf' then
       if v!~'^[1-5]$' then raise exception 'Stroke must be 1 to 5';end if;
       i:=seat-1;k:=1-i;
       a:=abs((s->'left'->>i)::int-v::int);b:=(s->'left'->>k)::int;
       s:=jsonb_set(s,array['shots',i::text],to_jsonb((s->'shots'->>i)::int+1));
       s:=jsonb_set(s,array['left',i::text],to_jsonb(a));
       s:=s||jsonb_build_object('turn',case when b=0 then seat else 3-seat end);
       if a+b=0 then
         n:=(s->>'hole')::int+1;
         if n=4 then
           a:=(s->'shots'->>0)::int;b:=(s->'shots'->>1)::int;
           if a=b then s:=s||'{"done":"Tie"}';else winner:=case when a<b then 1 else 2 end;end if;
         else
           y:=2*n+3;s:=s||jsonb_build_object('hole',n,'turn',3-seat,'left',jsonb_build_array(y,y));
         end if;
       end if;
     else raise exception 'Unknown move';
   end case;
 end if;
 if winner is not null then s:=s||jsonb_build_object('winner',winner,'done',coalesce(s->>'done','Game over'));end if;
 if s?'done' then h:='{}';s:=s-'turn';end if;
 x.state:=s;x.secret:=h;return x;
end $$;

create function ch_internal.pack_commands(p_owner uuid,p_dest uuid,p_group boolean,p_op text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); t timestamptz:=clock_timestamp(); writable boolean; club boolean:=false;
 cutoff timestamptz; fingerprint text;
 x ch_internal.pack_cards; rule ch_internal.pack_command_rules; items jsonb;
 c text:=p_data->>'command'; a text:=p_data->>'arg'; v text:=p_data->>'result';
begin
 if u is null or p_owner is distinct from u or p_dest is null or p_group is null
   or ch_internal.cp_account_ready() is not true or p_op is null or p_op not in ('list','post','act','remove')
   or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>5000 then
   raise exception 'Unavailable' using errcode='42501';
 end if;
 cutoff:=t-interval '7 days';
 if p_group then
   if ch_internal.member(p_dest) is not true then raise exception 'Group unavailable' using errcode='42501';end if;
   select (not g.announcement_only or g.owner_id=u),exists(select from ch_internal.debate_club d where d.group_id=g.id)
    into writable,club from public.ch_groups g join public.ch_group_members m on m.group_id=g.id and m.user_id=u where g.id=p_dest;
   if not found then raise exception 'Membership required' using errcode='42501';end if;
 else
   if u=p_dest or ch_internal.can_see(p_dest) is not true or ch_internal.pair_allowed(u,p_dest) is not true
     or not ch_internal.belmont_debate_unblocked(u,p_dest)
     or not exists(select from ch_internal.friends50 f where f.a=least(u,p_dest) and f.b=greatest(u,p_dest) and f.state='accepted')
     or not exists(select from public.ch_accounts where id=p_dest and active)
     then raise exception 'Contact unavailable' using errcode='42501';end if;
   cutoff:=greatest(cutoff,ch_internal.dm_archive_cutoff());
   writable:=true;
 end if;
 if p_op in ('post','act') and writable is not true then raise exception 'Read only' using errcode='42501';end if;
 if p_op='post' then
   select * into rule from ch_internal.pack_command_rules where command=c;
   if not found or (rule.club and not club) or jsonb_typeof(p_data->'arg') is distinct from 'string'
      or (p_data?'result' and jsonb_typeof(p_data->'result')<>'string')
      or ch_internal.pack_card_validate(c,rule.rule,a,coalesce(v,'')) is not true then raise exception 'Invalid command';end if;
   perform pg_advisory_xact_lock(hashtextextended(u::text,161));
   if exists(select from ch_internal.pack_cards where sender=u and created_at>t-interval '1.3 seconds') then raise exception 'Slow down';end if;
   delete from ch_internal.pack_cards where id in (select id from ch_internal.pack_cards where created_at<t-interval '7 days' order by created_at limit 100);
   insert into ch_internal.pack_cards(sender,peer,room,command,arg,result)
    values(u,case when not p_group then p_dest end,case when p_group then p_dest end,c,a,coalesce(v,''));
 elsif p_op in ('act','remove') then
   select * into x from ch_internal.pack_cards q where q.id=(p_data->>'id')::uuid
     and q.created_at>cutoff
     and ((p_group and q.room=p_dest) or (not p_group and ((q.sender=u and q.peer=p_dest) or (q.sender=p_dest and q.peer=u))))
     and ch_internal.belmont_debate_unblocked(u,q.sender)
     and (q.guest is null or ch_internal.belmont_debate_unblocked(u,q.guest))
     and (q.guest is null or ch_internal.belmont_debate_unblocked(q.sender,q.guest))
     for update;
   if not found then raise exception 'Unavailable' using errcode='42501';end if;
   if p_op='remove' then
     if x.sender<>u then raise exception 'Author only' using errcode='42501';end if;
     delete from ch_internal.pack_cards where id=x.id;
   else
     if x.version is distinct from (p_data->>'version')::int
       or jsonb_typeof(p_data->'value') is distinct from 'string'
       or not exists(select from ch_internal.pack_command_rules r where r.command=x.command and kind in ('invite','vote'))
       then raise exception 'Refresh this card';end if;
     x:=ch_internal.pack_card_move(x,u,p_data->>'value');
     update ch_internal.pack_cards set state=x.state,secret=x.secret,guest=x.guest,arg=x.arg,version=x.version+1 where id=x.id;
   end if;
 end if;
 if p_op in ('post','act') then perform ch_internal.velocity_consume(u,'messages');end if;
 t:=clock_timestamp();
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',q.id,'author',q.sender,'dest',p_dest,'group',p_group,'guest',q.guest,
   'command',q.command,'arg',case when q.command='scramble' and q.guest is null then 'hidden' else q.arg end,
   'state',q.state,'result',q.result,'version',q.version,'created_at',q.created_at,
   'mine',case when q.command in ('rps','samepage','cooppuzzle') then
     case when u=q.sender then q.secret->'1' when u=q.guest then q.secret->'2' end
     when q.command in ('poll','moviepick','plan','checkin','thisorthat') then q.secret->u::text end
 ) order by q.created_at,q.id),'[]') into items from (
   select f.* from ch_internal.pack_cards f
   where f.created_at>cutoff and f.created_at<=t
     and ((p_group and f.room=p_dest) or (not p_group and ((f.sender=u and f.peer=p_dest) or (f.sender=p_dest and f.peer=u))))
     and (club or f.command not in ('spar','round','evidence'))
     and ch_internal.belmont_debate_unblocked(u,f.sender)
     and (f.guest is null or (ch_internal.belmont_debate_unblocked(u,f.guest) and ch_internal.belmont_debate_unblocked(f.sender,f.guest)))
     and (f.secret->>u::text) is distinct from 'pass'
   order by f.created_at desc,f.id desc limit 40
 ) q;
 -- Hash only the caller-visible projection, after access, block and retention checks.
 fingerprint:=md5(items::text);
 if p_op='list' and p_data->>'fingerprint'=fingerprint then
   return jsonb_build_object('now',t,'unchanged',true,'fingerprint',fingerprint);
 end if;
 return jsonb_build_object('now',t,'items',items,'fingerprint',fingerprint);
end $$;

create function public.pack_commands(p_owner uuid,p_dest uuid,p_group boolean,p_op text,p_data jsonb)
returns jsonb language sql set search_path='' as $$
 select ch_internal.pack_commands(p_owner,p_dest,p_group,p_op,p_data)
$$;
revoke all on function ch_internal.pack_card_validate(text,text,text,text),
 ch_internal.pack_card_move(ch_internal.pack_cards,uuid,text),
 ch_internal.pack_commands(uuid,uuid,boolean,text,jsonb),public.pack_commands(uuid,uuid,boolean,text,jsonb)
 from public,anon,authenticated;
grant execute on function ch_internal.pack_commands(uuid,uuid,boolean,text,jsonb),public.pack_commands(uuid,uuid,boolean,text,jsonb) to authenticated;
commit;

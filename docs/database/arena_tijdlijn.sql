-- Live tijdlijn met reacties. Bouwt voort op arena_joker_op_jou.sql.
-- Wat een moment inhoudt staat in supabase/functions/arena-melding: de database bewaart alleen.
begin;
-- Een moment heeft een vaste sleutel, zodat twee rondes tegelijk hem niet dubbel plaatsen.
-- Een afgekeurde goal blijft staan, met weg=true.
create table arena_private.tijdlijn(
  sleutel text primary key, gw int not null check(gw between 1 and 38),
  wanneer timestamptz not null default now(), data jsonb not null, weg boolean not null default false
);
create index tijdlijn_gw on arena_private.tijdlijn(gw,wanneer desc);
-- Eén reactie per manager per moment.
create table arena_private.reacties(
  sleutel text not null references arena_private.tijdlijn(sleutel) on delete cascade, entry text not null,
  teken text not null check(teken in('lach','huil','vuur','dood','clown','klap')),
  wanneer timestamptz not null default now(), primary key(sleutel,entry)
);
alter table arena_private.tijdlijn enable row level security;
alter table arena_private.reacties enable row level security;
revoke all on arena_private.tijdlijn,arena_private.reacties from public,anon,authenticated;

-- Lezen mag iedereen, reageren alleen een gekoppelde manager en tot de volgende deadline.
create function public.arena_tijdlijn(actie text default 'lees', ronde int default null, moment text default null, reactie text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); wie text; g int:=ronde; nu timestamptz:=clock_timestamp();
begin
  select l.entry into wie from arena_private.leden l where l.gebruiker=uid;
  if actie='reageer' then
    if wie is null then raise exception 'Alleen voor gekoppelde managers'; end if;
    select t.gw into g from arena_private.tijdlijn t where t.sleutel=moment;
    if g is null then raise exception 'Dit moment bestaat niet meer'; end if;
    if exists(select 1 from arena_private.rondes r where r.gw>g and r.deadline<=nu) then raise exception 'Deze gameweek is afgesloten'; end if;
    if reactie is null then
      delete from arena_private.reacties x where x.sleutel=moment and x.entry=wie;
    elsif reactie in('lach','huil','vuur','dood','clown','klap') then
      insert into arena_private.reacties as x(sleutel,entry,teken) values(moment,wie,reactie)
        on conflict on constraint reacties_pkey do update set teken=excluded.teken,wanneer=clock_timestamp();
    else raise exception 'Onbekende reactie'; end if;
  end if;
  if g is null then select max(t.gw) into g from arena_private.tijdlijn t; end if;
  return jsonb_build_object('nu',nu,'gw',g,'ik',wie,
    'dicht',exists(select 1 from arena_private.rondes r where r.gw>g and r.deadline<=nu),
    'weken',(select coalesce(jsonb_agg(w.gw order by w.gw desc),'[]') from (select distinct t.gw from arena_private.tijdlijn t) w),
    'momenten',(select coalesce(jsonb_agg(jsonb_build_object('s',t.sleutel,'t',t.wanneer,'d',t.data,'weg',t.weg,
        'r',(select coalesce(jsonb_agg(jsonb_build_array(x.entry,x.teken) order by x.wanneer),'[]') from arena_private.reacties x where x.sleutel=t.sleutel))
        order by t.wanneer desc,t.sleutel),'[]')
      from (select * from arena_private.tijdlijn tt where tt.gw=g order by tt.wanneer desc,tt.sleutel limit 400) t));
end $$;
revoke all on function public.arena_tijdlijn(text,int,text,text) from public;
grant execute on function public.arena_tijdlijn(text,int,text,text) to anon,authenticated;

-- Alleen voor de functie arena-melding, met het sein uit de geheime tabel.
create function public.arena_tijdlijn_dienst(sein text, ronde int, momenten jsonb default '[]')
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if sein is null or not exists(select 1 from arena_private.geheim g where g.naam='sein' and g.waarde=to_jsonb(arena_tijdlijn_dienst.sein)) then raise exception 'Geen toegang'; end if;
  /* Een bestaand moment houdt zijn tijd. */
  insert into arena_private.tijdlijn as t(sleutel,gw,wanneer,data,weg)
    select m->>'s',ronde,coalesce((m->>'t')::timestamptz,clock_timestamp()),m->'d',coalesce((m->>'weg')::boolean,false)
      from jsonb_array_elements(momenten) m
    on conflict on constraint tijdlijn_pkey do update set data=excluded.data,weg=excluded.weg
      where t.data is distinct from excluded.data or t.weg is distinct from excluded.weg;
  return jsonb_build_object(
    'momenten',(select coalesce(jsonb_agg(jsonb_build_object('s',t.sleutel,'d',t.data,'weg',t.weg)),'[]') from arena_private.tijdlijn t where t.gw=ronde),
    'reacties',(select coalesce(jsonb_agg(jsonb_build_object('s',x.sleutel,'e',x.entry,'k',x.teken,'t',x.wanneer) order by x.wanneer),'[]')
      from arena_private.reacties x join arena_private.tijdlijn t on t.sleutel=x.sleutel where t.gw=ronde));
end $$;
revoke all on function public.arena_tijdlijn_dienst(text,int,jsonb) from public,authenticated;
grant execute on function public.arena_tijdlijn_dienst(text,int,jsonb) to anon;

-- Elke minuut zolang de functie zelf zegt dat er gespeeld wordt, anders elke 5 minuten.
select cron.schedule('arena-melding','* * * * *',$klok$
  select net.http_post(url:='https://pzqplgwyhnldevydhhpd.supabase.co/functions/v1/arena-melding',body:='{}'::jsonb,timeout_milliseconds:=60000,
    headers:=jsonb_build_object('Content-Type','application/json','x-sein',(select waarde#>>'{}' from arena_private.geheim where naam='sein')))
  where extract(minute from now())::int%5=0 or exists(select 1 from arena_private.geheugen where waarde->>'live'='true')
$klok$);
-- Het logboek van de klok niet eindeloos laten groeien.
select cron.schedule('arena-opruimen','17 4 * * *',$klok$ delete from cron.job_run_details where end_time<now()-interval '7 days' $klok$);
commit;

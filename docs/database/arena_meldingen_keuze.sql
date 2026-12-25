-- Meldingen per onderdeel. Bouwt voort op arena_joker_meldingen.sql.
-- De database weet niet welke meldingen er bestaan: dat staat in supabase/functions/arena-melding.
-- Een nieuwe melding vraagt dus geen databasewijziging meer.
begin;
-- Wat iemand heeft uitgezet. Een nieuw soort melding staat zo vanzelf aan.
alter table arena_private.toestellen add column if not exists uit text[] not null default '{}';
alter table arena_private.toestellen add column if not exists getest timestamptz;
-- Elke melding heeft een eigen sleutel en gaat maar één keer de deur uit.
create table if not exists arena_private.gemeld(sleutel text primary key, wanneer timestamptz not null default now());
-- Wat de verzender tussen twee rondes onthoudt: selecties en wie er per duel voorstaat.
create table if not exists arena_private.geheugen(id int primary key default 1 check(id=1), waarde jsonb not null);
revoke all on arena_private.gemeld,arena_private.geheugen from public,anon,authenticated;

create or replace function public.arena_melding(actie text default 'lees', toestel jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); hier text:=toestel->>'adres'; sleutel jsonb; niet text[];
begin
  if uid is null or not exists(select 1 from arena_private.leden l where l.gebruiker=uid) then raise exception 'Alleen voor gekoppelde managers'; end if;
  if actie='aan' then
    /* Alleen de meldingsdiensten zelf, zodat niemand onze server naar een ander adres laat bellen. */
    if coalesce(hier,'') !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' or length(hier)>1000
      or coalesce(toestel->>'p256dh','') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(toestel->>'auth','') !~ '^[A-Za-z0-9_-]{20,30}$'
      then raise exception 'Dit toestel wordt niet ondersteund'; end if;
    /* Zonder lijst blijft de keuze staan zoals hij was. */
    if jsonb_typeof(toestel->'uit')='array' and jsonb_array_length(toestel->'uit')<=40 then
      select coalesce(array_agg(distinct x),'{}') into niet from jsonb_array_elements_text(toestel->'uit') x where x ~ '^[a-z]{2,20}$';
    end if;
    insert into arena_private.toestellen as t(adres,gebruiker,p256dh,auth,uit) values(hier,uid,toestel->>'p256dh',toestel->>'auth',coalesce(niet,'{}'))
      on conflict(adres) do update set gebruiker=excluded.gebruiker,p256dh=excluded.p256dh,auth=excluded.auth,sinds=now(),uit=coalesce(niet,t.uit);
    delete from arena_private.toestellen t where t.gebruiker=uid and t.adres not in(
      select t2.adres from arena_private.toestellen t2 where t2.gebruiker=uid order by t2.sinds desc limit 5);
  elsif actie='uit' then
    delete from arena_private.toestellen t where t.gebruiker=uid and t.adres=hier;
  elsif actie='test' then
    update arena_private.toestellen t set getest=now() where t.gebruiker=uid and t.adres=hier and (t.getest is null or t.getest<now()-interval '20 seconds');
    if not found then raise exception 'Wacht even met een nieuwe test'; end if;
    perform net.http_post(url:='https://pzqplgwyhnldevydhhpd.supabase.co/functions/v1/arena-melding',body:=jsonb_build_object('test',hier),timeout_milliseconds:=60000,
      headers:=jsonb_build_object('Content-Type','application/json','x-sein',(select g.waarde#>>'{}' from arena_private.geheim g where g.naam='sein')));
  end if;
  select g.waarde into sleutel from arena_private.geheim g where g.naam='vapid';
  return jsonb_build_object('aan',exists(select 1 from arena_private.toestellen t where t.gebruiker=uid and t.adres=hier),
    'uit',(select to_jsonb(t.uit) from arena_private.toestellen t where t.gebruiker=uid and t.adres=hier),'x',sleutel->>'x','y',sleutel->>'y');
end $$;
revoke all on function public.arena_melding(text,jsonb) from public,anon;
grant execute on function public.arena_melding(text,jsonb) to authenticated;

-- Alleen voor de functie arena-melding. Zonder het sein uit de geheime tabel doet dit niets.
create or replace function public.arena_melding_dienst(sein text, actie text, gegevens jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare nu timestamptz:=clock_timestamp(); nieuw jsonb;
begin
  if sein is null or not exists(select 1 from arena_private.geheim g where g.naam='sein' and g.waarde=to_jsonb(arena_melding_dienst.sein)) then raise exception 'Geen toegang'; end if;
  if actie='claim' then
    /* Geeft alleen de sleutels terug die nog niet verstuurd waren. */
    with n as (insert into arena_private.gemeld(sleutel) select distinct x from jsonb_array_elements_text(gegevens) x on conflict do nothing returning sleutel)
      select coalesce(jsonb_agg(n.sleutel),'[]') into nieuw from n;
    return nieuw;
  elsif actie='onthoud' then
    insert into arena_private.geheugen(id,waarde) values(1,gegevens) on conflict(id) do update set waarde=excluded.waarde;
    return 'true';
  elsif actie='weg' then
    delete from arena_private.toestellen t where t.adres in(select jsonb_array_elements_text(gegevens));
    return 'true';
  elsif actie='sleutel' then
    insert into arena_private.geheim(naam,waarde) values('vapid',gegevens) on conflict do nothing;
  end if;
  /* Eén keer per uur kijken of de volgende ronde er al is, ook als niemand de app opent. */
  if actie='lees' and extract(minute from nu)<5 then
    delete from arena_private.gemeld g where g.wanneer<nu-interval '60 days';
    if not exists(select 1 from arena_private.rondes rr where rr.deadline>nu) then
      begin perform arena_private.laad_ronde(); exception when others then null; end;
    end if;
  end if;
  return jsonb_build_object('nu',nu,'vapid',(select g.waarde from arena_private.geheim g where g.naam='vapid'),
    'geheugen',(select g.waarde from arena_private.geheugen g),
    'leden',(select jsonb_agg(l.entry) from arena_private.leden l),
    'toestellen',(select coalesce(jsonb_agg(jsonb_build_object('entry',l.entry,'adres',t.adres,'p256dh',t.p256dh,'auth',t.auth,'uit',to_jsonb(t.uit))),'[]')
      from arena_private.toestellen t join arena_private.leden l on l.gebruiker=t.gebruiker),
    'rondes',(select coalesce(jsonb_agg(jsonb_build_object('gw',r.gw,'deadline',r.deadline,'duels',r.duels,
        'stemmen',(select coalesce(jsonb_agg(jsonb_build_array(s.entry,s.paar,s.joker)),'[]') from arena_private.stemmen s where s.gw=r.gw)) order by r.gw),'[]')
      from (select * from arena_private.rondes rr order by rr.gw desc limit 2) r));
end $$;
revoke all on function public.arena_melding_dienst(text,text,jsonb) from public,authenticated;
grant execute on function public.arena_melding_dienst(text,text,jsonb) to anon;

-- Elke 5 minuten in plaats van elke 10, zodat het live duel vlot meeloopt.
select cron.schedule('arena-melding','*/5 * * * *',$klok$
  select net.http_post(url:='https://pzqplgwyhnldevydhhpd.supabase.co/functions/v1/arena-melding',body:='{}'::jsonb,timeout_milliseconds:=60000,
    headers:=jsonb_build_object('Content-Type','application/json','x-sein',(select waarde#>>'{}' from arena_private.geheim where naam='sein')))
$klok$);
commit;

-- Joker en meldingen. Bouwt voort op arena_stemmen.sql en arena_geen_eigen_duel.sql.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- De joker hoort bij een stem: gaat de stem weg, dan de joker ook. De index bewaakt één per week.
alter table arena_private.stemmen add column if not exists joker boolean not null default false;
create unique index if not exists een_joker on arena_private.stemmen(gw,entry) where joker;

create or replace function public.arena_stemmen(
  actie text default 'lees', ronde int default null, duel text default null,
  stem text default null, team text default null, aanvraag uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid(); mail text; lid arena_private.leden; r arena_private.rondes;
  wie text; sluit boolean; nu timestamptz; uit jsonb;
begin
  select lower(email) into mail from auth.users where id=uid and email_confirmed_at is not null and not coalesce(is_anonymous,false);
  if mail is null then raise exception 'Bevestig je e-mailadres'; end if;
  insert into arena_private.leden(gebruiker,entry,beheer)
    select uid,b.entry,true from arena_private.beheer b where b.email=mail on conflict do nothing;
  select * into lid from arena_private.leden where gebruiker=uid;
  if actie='aanvragen' and lid.entry is null then
    if not exists(select 1 from arena_private.rondes rr, jsonb_each(rr.duels) d
        where d.value ? team and team<>'g') or exists(select 1 from arena_private.leden l where l.entry=team)
        or exists(select 1 from arena_private.beheer b where b.entry=team)
      then raise exception 'Team niet beschikbaar'; end if;
    insert into arena_private.aanvragen(gebruiker,entry) values(uid,team)
      on conflict(gebruiker) do update set entry=excluded.entry,aangevraagd=now();
  end if;
  if lid.entry is null then
    return jsonb_build_object('aangevraagd',(select entry from arena_private.aanvragen where gebruiker=uid));
  end if;
  if actie in ('toestaan','weigeren') then
    if not lid.beheer then raise exception 'Alleen de beheerder'; end if;
    delete from arena_private.aanvragen where gebruiker=aanvraag and entry=team returning entry into wie;
    if wie is null then raise exception 'Aanvraag gewijzigd'; end if;
    if actie='toestaan' then
      insert into arena_private.leden(gebruiker,entry) values(aanvraag,wie);
      delete from arena_private.aanvragen where entry=wie;
    end if;
  end if;
  select * into r from arena_private.rondes where gw=ronde;
  if r.gw is null and ronde between 16 and 38 and not exists(
      select 1 from arena_private.rondes where deadline>clock_timestamp() or gw>=ronde) then
    perform arena_private.laad_ronde();
    select * into r from arena_private.rondes where gw=ronde;
  end if;
  if actie in ('stem','joker') then
    if r.gw is null or (duel is null and actie='stem') or (duel is not null and not(r.duels ? duel)) or
      (stem is not null and not((r.duels->duel) ? stem)) then raise exception 'Onbekend duel'; end if;
    if (r.duels->duel) ? lid.entry then raise exception 'Geen stem op je eigen duel'; end if;
    perform pg_advisory_xact_lock(hashtext(lid.entry),ronde);
    if clock_timestamp()>=r.deadline then raise exception 'Deadline verstreken'; end if;
    if actie='joker' then
      /* Eén joker per week, op een duel waarop je al stemde. Zonder duel haal je hem weg. */
      if duel is not null and not exists(select 1 from arena_private.stemmen s where s.gw=ronde and s.entry=lid.entry and s.paar=duel)
        then raise exception 'Stem eerst op dit duel'; end if;
      update arena_private.stemmen s set joker=false where s.gw=ronde and s.entry=lid.entry and s.joker;
      update arena_private.stemmen s set joker=true where s.gw=ronde and s.entry=lid.entry and s.paar=duel;
    elsif stem is null then
      delete from arena_private.stemmen where gw=ronde and entry=lid.entry and paar=duel;
    else
      insert into arena_private.stemmen(gw,paar,entry,keuze) values(ronde,duel,lid.entry,stem)
        on conflict(gw,paar,entry) do update set keuze=excluded.keuze, gewijzigd=clock_timestamp();
    end if;
  end if;
  nu:=clock_timestamp();
  uit:=jsonb_build_object('entry',lid.entry,'beheer',lid.beheer,'nu',nu,'metjoker',true,
    'rondes',(select jsonb_agg(jsonb_build_object('gw',rr.gw,'deadline',rr.deadline,'duels',rr.duels,
      'dicht',nu>=rr.deadline,'stemmen',coalesce((select jsonb_agg(jsonb_build_object(
        'entry',s.entry,'paar',s.paar,'keuze',s.keuze,'joker',s.joker)) from arena_private.stemmen s
        where s.gw=rr.gw and not ((rr.duels->s.paar) ? s.entry)
          and (s.entry=lid.entry or nu>=rr.deadline)), '[]'::jsonb)
    ) order by rr.gw desc) from arena_private.rondes rr));
  if lid.beheer then
    uit:=uit||jsonb_build_object('aanvragen',(select jsonb_agg(jsonb_build_object(
      'id',a.gebruiker,'team',a.entry,'mail',u.email)) from arena_private.aanvragen a
      join auth.users u on u.id=a.gebruiker and u.email_confirmed_at is not null));
  end if;
  return uit;
end $$;

-- Meldingen: per toestel een adres bij Apple, Google, Mozilla of Microsoft.
create table if not exists arena_private.toestellen(
  adres text primary key, gebruiker uuid not null references auth.users(id) on delete cascade,
  p256dh text not null, auth text not null, sinds timestamptz not null default now()
);
-- Elk moment gaat één keer de deur uit, ook als er twee rondes tegelijk lopen.
create table if not exists arena_private.momenten(
  soort text not null, gw int not null, verstuurd timestamptz not null default now(), primary key(soort,gw)
);
create table if not exists arena_private.geheim(naam text primary key, waarde jsonb not null);
revoke all on arena_private.toestellen,arena_private.momenten,arena_private.geheim from public,anon,authenticated;
insert into arena_private.geheim(naam,waarde)
  values('sein',to_jsonb(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''))) on conflict do nothing;
-- Wat al gespeeld is, levert geen melding achteraf op.
insert into arena_private.momenten(soort,gw)
  select x,gw from arena_private.rondes, unnest(array['stem','jokers','wrapped']) x where deadline<now() on conflict do nothing;

create or replace function public.arena_melding(actie text default 'lees', toestel jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); hier text:=toestel->>'adres'; sleutel jsonb;
begin
  if uid is null or not exists(select 1 from arena_private.leden l where l.gebruiker=uid) then raise exception 'Alleen voor gekoppelde managers'; end if;
  if actie='aan' then
    /* Alleen de meldingsdiensten zelf, zodat niemand onze server naar een ander adres laat bellen. */
    if coalesce(hier,'') !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' or length(hier)>1000
      or coalesce(toestel->>'p256dh','') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(toestel->>'auth','') !~ '^[A-Za-z0-9_-]{20,30}$'
      then raise exception 'Dit toestel wordt niet ondersteund'; end if;
    insert into arena_private.toestellen as t(adres,gebruiker,p256dh,auth) values(hier,uid,toestel->>'p256dh',toestel->>'auth')
      on conflict(adres) do update set gebruiker=excluded.gebruiker,p256dh=excluded.p256dh,auth=excluded.auth,sinds=now();
    delete from arena_private.toestellen t where t.gebruiker=uid and t.adres not in(
      select t2.adres from arena_private.toestellen t2 where t2.gebruiker=uid order by t2.sinds desc limit 5);
  elsif actie='uit' then
    delete from arena_private.toestellen t where t.gebruiker=uid and t.adres=hier;
  end if;
  select g.waarde into sleutel from arena_private.geheim g where g.naam='vapid';
  return jsonb_build_object('aan',exists(select 1 from arena_private.toestellen t where t.gebruiker=uid and t.adres=hier),
    'x',sleutel->>'x','y',sleutel->>'y');
end $$;
revoke all on function public.arena_melding(text,jsonb) from public,anon;
grant execute on function public.arena_melding(text,jsonb) to authenticated;

-- Alleen voor de functie arena-melding. Zonder het sein uit de geheime tabel doet dit niets.
create or replace function public.arena_melding_dienst(sein text, actie text, gegevens jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uit jsonb:='[]'; r arena_private.rondes%rowtype; nu timestamptz:=clock_timestamp(); uur int;
begin
  if sein is null or not exists(select 1 from arena_private.geheim g where g.naam='sein' and g.waarde=to_jsonb(arena_melding_dienst.sein)) then raise exception 'Geen toegang'; end if;
  if actie='sleutel' then
    insert into arena_private.geheim(naam,waarde) values('vapid',gegevens) on conflict do nothing;
  elsif actie='weg' then
    delete from arena_private.toestellen t where t.adres in(select jsonb_array_elements_text(gegevens));
  elsif actie='klaar' then
    /* Eén keer per uur kijken of de volgende ronde er al is, ook als niemand de app opent. */
    if extract(minute from nu)<10 and not exists(select 1 from arena_private.rondes rr where rr.deadline>nu) then
      begin perform arena_private.laad_ronde(); exception when others then null; end;
    end if;
    select * into r from arena_private.rondes rr where rr.deadline>nu and rr.deadline<=nu+interval '3 hours' order by rr.deadline limit 1;
    if r.gw is not null then
      insert into arena_private.momenten(soort,gw) values('stem',r.gw) on conflict do nothing;
      if found then
        select coalesce(jsonb_agg(jsonb_build_object('soort','stem','gw',r.gw,'open',open,'deadline',r.deadline,'adres',adres,'p256dh',p256dh,'auth',auth)),'[]') into uit from(
          select t.*,(select count(*) from jsonb_each(r.duels) d where not d.value ? l.entry
            and not exists(select 1 from arena_private.stemmen s where s.gw=r.gw and s.entry=l.entry and s.paar=d.key)) as open
          from arena_private.toestellen t join arena_private.leden l on l.gebruiker=t.gebruiker) x where open>0;
      end if;
    end if;
    select * into r from arena_private.rondes rr where rr.deadline<=nu and rr.deadline>nu-interval '2 hours' order by rr.deadline desc limit 1;
    if r.gw is not null then
      insert into arena_private.momenten(soort,gw) values('jokers',r.gw) on conflict do nothing;
      if found then
        select uit||coalesce(jsonb_agg(jsonb_build_object('soort','jokers','gw',r.gw,'jokers',(select count(*) from arena_private.stemmen s where s.gw=r.gw and s.joker),
          'adres',t.adres,'p256dh',t.p256dh,'auth',t.auth)),'[]') into uit from arena_private.toestellen t;
      end if;
    end if;
  elsif actie='wrapped' then
    insert into arena_private.momenten(soort,gw) values('wrapped',(gegevens#>>'{}')::int) on conflict do nothing;
    if found then
      select coalesce(jsonb_agg(jsonb_build_object('soort','wrapped','gw',gegevens,'adres',t.adres,'p256dh',t.p256dh,'auth',t.auth)),'[]') into uit from arena_private.toestellen t;
    end if;
  end if;
  uur:=extract(hour from nu at time zone 'Europe/Amsterdam');
  return jsonb_build_object('berichten',uit,'vapid',(select g.waarde from arena_private.geheim g where g.naam='vapid'),
    /* Wacht er nog een Wrapped? Niet 's nachts sturen. */
    'wacht',(select max(rr.gw) from arena_private.rondes rr where uur between 9 and 21 and rr.deadline between nu-interval '10 days' and nu
      and not exists(select 1 from arena_private.momenten m where m.soort='wrapped' and m.gw=rr.gw)));
end $$;
revoke all on function public.arena_melding_dienst(text,text,jsonb) from public,authenticated;
grant execute on function public.arena_melding_dienst(text,text,jsonb) to anon;

-- De klok: elke 10 minuten kijken of er iets te melden is. Het sein komt pas bij het uitvoeren uit de tabel.
select cron.schedule('arena-melding','*/10 * * * *',$klok$
  select net.http_post(url:='https://pzqplgwyhnldevydhhpd.supabase.co/functions/v1/arena-melding',body:='{}'::jsonb,timeout_milliseconds:=30000,
    headers:=jsonb_build_object('Content-Type','application/json','x-sein',(select waarde#>>'{}' from arena_private.geheim where naam='sein')))
$klok$);
commit;

-- Snelle gok per speeldag. Bouwt voort op arena_tijdlijn.sql.
-- Welke spelers er te kiezen zijn en wie er gelijk had, bepaalt supabase/functions/arena-melding: de database bewaart alleen.
begin;
-- Eén vraag per speeldag. Uitslag = de spelers met de meeste punten die dag, null zolang er gespeeld wordt.
create table arena_private.gokken(
  dag date primary key, gw int not null check(gw between 1 and 38), dicht timestamptz not null,
  opties jsonb not null check(jsonb_typeof(opties)='array' and jsonb_array_length(opties) between 2 and 6),
  uitslag jsonb check(jsonb_typeof(uitslag)='array'), punten jsonb
);
create table arena_private.gok_keuzes(
  dag date not null references arena_private.gokken(dag) on delete cascade, entry text not null,
  keuze int not null, gewijzigd timestamptz not null default now(), primary key(dag,entry)
);
alter table arena_private.gokken enable row level security;
alter table arena_private.gok_keuzes enable row level security;
revoke all on arena_private.gokken,arena_private.gok_keuzes from public,anon,authenticated;

-- Lezen mag iedereen, kiezen alleen een gekoppelde manager en tot de eerste aftrap van die dag.
-- Tot dan zie je wie er gekozen heeft, maar alleen van jezelf wat.
create function public.arena_gok(actie text default 'lees', vraag date default null, speler int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wie text; g arena_private.gokken; nu timestamptz;
begin
  select l.entry into wie from arena_private.leden l where l.gebruiker=auth.uid();
  if actie='kies' then
    if wie is null then raise exception 'Alleen voor gekoppelde managers'; end if;
    select * into g from arena_private.gokken q where q.dag=vraag for share;
    if g.dag is null then raise exception 'Deze vraag bestaat niet'; end if;
    if clock_timestamp()>=g.dicht then raise exception 'De eerste wedstrijd is begonnen'; end if;
    if speler is null then
      delete from arena_private.gok_keuzes k where k.dag=g.dag and k.entry=wie;
    else
      if not exists(select 1 from jsonb_array_elements(g.opties) o where o->'id'=to_jsonb(speler)) then raise exception 'Deze speler staat er niet bij'; end if;
      insert into arena_private.gok_keuzes as k(dag,entry,keuze) values(g.dag,wie,speler)
        on conflict on constraint gok_keuzes_pkey do update set keuze=excluded.keuze,gewijzigd=clock_timestamp();
    end if;
  end if;
  nu:=clock_timestamp();
  return jsonb_build_object('nu',nu,'ik',wie,'gokken',(select coalesce(jsonb_agg(jsonb_build_object(
      'dag',q.dag,'gw',q.gw,'dicht',q.dicht,'opties',q.opties,'uitslag',q.uitslag,'punten',q.punten,
      'keuzes',(select coalesce(jsonb_agg(jsonb_build_array(k.entry,case when nu>=q.dicht or k.entry=wie then k.keuze end) order by k.gewijzigd),'[]')
        from arena_private.gok_keuzes k where k.dag=q.dag)) order by q.dag desc),'[]') from arena_private.gokken q));
end $$;
revoke all on function public.arena_gok(text,date,int) from public;
grant execute on function public.arena_gok(text,date,int) to anon,authenticated;

-- Alleen voor de functie arena-melding, met het sein uit de geheime tabel.
-- De keuzes van een vraag liggen vast zodra hij er staat. Na het sluiten verandert alleen de uitslag nog.
create function public.arena_gok_dienst(sein text, vragen jsonb default '[]')
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if sein is null or not exists(select 1 from arena_private.geheim g where g.naam='sein' and g.waarde=to_jsonb(arena_gok_dienst.sein)) then raise exception 'Geen toegang'; end if;
  insert into arena_private.gokken as q(dag,gw,dicht,opties,uitslag,punten)
    select (v->>'dag')::date,(v->>'gw')::int,(v->>'dicht')::timestamptz,v->'opties',nullif(v->'uitslag','null'),nullif(v->'punten','null') from jsonb_array_elements(vragen) v
    on conflict on constraint gokken_pkey do update set
      dicht=case when clock_timestamp()<q.dicht then excluded.dicht else q.dicht end,uitslag=excluded.uitslag,punten=excluded.punten
      where (q.dicht,q.uitslag,q.punten) is distinct from (excluded.dicht,excluded.uitslag,excluded.punten);
  return (select coalesce(jsonb_agg(jsonb_build_object('dag',q.dag,'gw',q.gw,'dicht',q.dicht,'opties',q.opties,'uitslag',q.uitslag,'punten',q.punten,
      'keuzes',(select coalesce(jsonb_agg(jsonb_build_array(k.entry,k.keuze)),'[]') from arena_private.gok_keuzes k where k.dag=q.dag)) order by q.dag),'[]')
    from (select * from arena_private.gokken qq order by qq.dag desc limit 12) q);
end $$;
revoke all on function public.arena_gok_dienst(text,jsonb) from public,authenticated;
grant execute on function public.arena_gok_dienst(text,jsonb) to anon;
commit;

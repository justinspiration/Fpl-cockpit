-- Melding als iemand de joker op jou zet. Bouwt voort op arena_meldingen_keuze.sql.
-- Enige verschil: na de deadline krijgt de verzender ook te zien op welke uitslag iemand stemde. Ervoor blijft dat leeg.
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
        'stemmen',(select coalesce(jsonb_agg(jsonb_build_array(s.entry,s.paar,s.joker,case when r.deadline<=nu then s.keuze end)),'[]') from arena_private.stemmen s where s.gw=r.gw)) order by r.gw),'[]')
      from (select * from arena_private.rondes rr order by rr.gw desc limit 2) r));
end $$;
revoke all on function public.arena_melding_dienst(text,text,jsonb) from public,authenticated;
grant execute on function public.arena_melding_dienst(text,text,jsonb) to anon;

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
  if actie='stem' then
    if r.gw is null or not(r.duels ? duel) or duel is null or
      (stem is not null and not((r.duels->duel) ? stem)) then raise exception 'Onbekend duel'; end if;
    if (r.duels->duel) ? lid.entry then raise exception 'Geen stem op je eigen duel'; end if;
    perform pg_advisory_xact_lock(hashtext(lid.entry),ronde);
    if clock_timestamp()>=r.deadline then raise exception 'Deadline verstreken'; end if;
    if stem is null then
      delete from arena_private.stemmen where gw=ronde and entry=lid.entry and paar=duel;
    else
      insert into arena_private.stemmen(gw,paar,entry,keuze) values(ronde,duel,lid.entry,stem)
        on conflict(gw,paar,entry) do update set keuze=excluded.keuze, gewijzigd=clock_timestamp();
    end if;
  end if;
  nu:=clock_timestamp();
  uit:=jsonb_build_object('entry',lid.entry,'beheer',lid.beheer,'nu',nu,
    'rondes',(select jsonb_agg(jsonb_build_object('gw',rr.gw,'deadline',rr.deadline,'duels',rr.duels,
      'dicht',nu>=rr.deadline,'stemmen',coalesce((select jsonb_agg(jsonb_build_object(
        'entry',s.entry,'paar',s.paar,'keuze',s.keuze)) from arena_private.stemmen s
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

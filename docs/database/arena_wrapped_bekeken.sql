-- Wie heeft welke Wrapped bekeken. Bouwt voort op arena_tijdlijn.sql.
-- Alleen een gekoppelde manager wordt geteld; alleen de beheerder (Justin) kan de lijst lezen.
-- wrapped is het gameweeknummer als tekst ('19') of 'helft' voor de Wrapped van de eerste helft.
begin;
create table arena_private.wrapped_bekeken(
  wrapped text not null check(wrapped ~ '^([1-9]|[1-3][0-9]|helft)$'), entry text not null,
  eerst timestamptz not null default now(), laatst timestamptz not null default now(),
  keer int not null default 1, uit timestamptz, primary key(wrapped,entry)
);
alter table arena_private.wrapped_bekeken enable row level security;
revoke all on arena_private.wrapped_bekeken from public,anon,authenticated;

-- 'zag': open of tot het eind bekeken (klaar). 'lees': de lijst, alleen voor de beheerder.
create function public.arena_wrapped(actie text default 'zag', wrapped text default null, klaar boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare lid arena_private.leden; nu timestamptz:=clock_timestamp();
begin
  select * into lid from arena_private.leden l where l.gebruiker=auth.uid();
  if lid.entry is null then raise exception 'Alleen voor gekoppelde managers'; end if;
  if actie='zag' then
    if wrapped is null or wrapped !~ '^([1-9]|[1-3][0-9]|helft)$' or (wrapped<>'helft' and wrapped::int>38) then raise exception 'Onbekende Wrapped'; end if;
    insert into arena_private.wrapped_bekeken as b(wrapped,entry,eerst,laatst,keer,uit)
      values(arena_wrapped.wrapped,lid.entry,nu,nu,1,case when klaar then nu end)
    on conflict on constraint wrapped_bekeken_pkey do update set
      -- Twee keer openen binnen een kwartier telt als één keer; het einde halen telt niet als opnieuw openen.
      keer=b.keer+case when klaar or b.laatst>nu-interval '15 minutes' then 0 else 1 end,
      laatst=case when klaar then b.laatst else nu end,
      uit=coalesce(b.uit,case when klaar then nu end);
    return jsonb_build_object('ok',true);
  elsif actie='lees' then
    if not lid.beheer then raise exception 'Alleen de beheerder'; end if;
    return jsonb_build_object('nu',nu,'leden',(select coalesce(jsonb_agg(l.entry order by l.entry),'[]') from arena_private.leden l),
      'bekeken',(select coalesce(jsonb_object_agg(w.wrapped,w.rij),'{}') from (
        select b.wrapped,jsonb_agg(jsonb_build_object('e',b.entry,'eerst',b.eerst,'laatst',b.laatst,'keer',b.keer,'uit',b.uit) order by b.eerst) rij
        from arena_private.wrapped_bekeken b group by b.wrapped) w));
  end if;
  raise exception 'Onbekende actie';
end $$;
revoke all on function public.arena_wrapped(text,text,boolean) from public,anon;
grant execute on function public.arena_wrapped(text,text,boolean) to authenticated;
commit;

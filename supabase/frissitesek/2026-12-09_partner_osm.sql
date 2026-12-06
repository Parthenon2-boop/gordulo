-- Gördülünk – 2026-12-09: partner-igénylés OpenStreetMap-helyre is (kávézó, étterem, ami még nincs a saját jelöléseink között)
-- Az igény ilyenkor az OSM-azonosítót, nevet, fajtát és helyet tárolja; elfogadáskor a partner_elfogad hozza létre a jelölést.
-- Futtatás: npx supabase db query --remote=snjrccztjdadjmpodhpc --yes -f supabase/frissitesek/2026-12-09_partner_osm.sql
-- Többször is lefuttatható.

alter table public.partner_igenyek alter column jeloles drop not null;
alter table public.partner_igenyek add column if not exists osm text check (osm is null or osm ~ '^[nwr][0-9]{1,15}$');
alter table public.partner_igenyek add column if not exists osm_nev text check (osm_nev is null or char_length(osm_nev) <= 120);
alter table public.partner_igenyek add column if not exists osm_tipus text check (osm_tipus is null or osm_tipus in ('jatszoter','pelenkazo','szoptato','csaladbarat'));
alter table public.partner_igenyek add column if not exists lat double precision check (lat is null or lat between 45 and 49);
alter table public.partner_igenyek add column if not exists lng double precision check (lng is null or lng between 16 and 23.5);
alter table public.partner_igenyek drop constraint if exists partner_igeny_hely;
alter table public.partner_igenyek add constraint partner_igeny_hely
  check (jeloles is not null or (osm is not null and lat is not null and lng is not null));
create unique index if not exists partner_igeny_egy_osm on public.partner_igenyek (osm, user_id) where allapot = 'fuggo' and jeloles is null;

-- elfogadás: ha OSM-helyre jött az igény, előbb létrehozzuk a jelölést (szerzője az igénylő), aztán partner lesz
create or replace function public.partner_elfogad(p_igeny bigint) returns void
language plpgsql security definer set search_path = public as $$
declare i record; j uuid;
begin
  if not public.moderator_e() then raise exception 'Csak moderátor fogadhat el partnert.'; end if;
  select * into i from public.partner_igenyek where id = p_igeny for update;
  if i is null then raise exception 'Nincs ilyen igény.'; end if;
  j := i.jeloles;
  if j is null then
    -- lehet, hogy közben valaki már értékelte: ugyanolyan fajtájú saját jelölés 30 m-en belül
    select id into j from public.jelolesek
      where tipus = coalesce(i.osm_tipus, 'csaladbarat') and not rejtett
        and min_lat between i.lat - 0.0003 and i.lat + 0.0003 and min_lng between i.lng - 0.0004 and i.lng + 0.0004
      limit 1;
    if j is null then
      insert into public.jelolesek (szerzo, tipus, geom, allapot, nev, cimkek)
      values (i.user_id, coalesce(i.osm_tipus, 'csaladbarat'),
              jsonb_build_object('type', 'Point', 'coordinates', jsonb_build_array(i.lng, i.lat)),
              'y', left(coalesce(nullif(i.osm_nev, ''), i.cegnev), 80), '{}')
      returning id into j;
    end if;
    update public.partner_igenyek set jeloles = j where id = p_igeny;
  end if;
  update public.partner_igenyek set allapot = 'elfogadva' where id = p_igeny;
  update public.jelolesek set partner = true, partner_info = coalesce(partner_info, '{}'::jsonb) where id = j;
  insert into public.partner_kezelok (jeloles, user_id) values (j, i.user_id) on conflict do nothing;
end $$;
revoke execute on function public.partner_elfogad(bigint) from public, anon;
grant execute on function public.partner_elfogad(bigint) to authenticated;

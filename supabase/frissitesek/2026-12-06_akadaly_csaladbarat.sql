-- Gördülünk – 2026-12-06: családbarát helyek és ideiglenes akadályok (lejárattal)
-- Futtatás: a Supabase SQL-szerkesztőben, vagy: npx supabase db query --remote=<ref> --yes -f supabase/frissitesek/2026-12-06_akadaly_csaladbarat.sql
-- Többször is lefuttatható.

-- ============ 1. Új jelölésfajták ============
-- csaladbarat = kávézó, étterem, bolt, múzeum… (etetőszék, gyerekmenü, játszósarok)
-- akadaly     = ideiglenes akadály (elromlott lift, építkezés, autó a járdán…), lejárattal
alter table public.jelolesek drop constraint if exists jelolesek_tipus_check;
alter table public.jelolesek add constraint jelolesek_tipus_check
  check (tipus in ('pont','szakasz','jatszoter','pelenkazo','szoptato','lift','csaladbarat','akadaly'));
alter table public.kihivasok drop constraint if exists kihivasok_tipus_check;
alter table public.kihivasok add constraint kihivasok_tipus_check
  check (tipus is null or tipus in ('pont','szakasz','jatszoter','pelenkazo','szoptato','lift','csaladbarat','akadaly'));

-- ============ 2. Lejárat: az ideiglenes akadály magától eltűnik ============
-- null = állandó jelölés. Az akadálynál kötelező, legfeljebb 90 nap.
alter table public.jelolesek add column if not exists lejar timestamptz;
create index if not exists jelolesek_lejar on public.jelolesek (lejar) where lejar is not null;

create or replace function public.lejar_ellenoriz() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.tipus = 'akadaly' then
    if new.lejar is null then new.lejar := now() + interval '14 days'; end if;
    if new.lejar > now() + interval '90 days' then new.lejar := now() + interval '90 days'; end if;
  else
    new.lejar := null;
  end if;
  return new;
end $$;
drop trigger if exists lejar_ellenoriz on public.jelolesek;
create trigger lejar_ellenoriz before insert or update of lejar, tipus on public.jelolesek
  for each row execute function public.lejar_ellenoriz();

-- „Még mindig így van?”: az „Igen” meghosszabbítja az akadályt (legalább 3 nappal a mostanitól),
-- a „Már nem” a szerzőtől vagy moderátortól azonnal, másoktól a 2. ilyen jelzésnél (az utolsó „Igen” óta) lezárja.
create or replace function public.akadaly_szavazat() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j public.jelolesek;
  utolso_igen timestamptz;
  nem_db int;
begin
  select * into j from public.jelolesek where id = new.jeloles;
  if j.id is null or j.tipus <> 'akadaly' or j.lejar is null then return new; end if;
  if new.igy_van then
    update public.jelolesek set lejar = greatest(lejar, now() + interval '3 days') where id = j.id;
  else
    select max(letrehozva) into utolso_igen from public.megerositesek where jeloles = j.id and igy_van;
    select count(*) into nem_db from public.megerositesek
      where jeloles = j.id and not igy_van and letrehozva > coalesce(utolso_igen, '-infinity');
    if new.szerzo = j.szerzo or exists (select 1 from public.profiles where id = new.szerzo and moderator) or nem_db >= 2 then
      update public.jelolesek set lejar = least(lejar, now()) where id = j.id;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.akadaly_szavazat() from public, anon, authenticated;
drop trigger if exists akadaly_szavazat on public.megerositesek;
create trigger akadaly_szavazat after insert or update of igy_van on public.megerositesek
  for each row execute function public.akadaly_szavazat();

-- ============ 3. A nézet újra (a j.* a létrehozáskor rögzül, így a lejar csak így kerül bele) ============
drop view if exists public.jelolesek_osszes;
create view public.jelolesek_osszes with (security_invoker = true) as
select j.*, p.nev as szerzo_nev,
  (select round(avg(csillag)::numeric,1) from public.ertekelesek e where e.jeloles = j.id) as atlag,
  (select count(*) from public.ertekelesek e where e.jeloles = j.id) as ertekeles_db,
  (select count(*) from public.megerositesek m where m.jeloles = j.id and m.igy_van) as igy_van_db,
  (select count(*) from public.megerositesek m where m.jeloles = j.id and not m.igy_van) as mar_nem_db,
  (select count(*) from public.hozzaszolasok h where h.jeloles = j.id and not h.rejtett) as hozzaszolas_db,
  greatest(j.letrehozva, (select max(m.letrehozva) from public.megerositesek m where m.jeloles = j.id and m.igy_van)) as utoljara_megerositve,
  (select max(m.letrehozva) from public.megerositesek m where m.jeloles = j.id and not m.igy_van) as utoljara_mar_nem
from public.jelolesek j join public.profiles p on p.id = j.szerzo;
grant select on public.jelolesek_osszes to anon, authenticated;

-- ============ 4. Jelvények: a családbarát hely is „hely” ============
drop function if exists public.felhasznalo_szamok(uuid);
create or replace function public.felhasznalo_szamok(p_user uuid)
returns table (jelolesek bigint, fotok bigint, hozzaszolasok bigint, megerositesek bigint, helyek bigint, szakaszok bigint, regisztralt timestamptz,
               segitett bigint, kihivasok bigint)
language sql stable security definer set search_path = public as $$
  select (select count(*) from public.jelolesek where szerzo = p_user and not rejtett),
    (select count(foto_ut) from public.jelolesek where szerzo = p_user and not rejtett) + (select count(foto_ut) from public.hozzaszolasok where szerzo = p_user and not rejtett),
    (select count(*) from public.hozzaszolasok where szerzo = p_user and not rejtett),
    (select count(*) from public.megerositesek where szerzo = p_user) + (select count(*) from public.ertekelesek where szerzo = p_user),
    (select count(*) from public.jelolesek where szerzo = p_user and not rejtett and tipus in ('jatszoter','pelenkazo','szoptato','lift','csaladbarat')),
    (select count(*) from public.jelolesek where szerzo = p_user and not rejtett and tipus = 'szakasz'),
    (select letrehozva from public.profiles where id = p_user),
    (select count(*) from public.hasznos x join public.hozzaszolasok h on h.id = x.hozzaszolas where h.szerzo = p_user and not h.rejtett),
    (select count(*) from public.kihivasok k where k.vege < current_date + 1 and
       (select count(*) from public.jelolesek j where j.szerzo = p_user and public.kihivasba_szamit(k, j)) >= k.cel_db)
$$;
grant execute on function public.felhasznalo_szamok(uuid) to anon, authenticated;

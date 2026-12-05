-- 2026-12-05: (1) „Utoljára megerősítve” dátum, (2) a rejtett jelzőt csak moderátor állíthatja.
-- A Supabase SQL-szerkesztőjébe bemásolva többször is lefuttatható.

-- Megerősítés módosításakor (pl. „Már nem” → „Ma is így van”) frissüljön az időpont.
create or replace function public.megerosites_ido() returns trigger language plpgsql as $$
begin
  new.letrehozva := now();
  return new;
end $$;
drop trigger if exists megerosites_ido on public.megerositesek;
create trigger megerosites_ido before update on public.megerositesek for each row execute function public.megerosites_ido();

-- A nézet végére két új oszlop: utolsó „így van” megerősítés és utolsó „már nem” jelzés.
create or replace view public.jelolesek_osszes with (security_invoker = true) as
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

-- Biztonsági javítás: a szerző nem veheti le a moderátor elrejtését (és nem is rejtheti el magát vele).
create or replace function public.rejtett_ved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.rejtett is distinct from old.rejtett and not public.moderator_e()
     and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'A rejtett jelzőt csak moderátor módosíthatja';
  end if;
  return new;
end $$;
drop trigger if exists rejtett_ved on public.jelolesek;
create trigger rejtett_ved before update on public.jelolesek for each row execute function public.rejtett_ved();
drop trigger if exists rejtett_ved on public.hozzaszolasok;
create trigger rejtett_ved before update on public.hozzaszolasok for each row execute function public.rejtett_ved();

-- Gördülünk – fejlesztési csomag: kitiltás, időzített hírek + push, napi összefoglaló, hírfordítások,
-- toplista és jelvények, partnerhelyek, Gumroad-rendelések. Többször is futtatható. (A schema.sql végén is megvan.)
-- A titkos kulcsok NEM szerepelnek itt: a meglévő push_ertesit() és vj_ertesit() függvényekből olvassuk ki őket.

-- ============ 1. Kitiltás ============
alter table public.profiles add column if not exists tiltva boolean not null default false;
alter table public.profiles add column if not exists tiltas_oka text check (tiltas_oka is null or char_length(tiltas_oka) <= 300);

create or replace function public.tiltott_e() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select tiltva from public.profiles where id = auth.uid()), false)
$$;
grant execute on function public.tiltott_e() to anon, authenticated;

-- a kitiltott felhasználó nem hozhat létre és nem módosíthat semmit (olvasni tud); a moderátorra nem vonatkozik
drop policy if exists jel_uj on public.jelolesek;
create policy jel_uj on public.jelolesek for insert to authenticated with check (szerzo = auth.uid() and not rejtett and not public.tiltott_e());
drop policy if exists jel_modosit on public.jelolesek;
create policy jel_modosit on public.jelolesek for update to authenticated
  using ((szerzo = auth.uid() and not public.tiltott_e()) or public.moderator_e()) with check ((szerzo = auth.uid() and not public.tiltott_e()) or public.moderator_e());
drop policy if exists ert_ir on public.ertekelesek;
create policy ert_ir on public.ertekelesek for insert to authenticated with check (szerzo = auth.uid() and not public.tiltott_e());
drop policy if exists ert_mod on public.ertekelesek;
create policy ert_mod on public.ertekelesek for update to authenticated using (szerzo = auth.uid() and not public.tiltott_e()) with check (szerzo = auth.uid());
drop policy if exists meg_ir on public.megerositesek;
create policy meg_ir on public.megerositesek for insert to authenticated with check (szerzo = auth.uid() and not public.tiltott_e());
drop policy if exists meg_mod on public.megerositesek;
create policy meg_mod on public.megerositesek for update to authenticated using (szerzo = auth.uid() and not public.tiltott_e()) with check (szerzo = auth.uid());
drop policy if exists hsz_uj on public.hozzaszolasok;
create policy hsz_uj on public.hozzaszolasok for insert to authenticated with check (szerzo = auth.uid() and not rejtett and not public.tiltott_e());
drop policy if exists hsz_mod on public.hozzaszolasok;
create policy hsz_mod on public.hozzaszolasok for update to authenticated
  using ((szerzo = auth.uid() and not public.tiltott_e()) or public.moderator_e()) with check ((szerzo = auth.uid() and not public.tiltott_e()) or public.moderator_e());
drop policy if exists jel2_uj on public.jelentesek;
create policy jel2_uj on public.jelentesek for insert to authenticated with check (szerzo = auth.uid() and not lezarva and not public.tiltott_e());

create or replace function public.admin_tiltas(p_id uuid, p_ertek boolean, p_ok text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.moderator_e() then raise exception 'csak moderátor' using errcode = '42501'; end if;
  if p_id = auth.uid() then raise exception 'Saját magadat nem tilthatod ki.'; end if;
  if p_ertek and (select moderator from public.profiles where id = p_id) then raise exception 'Moderátort nem lehet kitiltani – előbb vedd el az admin jogát.'; end if;
  update public.profiles set tiltva = p_ertek, tiltas_oka = case when p_ertek then left(p_ok, 300) end where id = p_id;
  if not found then raise exception 'nincs ilyen felhasználó'; end if;
end $$;
revoke execute on function public.admin_tiltas(uuid, boolean, text) from public, anon;
grant execute on function public.admin_tiltas(uuid, boolean, text) to authenticated;

-- a felhasználólista a tiltást is mutatja (új oszlop → a függvényt újra kell létrehozni)
drop function if exists public.admin_felhasznalok();
create function public.admin_felhasznalok()
returns table (
  id uuid, email text, nev text, moderator boolean, avatar text,
  regisztralt timestamptz, megerositve timestamptz, utolso_belepes timestamptz,
  jelolesek bigint, hozzaszolasok bigint, utolso_aktivitas timestamptz, tiltva boolean, tiltas_oka text
)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.moderator_e() then raise exception 'csak moderátor' using errcode = '42501'; end if;
  return query
  select u.id, u.email::text, p.nev, coalesce(p.moderator, false), p.avatar,
    u.created_at, u.email_confirmed_at, u.last_sign_in_at,
    (select count(*) from public.jelolesek j where j.szerzo = u.id),
    (select count(*) from public.hozzaszolasok h where h.szerzo = u.id),
    greatest(u.last_sign_in_at,
      (select max(j.modositva) from public.jelolesek j where j.szerzo = u.id),
      (select max(h.letrehozva) from public.hozzaszolasok h where h.szerzo = u.id),
      (select max(m.letrehozva) from public.megerositesek m where m.szerzo = u.id),
      (select max(e.letrehozva) from public.ertekelesek e where e.szerzo = u.id)),
    coalesce(p.tiltva, false), p.tiltas_oka
  from auth.users u left join public.profiles p on p.id = u.id
  order by u.created_at desc;
end $$;
revoke execute on function public.admin_felhasznalok() from public, anon;
grant execute on function public.admin_felhasznalok() to authenticated;

-- ============ 2. Hírek: időzítés, értesítés megjelenéskor, fordítások ============
alter table public.bejegyzesek add column if not exists idozitve timestamptz;          -- null = azonnal, amikor „Megjelent”
alter table public.bejegyzesek add column if not exists ertesites boolean not null default false;   -- push megjelenéskor
alter table public.bejegyzesek add column if not exists ertesitve timestamptz;           -- mikor ment ki a push
alter table public.bejegyzesek add column if not exists forditasok jsonb not null default '{}'::jsonb;   -- {"en": {"cim","kivonat","szoveg"}, …}

drop policy if exists bej_olvas on public.bejegyzesek;
create policy bej_olvas on public.bejegyzesek for select using ((megjelent and (idozitve is null or idozitve <= now())) or public.moderator_e());

create or replace function public.tartalom_frissitve() returns trigger language plpgsql as $$
begin
  new.frissitve := now();
  if tg_table_name = 'bejegyzesek' and new.megjelent then
    if new.idozitve is not null then new.megjelenes := new.idozitve;
    elsif new.megjelenes is null then new.megjelenes := now(); end if;
  end if;
  return new;
end $$;

-- ============ 3. Partnerhelyek („Bababarát partner”), csak moderátor állíthatja ============
alter table public.jelolesek add column if not exists partner boolean not null default false;
alter table public.jelolesek add column if not exists partner_info jsonb;   -- {"leiras","link","logo","kedvezmeny"}

create or replace function public.rejtett_ved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.moderator_e() then
    if tg_op = 'UPDATE' and new.rejtett is distinct from old.rejtett then raise exception 'A rejtett jelzőt csak moderátor módosíthatja'; end if;
    if tg_table_name = 'jelolesek' then
      if tg_op = 'INSERT' and (new.partner or new.partner_info is not null) then raise exception 'Partnert csak moderátor jelölhet ki'; end if;
      if tg_op = 'UPDATE' and (new.partner is distinct from old.partner or new.partner_info is distinct from old.partner_info) then
        raise exception 'Partnert csak moderátor jelölhet ki'; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists rejtett_ved on public.jelolesek;
create trigger rejtett_ved before insert or update on public.jelolesek for each row execute function public.rejtett_ved();

-- a nézet a j.* oszlopait a létrehozáskor rögzíti, ezért újra kell létrehozni, hogy a partner mezők is benne legyenek
-- (törölni kell előbb: az új oszlopok a régiek közé kerülnek, ezt a create or replace nem engedi)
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

-- ============ 4. Toplista és jelvények (nyilvános: a nevek és a jelölések amúgy is látszanak) ============
-- pontok: jelölés 10, fotó +5, hozzászólás 2, értékelés 1, megerősítés 1
create or replace function public.toplista(p_napok int default 30, p_db int default 20)
returns table (user_id uuid, nev text, avatar text, jelolesek bigint, fotok bigint, hozzaszolasok bigint, megerositesek bigint, pont bigint)
language sql stable security definer set search_path = public as $$
  with tol as (select now() - make_interval(days => least(greatest(p_napok, 1), 3650)) t),
  j as (select szerzo u, count(*) db, count(foto_ut) foto from public.jelolesek, tol where not rejtett and letrehozva >= tol.t group by szerzo),
  h as (select szerzo u, count(*) db from public.hozzaszolasok, tol where not rejtett and letrehozva >= tol.t group by szerzo),
  m as (select szerzo u, count(*) db from (select szerzo, letrehozva from public.megerositesek union all select szerzo, letrehozva from public.ertekelesek) x, tol where letrehozva >= tol.t group by szerzo)
  select p.id, p.nev, p.avatar, coalesce(j.db, 0), coalesce(j.foto, 0), coalesce(h.db, 0), coalesce(m.db, 0),
    coalesce(j.db, 0) * 10 + coalesce(j.foto, 0) * 5 + coalesce(h.db, 0) * 2 + coalesce(m.db, 0) as pont
  from public.profiles p left join j on j.u = p.id left join h on h.u = p.id left join m on m.u = p.id
  where not p.tiltva and (j.db is not null or h.db is not null or m.db is not null)
  order by pont desc, p.letrehozva
  limit least(greatest(p_db, 1), 100)
$$;
grant execute on function public.toplista(int, int) to anon, authenticated;

-- egy felhasználó összesített számai (a jelvényekhez)
create or replace function public.felhasznalo_szamok(p_user uuid)
returns table (jelolesek bigint, fotok bigint, hozzaszolasok bigint, megerositesek bigint, helyek bigint, szakaszok bigint, regisztralt timestamptz)
language sql stable security definer set search_path = public as $$
  select (select count(*) from public.jelolesek where szerzo = p_user and not rejtett),
    (select count(foto_ut) from public.jelolesek where szerzo = p_user and not rejtett),
    (select count(*) from public.hozzaszolasok where szerzo = p_user and not rejtett),
    (select count(*) from public.megerositesek where szerzo = p_user) + (select count(*) from public.ertekelesek where szerzo = p_user),
    (select count(*) from public.jelolesek where szerzo = p_user and not rejtett and tipus in ('jatszoter','pelenkazo','szoptato','lift')),
    (select count(*) from public.jelolesek where szerzo = p_user and not rejtett and tipus = 'szakasz'),
    (select letrehozva from public.profiles where id = p_user)
$$;
grant execute on function public.felhasznalo_szamok(uuid) to anon, authenticated;

-- ============ 5. Webshop: Gumroad-rendelések (a korlevel melletti gumroad függvény tölti fel az API-ból) ============
alter table public.termekek add column if not exists gumroad text;   -- a Gumroad-termék rövid linkje (pl. abcde) vagy azonosítója
create table if not exists public.rendelesek (
  id text primary key,                         -- Gumroad sale_id
  termek_id bigint references public.termekek(id) on delete set null,
  termek_nev text,
  email text,
  nev text,
  cim jsonb,                                   -- szállítási cím (fizikai terméknél)
  valtozat text,
  mennyiseg integer not null default 1,
  osszeg integer,                              -- a legkisebb pénzegységben (cent / fillér), ahogy a Gumroad adja
  penznem text,
  allapot text not null default 'uj' check (allapot in ('uj','feladva','kesz','visszaterites')),
  megjegyzes text,
  letrehozva timestamptz not null,
  frissitve timestamptz not null default now()
);
alter table public.rendelesek enable row level security;
drop policy if exists rend_admin on public.rendelesek;
create policy rend_admin on public.rendelesek for all to authenticated using (public.moderator_e()) with check (public.moderator_e());
revoke all on public.rendelesek from anon, authenticated;
grant select, update (allapot, megjegyzes) on public.rendelesek to authenticated;

-- ============ 6. Napi összefoglaló és időzített értesítések (pg_cron) ============
create extension if not exists pg_net with schema extensions;

-- a meglévő titkok kiolvasása a telepített függvényekből (így nem kell ide beírni őket)
create or replace function public._titok(p_fv text, p_kulcs text) returns text
language sql stable security definer set search_path = public, pg_catalog as $$
  select substring(prosrc from '''' || p_kulcs || ''',\s*''([^'']+)''') from pg_proc where proname = p_fv and pronamespace = 'public'::regnamespace limit 1
$$;
revoke execute on function public._titok(text, text) from public, anon, authenticated;

-- megjelent, értesítést kérő hírek: push mindenkinek, aki a hírekre feliratkozott (supabase/functions/korlevel, mod 'hir')
create or replace function public.idozitett_ertesitesek() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare r record; t text := public._titok('push_ertesit', 'x-titok');
begin
  for r in select id from public.bejegyzesek where megjelent and ertesites and ertesitve is null and coalesce(idozitve, megjelenes, now()) <= now() loop
    perform net.http_post(url := 'https://snjrccztjdadjmpodhpc.supabase.co/functions/v1/korlevel',
      body := jsonb_build_object('mod', 'hir', 'hir', r.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-titok', t));
    update public.bejegyzesek set ertesitve = now() where id = r.id;
  end loop;
end $$;
revoke execute on function public.idozitett_ertesitesek() from public, anon, authenticated;

-- reggeli összefoglaló az elmúlt 24 óráról: e-mail (a visszajelzés-értesítő Apps Scripten át) + push a moderátoroknak
create or replace function public.napi_osszefoglalo() returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  tol timestamptz := now() - interval '24 hours';
  uj_f int; aktiv int; uj_j int; uj_h int; uj_v int; nyitott_v int; nyitott_r int; uj_r int := 0; uj_rend int := 0; osszes_f int; szoveg text; rovid text;
begin
  select count(*) into uj_f from auth.users where created_at >= tol;
  select count(*) into osszes_f from auth.users;
  select count(distinct u) into aktiv from (
    select id u from auth.users where last_sign_in_at >= tol
    union select szerzo from public.jelolesek where modositva >= tol
    union select szerzo from public.hozzaszolasok where letrehozva >= tol
    union select szerzo from public.megerositesek where letrehozva >= tol
    union select szerzo from public.ertekelesek where letrehozva >= tol) x;
  select count(*) into uj_j from public.jelolesek where letrehozva >= tol;
  select count(*) into uj_h from public.hozzaszolasok where letrehozva >= tol;
  select count(*) into uj_v from public.visszajelzesek where letrehozva >= tol;
  select count(*) into nyitott_v from public.visszajelzesek where not kesz;
  select count(*) into nyitott_r from public.jelentesek where not lezarva;
  select count(*) into uj_r from public.jelentesek where letrehozva >= tol;
  select count(*) into uj_rend from public.rendelesek where allapot = 'uj';
  szoveg := format(E'📊 Gördülünk – napi összefoglaló (%s)\n\n'
    || E'👥 Felhasználók: %s új (összesen %s), %s aktív\n📍 Új jelölések: %s\n💬 Új hozzászólások: %s\n'
    || E'🚩 Jelentések: %s új, %s nyitott\n✉️ Visszajelzések: %s új, %s megválaszolatlan\n🧾 Feladásra váró rendelések: %s\n\n'
    || 'Admin: https://gordulunk.hu/admin.html',
    to_char(now() at time zone 'Europe/Budapest', 'YYYY.MM.DD.'), uj_f, osszes_f, aktiv, uj_j, uj_h, uj_r, nyitott_r, uj_v, nyitott_v, uj_rend);
  rovid := format('%s új felhasználó, %s aktív, %s jelölés, %s hozzászólás', uj_f, aktiv, uj_j, uj_h)
    || case when nyitott_r + nyitott_v + uj_rend > 0 then format(' · teendő: %s jelentés, %s visszajelzés, %s rendelés', nyitott_r, nyitott_v, uj_rend) else '' end;
  -- e-mail: a visszajelzés-értesítő Apps Script „visszajelzésként” küldi el (tipus: egyeb, oldal: napi-osszefoglalo)
  perform net.http_post(
    url := (select substring(prosrc from 'url := ''([^'']+)''') from pg_proc where proname = 'vj_ertesit' and pronamespace = 'public'::regnamespace limit 1),
    body := jsonb_build_object('titok', public._titok('vj_ertesit', 'titok'), 'id', 0, 'letrehozva', now(), 'tipus', 'egyeb',
      'uzenet', szoveg, 'email', null, 'nyelv', 'hu', 'oldal', 'napi-osszefoglalo', 'belepett', false),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  -- push a moderátorok eszközeire
  perform net.http_post(url := 'https://snjrccztjdadjmpodhpc.supabase.co/functions/v1/korlevel',
    body := jsonb_build_object('mod', 'moderatorok', 'cim', '📊 Napi összefoglaló', 'szoveg', rovid, 'url', './admin.html'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-titok', public._titok('push_ertesit', 'x-titok')));
  return szoveg;
end $$;
revoke execute on function public.napi_osszefoglalo() from public, anon, authenticated;

-- óránként behúzzuk az új Gumroad-rendeléseket (ha be van állítva a GUMROAD_TOKEN)
create or replace function public.gumroad_szinkron() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from public.termekek where gumroad is not null or link ilike '%gumroad.com/l/%') then return; end if;
  perform net.http_post(url := 'https://snjrccztjdadjmpodhpc.supabase.co/functions/v1/korlevel',
    body := jsonb_build_object('mod', 'gumroad'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-titok', public._titok('push_ertesit', 'x-titok')));
end $$;
revoke execute on function public.gumroad_szinkron() from public, anon, authenticated;

-- ütemezés: 5 percenként az időzített hírek, minden reggel 7-kor (téli idő; 6:00 UTC) az összefoglaló
create extension if not exists pg_cron;
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('gordulo-idozitett', 'gordulo-napi', 'gordulo-gumroad');
  perform cron.schedule('gordulo-gumroad', '17 * * * *', 'select public.gumroad_szinkron()');
  perform cron.schedule('gordulo-idozitett', '*/5 * * * *', 'select public.idozitett_ertesitesek()');
  perform cron.schedule('gordulo-napi', '0 6 * * *', 'select public.napi_osszefoglalo()');
end $$;

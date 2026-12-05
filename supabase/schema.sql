-- Gördülünk – adatbázis-séma (Supabase / Postgres)
-- Futtatás: Supabase > SQL Editor. Többször is futtatható.

-- ===== Profilok =====
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nev text not null default 'Névtelen' check (char_length(nev) between 1 and 40),
  moderator boolean not null default false,
  letrehozva timestamptz not null default now()
);

-- új felhasználónál automatikus profil
create or replace function public.uj_profil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, nev)
  values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'nev',''), nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1), 'Névtelen'), 40))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.uj_profil();

-- ===== Jelölések (pont vagy útszakasz) =====
create table if not exists public.jelolesek (
  id uuid primary key default gen_random_uuid(),
  szerzo uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  tipus text not null check (tipus in ('pont','szakasz','jatszoter','pelenkazo','szoptato','lift')),  -- jatszoter, pelenkazo, szoptato, lift = pontként jelölt helyek
  -- GeoJSON geometria: Point vagy LineString, [hosszúság, szélesség] sorrendben
  geom jsonb not null,
  -- befoglaló téglalap a gyors térképes lekérdezéshez
  min_lat double precision not null default 0, max_lat double precision not null default 0,
  min_lng double precision not null default 0, max_lng double precision not null default 0,
  allapot text not null check (allapot in ('g','y','r')),  -- könnyű / nehézkes / nem járható
  nev text not null check (char_length(nev) between 2 and 80),
  cimkek text[] not null default '{}',
  leiras text check (char_length(leiras) <= 1000),
  foto_ut text,                      -- fájl útja a 'fotok' tárolóban
  rejtett boolean not null default false,   -- moderátor elrejtette
  letrehozva timestamptz not null default now(),
  modositva timestamptz not null default now()
);
create index if not exists jelolesek_bbox on public.jelolesek (min_lat, max_lat, min_lng, max_lng);

-- befoglaló téglalap kiszámítása a geometriából
create or replace function public.jeloles_bbox() returns trigger language plpgsql as $$
declare k jsonb; lats double precision[]; lngs double precision[];
begin
  if new.geom->>'type' = 'Point' then
    k := jsonb_build_array(new.geom->'coordinates');
    if new.tipus = 'szakasz' then raise exception 'szakaszhoz LineString kell'; end if;
  elsif new.geom->>'type' = 'LineString' then
    k := new.geom->'coordinates';
    if new.tipus <> 'szakasz' or jsonb_array_length(k) < 2 or jsonb_array_length(k) > 200 then
      raise exception 'szakaszhoz 2–200 pontos LineString kell'; end if;
  else raise exception 'ismeretlen geometria'; end if;
  select array_agg((e->>1)::double precision), array_agg((e->>0)::double precision) into lats, lngs from jsonb_array_elements(k) e;
  new.min_lat := (select min(x) from unnest(lats) x); new.max_lat := (select max(x) from unnest(lats) x);
  new.min_lng := (select min(x) from unnest(lngs) x); new.max_lng := (select max(x) from unnest(lngs) x);
  -- Magyarország és környéke
  if new.min_lat < 45.5 or new.max_lat > 48.7 or new.min_lng < 16 or new.max_lng > 23 then
    raise exception 'a jelölés Magyarországon kívül esik'; end if;
  new.modositva := now();
  return new;
end $$;
drop trigger if exists jelolesek_bbox_trg on public.jelolesek;
create trigger jelolesek_bbox_trg before insert or update on public.jelolesek
  for each row execute function public.jeloles_bbox();

-- régebbi adatbázis frissítése (a játszótér, a pelenkázó, a szoptatóhely és a lift típus 2026-12-03-án került be)
alter table public.jelolesek drop constraint if exists jelolesek_tipus_check;
alter table public.jelolesek add constraint jelolesek_tipus_check check (tipus in ('pont','szakasz','jatszoter','pelenkazo','szoptato','lift'));

-- ===== Értékelések (1–5 csillag, felhasználónként egy) =====
create table if not exists public.ertekelesek (
  jeloles uuid references public.jelolesek(id) on delete cascade,
  szerzo uuid default auth.uid() references public.profiles(id) on delete cascade,
  csillag int not null check (csillag between 1 and 5),
  letrehozva timestamptz not null default now(),
  primary key (jeloles, szerzo)
);

-- ===== „Még mindig így van?” szavazatok =====
create table if not exists public.megerositesek (
  jeloles uuid references public.jelolesek(id) on delete cascade,
  szerzo uuid default auth.uid() references public.profiles(id) on delete cascade,
  igy_van boolean not null,
  letrehozva timestamptz not null default now(),
  primary key (jeloles, szerzo)
);

-- ===== Hozzászólások =====
create table if not exists public.hozzaszolasok (
  id uuid primary key default gen_random_uuid(),
  jeloles uuid not null references public.jelolesek(id) on delete cascade,
  szerzo uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  szoveg text not null check (char_length(szoveg) between 1 and 1000),
  rejtett boolean not null default false,
  letrehozva timestamptz not null default now()
);
create index if not exists hozzaszolasok_jeloles on public.hozzaszolasok (jeloles, letrehozva);

-- ===== Jelentések a moderátornak =====
create table if not exists public.jelentesek (
  id uuid primary key default gen_random_uuid(),
  jeloles uuid references public.jelolesek(id) on delete cascade,
  hozzaszolas uuid references public.hozzaszolasok(id) on delete cascade,
  szerzo uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  ok text not null check (char_length(ok) between 1 and 500),
  lezarva boolean not null default false,
  letrehozva timestamptz not null default now(),
  check (jeloles is not null or hozzaszolas is not null)
);

-- ===== Összesítő nézet a térképnek =====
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

-- ===== Moderátor-e a bejelentkezett felhasználó =====
create or replace function public.moderator_e() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select moderator from public.profiles where id = auth.uid()), false)
$$;

-- ===== Sorszintű jogosultságok (RLS) =====
alter table public.profiles      enable row level security;
alter table public.jelolesek     enable row level security;
alter table public.ertekelesek   enable row level security;
alter table public.megerositesek enable row level security;
alter table public.hozzaszolasok enable row level security;
alter table public.jelentesek    enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname='public'
    and tablename in ('profiles','jelolesek','ertekelesek','megerositesek','hozzaszolasok','jelentesek')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- profil: mindenki olvashatja a nevet, mindenki csak a sajátját írja (moderátor-jelzőt nem)
create policy profil_olvas on public.profiles for select using (true);
-- (a moderator oszlopot nem írhatja: csak a nev oszlopra van update-jog, lásd lent)
create policy profil_ir on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- jelölés: a nem rejtettet mindenki látja; beírni belépve lehet; módosítani/törölni a szerző vagy moderátor
create policy jel_olvas on public.jelolesek for select using (not rejtett or szerzo = auth.uid() or public.moderator_e());
create policy jel_uj on public.jelolesek for insert to authenticated with check (szerzo = auth.uid() and not rejtett);
create policy jel_modosit on public.jelolesek for update to authenticated
  using (szerzo = auth.uid() or public.moderator_e()) with check (szerzo = auth.uid() or public.moderator_e());
create policy jel_torol on public.jelolesek for delete to authenticated using (szerzo = auth.uid() or public.moderator_e());

-- értékelés, megerősítés: mindenki olvassa, mindenki a sajátját kezeli
create policy ert_olvas on public.ertekelesek for select using (true);
create policy ert_ir on public.ertekelesek for insert to authenticated with check (szerzo = auth.uid());
create policy ert_mod on public.ertekelesek for update to authenticated using (szerzo = auth.uid()) with check (szerzo = auth.uid());
create policy ert_tor on public.ertekelesek for delete to authenticated using (szerzo = auth.uid());
create policy meg_olvas on public.megerositesek for select using (true);
create policy meg_ir on public.megerositesek for insert to authenticated with check (szerzo = auth.uid());
create policy meg_mod on public.megerositesek for update to authenticated using (szerzo = auth.uid()) with check (szerzo = auth.uid());
create policy meg_tor on public.megerositesek for delete to authenticated using (szerzo = auth.uid());

-- hozzászólás
create policy hsz_olvas on public.hozzaszolasok for select using (not rejtett or szerzo = auth.uid() or public.moderator_e());
create policy hsz_uj on public.hozzaszolasok for insert to authenticated with check (szerzo = auth.uid() and not rejtett);
create policy hsz_mod on public.hozzaszolasok for update to authenticated
  using (szerzo = auth.uid() or public.moderator_e()) with check (szerzo = auth.uid() or public.moderator_e());
create policy hsz_tor on public.hozzaszolasok for delete to authenticated using (szerzo = auth.uid() or public.moderator_e());

-- jelentés: bárki (belépve) küldhet; csak a moderátor látja és zárja le
create policy jel2_uj on public.jelentesek for insert to authenticated with check (szerzo = auth.uid() and not lezarva);
create policy jel2_olvas on public.jelentesek for select to authenticated using (public.moderator_e() or szerzo = auth.uid());
create policy jel2_mod on public.jelentesek for update to authenticated using (public.moderator_e());

-- ===== Hozzáférés az API-n át =====
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.jelolesek, public.ertekelesek, public.megerositesek, public.hozzaszolasok, public.jelolesek_osszes to anon, authenticated;
grant update (nev) on public.profiles to authenticated;
grant insert, update, delete on public.jelolesek, public.ertekelesek, public.megerositesek, public.hozzaszolasok to authenticated;
grant select, insert, update on public.jelentesek to authenticated;
grant execute on function public.moderator_e() to anon, authenticated;

-- ===== Fotótár =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotok', 'fotok', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists fotok_olvas on storage.objects;
drop policy if exists fotok_feltolt on storage.objects;
drop policy if exists fotok_torol on storage.objects;
-- út: <felhasználó-id>/<fájlnév>
create policy fotok_olvas on storage.objects for select using (bucket_id = 'fotok');
create policy fotok_feltolt on storage.objects for insert to authenticated
  with check (bucket_id = 'fotok' and (storage.foldername(name))[1] = auth.uid()::text);
create policy fotok_torol on storage.objects for delete to authenticated
  using (bucket_id = 'fotok' and ((storage.foldername(name))[1] = auth.uid()::text or public.moderator_e()));

-- 2026-12-04: avatar (6 jegyű kód: háttér, bőrszín, haj, hajszín, kiegészítő, száj; lásd docs/avatar.js)
alter table public.profiles add column if not exists avatar text check (avatar is null or avatar ~ '^[0-9a-z]{6}$');
grant update (avatar) on public.profiles to authenticated;

-- 2026-12-05: bővített avatar, 8 jegyű kód (+ szakáll, póló); a régi 6 jegyű kódok is érvényesek
alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check check (avatar is null or avatar ~ '^[0-9a-z]{6}([0-9a-z]{2})?$');

-- 2026-12-05: visszajelzések (javaslat, hiba, egyéb): bárki beküldheti, csak a moderátor olvassa és zárja le
create table if not exists public.visszajelzesek (
  id bigint generated always as identity primary key,
  letrehozva timestamptz not null default now(),
  tipus text not null check (tipus in ('javaslat', 'hiba', 'egyeb')),
  uzenet text not null check (char_length(uzenet) between 3 and 3000),
  email text check (email is null or (char_length(email) <= 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  nyelv text check (char_length(nyelv) <= 5),
  oldal text check (char_length(oldal) <= 300),
  kesz boolean not null default false
);
alter table public.visszajelzesek enable row level security;
drop policy if exists vj_beir on public.visszajelzesek;
create policy vj_beir on public.visszajelzesek for insert to anon, authenticated with check (not kesz and (user_id is null or user_id = auth.uid()));
drop policy if exists vj_mod_olvas on public.visszajelzesek;
create policy vj_mod_olvas on public.visszajelzesek for select to authenticated using (public.moderator_e());
drop policy if exists vj_mod_ir on public.visszajelzesek;
create policy vj_mod_ir on public.visszajelzesek for update to authenticated using (public.moderator_e()) with check (public.moderator_e());
revoke all on public.visszajelzesek from anon, authenticated;
grant insert (tipus, uzenet, email, nyelv, oldal) on public.visszajelzesek to anon, authenticated;
grant select on public.visszajelzesek to authenticated;
grant update (kesz) on public.visszajelzesek to authenticated;


-- 2026-12-05: e-mail-értesítés új visszajelzésről (Apps Script webalkalmazás a parthenon841 fiókban, MailApp)
-- A titkos kulcs (TITOK) csak az adatbázisban és az Apps Scriptben van, a tárolóba nem kerül.
create extension if not exists pg_net with schema extensions;
create or replace function public.vj_ertesit() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://script.google.com/macros/s/AKfycby0464ZmUKsL33AD75HGDstv8HmFTjxhFmwuhVHU36U0ZHhaYV6yBP59uhKKeK6oC-Phg/exec',
    body := jsonb_build_object('titok', 'TITOK_HELYE', 'id', new.id, 'letrehozva', new.letrehozva, 'tipus', new.tipus,
      'uzenet', new.uzenet, 'email', new.email, 'nyelv', new.nyelv, 'oldal', new.oldal, 'belepett', new.user_id is not null),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  return new;
exception when others then
  return new;   -- az értesítés hibája ne akadályozza a beküldést
end $$;
revoke execute on function public.vj_ertesit() from public, anon, authenticated;
drop trigger if exists vj_ertesit on public.visszajelzesek;
create trigger vj_ertesit after insert on public.visszajelzesek for each row execute function public.vj_ertesit();

-- 2026-12-04: push-értesítés a jelölés szerzőjének (új hozzászólás, „Már nem így van”)
-- A feliratkozásokat a böngésző írja be (saját sorát kezeli); a küldést a supabase/functions/ertesit függvény végzi.
-- A titkos kulcs (TITOK) csak az adatbázisban és a függvény ERTESITO_TITOK secretjében van, a tárolóba nem kerül.
create table if not exists public.push_feliratkozasok (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  nyelv text not null default 'hu' check (nyelv in ('hu','en','de','fr','zh')),
  letrehozva timestamptz not null default now()
);
alter table public.push_feliratkozasok enable row level security;
drop policy if exists push_sajat on public.push_feliratkozasok;
create policy push_sajat on public.push_feliratkozasok for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.push_feliratkozasok from anon, authenticated;
grant select, insert, update, delete on public.push_feliratkozasok to authenticated;

create or replace function public.push_ertesit() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://snjrccztjdadjmpodhpc.supabase.co/functions/v1/ertesit',
    body := jsonb_build_object('tip', tg_argv[0], 'jeloles', new.jeloles, 'szerzo', new.szerzo),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-titok', 'TITOK_HELYE'));
  return new;
exception when others then
  return new;   -- az értesítés hibája ne akadályozza a mentést
end $$;
revoke execute on function public.push_ertesit() from public, anon, authenticated;
drop trigger if exists push_hsz on public.hozzaszolasok;
create trigger push_hsz after insert on public.hozzaszolasok for each row execute function public.push_ertesit('hsz');
drop trigger if exists push_marnem on public.megerositesek;
create trigger push_marnem after insert or update of igy_van on public.megerositesek for each row when (not new.igy_van) execute function public.push_ertesit('marnem');

-- ===== 2026-12-05: frissesség + rejtett-védelem (lásd supabase/frissitesek/) =====

-- Megerősítés módosításakor (pl. „Már nem” → „Ma is így van”) frissüljön az időpont.
create or replace function public.megerosites_ido() returns trigger language plpgsql as $$
begin
  new.letrehozva := now();
  return new;
end $$;
drop trigger if exists megerosites_ido on public.megerositesek;
create trigger megerosites_ido before update on public.megerositesek for each row execute function public.megerosites_ido();

-- Biztonsági javítás: a szerző nem veheti le a moderátor elrejtését (és nem is rejtheti el magát vele).
create or replace function public.rejtett_ved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.rejtett is distinct from old.rejtett and auth.uid() is not null and not public.moderator_e() then
    raise exception 'A rejtett jelzőt csak moderátor módosíthatja';
  end if;
  return new;
end $$;
drop trigger if exists rejtett_ved on public.jelolesek;
create trigger rejtett_ved before update on public.jelolesek for each row execute function public.rejtett_ved();
drop trigger if exists rejtett_ved on public.hozzaszolasok;
create trigger rejtett_ved before update on public.hozzaszolasok for each row execute function public.rejtett_ved();

-- ===== 2026-12-05: admin-tartalom (hírek, termékek, képtár) =====

-- ===== Bejegyzések (hírek, blog) =====
create table if not exists public.bejegyzesek (
  id bigint generated always as identity primary key,
  cim text not null check (char_length(cim) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  kivonat text not null default '' check (char_length(kivonat) <= 400),
  szoveg text not null default '' check (char_length(szoveg) <= 60000),
  borito text,                                   -- a 'tartalom' tárolóban lévő kép útja
  megjelent boolean not null default false,      -- false = vázlat, csak az admin látja
  megjelenes timestamptz,                        -- az első megjelenés ideje
  szerzo uuid default auth.uid() references public.profiles(id) on delete set null,
  letrehozva timestamptz not null default now(),
  frissitve timestamptz not null default now()
);

-- ===== Termékek (egyszerű katalógus; a vásárlás a megadott linken / e-mailben történik) =====
create table if not exists public.termekek (
  id bigint generated always as identity primary key,
  nev text not null check (char_length(nev) between 1 and 120),
  leiras text not null default '' check (char_length(leiras) <= 8000),
  ar integer check (ar is null or ar >= 0),      -- forintban; null = „érdeklődj”
  kepek text[] not null default '{}',            -- utak a 'tartalom' tárolóban, az első a fő kép
  link text check (link is null or link ~ '^(https?://|mailto:)'),
  keszleten boolean not null default true,
  megjelent boolean not null default false,
  sorrend integer not null default 0,            -- kisebb elöl
  letrehozva timestamptz not null default now(),
  frissitve timestamptz not null default now()
);

create or replace function public.tartalom_frissitve() returns trigger language plpgsql as $$
begin
  new.frissitve := now();
  if tg_table_name = 'bejegyzesek' and new.megjelent and new.megjelenes is null then new.megjelenes := now(); end if;
  return new;
end $$;
drop trigger if exists bejegyzes_frissitve on public.bejegyzesek;
create trigger bejegyzes_frissitve before insert or update on public.bejegyzesek for each row execute function public.tartalom_frissitve();
drop trigger if exists termek_frissitve on public.termekek;
create trigger termek_frissitve before insert or update on public.termekek for each row execute function public.tartalom_frissitve();

alter table public.bejegyzesek enable row level security;
alter table public.termekek    enable row level security;
drop policy if exists bej_olvas on public.bejegyzesek;
drop policy if exists bej_admin on public.bejegyzesek;
drop policy if exists ter_olvas on public.termekek;
drop policy if exists ter_admin on public.termekek;
create policy bej_olvas on public.bejegyzesek for select using (megjelent or public.moderator_e());
create policy bej_admin on public.bejegyzesek for all to authenticated using (public.moderator_e()) with check (public.moderator_e());
create policy ter_olvas on public.termekek for select using (megjelent or public.moderator_e());
create policy ter_admin on public.termekek for all to authenticated using (public.moderator_e()) with check (public.moderator_e());
grant select on public.bejegyzesek, public.termekek to anon, authenticated;
grant insert, update, delete on public.bejegyzesek, public.termekek to authenticated;

-- ===== Képtár (nyilvánosan olvasható, csak admin tölthet fel / törölhet) =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tartalom', 'tartalom', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 8388608, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists tartalom_olvas on storage.objects;
drop policy if exists tartalom_feltolt on storage.objects;
drop policy if exists tartalom_modosit on storage.objects;
drop policy if exists tartalom_torol on storage.objects;
create policy tartalom_olvas on storage.objects for select using (bucket_id = 'tartalom');
create policy tartalom_feltolt on storage.objects for insert to authenticated with check (bucket_id = 'tartalom' and public.moderator_e());
create policy tartalom_modosit on storage.objects for update to authenticated using (bucket_id = 'tartalom' and public.moderator_e());
create policy tartalom_torol on storage.objects for delete to authenticated using (bucket_id = 'tartalom' and public.moderator_e());

-- ===== 2026-12-05: push-körlevél (supabase/functions/korlevel) =====
-- a felhasználó kérheti-e a híreket is (a Beállításokban kapcsolható ki/be)
alter table public.push_feliratkozasok add column if not exists hirek boolean not null default true;

-- kiküldött körlevelek naplója (csak az admin látja; a függvény írja)
create table if not exists public.korlevelek (
  id bigint generated always as identity primary key,
  cim text not null,
  szoveg text not null,
  url text,
  kuldve integer not null default 0,
  sikertelen integer not null default 0,
  kuldo uuid references public.profiles(id) on delete set null,
  letrehozva timestamptz not null default now()
);
alter table public.korlevelek enable row level security;
drop policy if exists korlevel_olvas on public.korlevelek;
create policy korlevel_olvas on public.korlevelek for select to authenticated using (public.moderator_e());
revoke all on public.korlevelek from anon, authenticated;
grant select on public.korlevelek to authenticated;

-- ===== 2026-12-05: válasz a visszajelzésekre =====
alter table public.visszajelzesek add column if not exists valasz text check (valasz is null or char_length(valasz) <= 3000);
alter table public.visszajelzesek add column if not exists valasz_ido timestamptz;
alter table public.visszajelzesek add column if not exists valasz_olvasva boolean not null default false;

-- a beküldő látja a saját üzeneteit és a válaszokat
drop policy if exists vj_sajat_olvas on public.visszajelzesek;
create policy vj_sajat_olvas on public.visszajelzesek for select to authenticated using (user_id = auth.uid());
-- írni továbbra is csak a moderátor írhat (vj_mod_ir)
grant update (kesz, valasz, valasz_ido, valasz_olvasva) on public.visszajelzesek to authenticated;

-- a beküldő „elolvasta” jelzése (csak a saját soraira, csak ezt az egy mezőt)
create or replace function public.vj_olvasva() returns void
language sql security definer set search_path = public as $$
  update public.visszajelzesek set valasz_olvasva = true where user_id = auth.uid() and valasz is not null and not valasz_olvasva
$$;
revoke execute on function public.vj_olvasva() from public, anon;
grant execute on function public.vj_olvasva() to authenticated;

-- ===== 2026-12-05: felhasználók listája az adminnak =====
create or replace function public.admin_felhasznalok()
returns table (
  id uuid, email text, nev text, moderator boolean, avatar text,
  regisztralt timestamptz, megerositve timestamptz, utolso_belepes timestamptz,
  jelolesek bigint, hozzaszolasok bigint, utolso_aktivitas timestamptz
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
      (select max(e.letrehozva) from public.ertekelesek e where e.szerzo = u.id))
  from auth.users u left join public.profiles p on p.id = u.id
  order by u.created_at desc;
end $$;
revoke execute on function public.admin_felhasznalok() from public, anon;
grant execute on function public.admin_felhasznalok() to authenticated;

-- ===== Aktivitásnapló: ki mit csinált (regisztráció, jelölés, hozzászólás, értékelés, megerősítés, visszajelzés) =====
-- p_user: csak egy felhasználóé (null = mindenkié); p_napok: hány napra visszamenőleg
create or replace function public.admin_aktivitas(p_napok int default 30, p_user uuid default null)
returns table (ido timestamptz, tipus text, user_id uuid, nev text, szoveg text, jeloles uuid)
language plpgsql stable security definer set search_path = public, auth as $$
declare tol timestamptz := now() - make_interval(days => least(greatest(p_napok, 1), 365));
begin
  if not public.moderator_e() then raise exception 'csak moderátor' using errcode = '42501'; end if;
  return query
  select * from (
    select u.created_at, 'regisztracio'::text, u.id, p.nev, u.email::text, null::uuid
      from auth.users u left join public.profiles p on p.id = u.id where u.created_at >= tol
    union all
    select u.last_sign_in_at, 'belepes', u.id, p.nev, null, null
      from auth.users u left join public.profiles p on p.id = u.id where u.last_sign_in_at >= tol
    union all
    select j.letrehozva, 'jeloles', j.szerzo, p.nev, j.nev, j.id
      from public.jelolesek j left join public.profiles p on p.id = j.szerzo where j.letrehozva >= tol
    union all
    select j.modositva, 'jeloles_mod', j.szerzo, p.nev, j.nev, j.id
      from public.jelolesek j left join public.profiles p on p.id = j.szerzo where j.modositva >= tol and j.modositva > j.letrehozva + interval '1 minute'
    union all
    select h.letrehozva, 'hozzaszolas', h.szerzo, p.nev, left(h.szoveg, 140) || ' — ' || j.nev, h.jeloles
      from public.hozzaszolasok h join public.jelolesek j on j.id = h.jeloles left join public.profiles p on p.id = h.szerzo where h.letrehozva >= tol
    union all
    select e.letrehozva, 'ertekeles', e.szerzo, p.nev, e.csillag || '★ — ' || j.nev, e.jeloles
      from public.ertekelesek e join public.jelolesek j on j.id = e.jeloles left join public.profiles p on p.id = e.szerzo where e.letrehozva >= tol
    union all
    select m.letrehozva, case when m.igy_van then 'igy_van' else 'mar_nem' end, m.szerzo, p.nev, j.nev, m.jeloles
      from public.megerositesek m join public.jelolesek j on j.id = m.jeloles left join public.profiles p on p.id = m.szerzo where m.letrehozva >= tol
    union all
    select v.letrehozva, 'visszajelzes', v.user_id, p.nev, left(v.uzenet, 140), null
      from public.visszajelzesek v left join public.profiles p on p.id = v.user_id where v.letrehozva >= tol
  ) x(ido, tipus, user_id, nev, szoveg, jeloles)
  where p_user is null or x.user_id = p_user
  order by x.ido desc
  limit 1000;
end $$;
revoke execute on function public.admin_aktivitas(int, uuid) from public, anon;
grant execute on function public.admin_aktivitas(int, uuid) to authenticated;

-- ===== Admin (moderátor) jog adása / elvétele – csak moderátor teheti, magától nem veheti el =====
create or replace function public.admin_moderator(p_id uuid, p_ertek boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.moderator_e() then raise exception 'csak moderátor' using errcode = '42501'; end if;
  if p_id = auth.uid() and not p_ertek then raise exception 'A saját admin jogodat nem veheted el.'; end if;
  update public.profiles set moderator = p_ertek where id = p_id;
  if not found then raise exception 'nincs ilyen felhasználó'; end if;
end $$;
revoke execute on function public.admin_moderator(uuid, boolean) from public, anon;
grant execute on function public.admin_moderator(uuid, boolean) to authenticated;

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

-- ===== 2026-12-05: fejlesztési csomag (lásd supabase/frissitesek/2026-12-05_fejlesztesek.sql) =====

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

-- ===== 2026-12-05: Stripe (lásd supabase/frissitesek/2026-12-05_stripe.sql) =====
create or replace function public.gumroad_szinkron() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from public.termekek
                 where gumroad is not null or link ilike '%gumroad.com/l/%' or link ilike '%buy.stripe.com/%') then return; end if;
  perform net.http_post(url := 'https://snjrccztjdadjmpodhpc.supabase.co/functions/v1/korlevel',
    body := jsonb_build_object('mod', 'bolt'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-titok', public._titok('push_ertesit', 'x-titok')));
end $$;
revoke execute on function public.gumroad_szinkron() from public, anon, authenticated;
comment on column public.rendelesek.id is 'Stripe Checkout-munkamenet (cs_…) vagy Gumroad sale_id';

-- ===== 2026-12-05: service_role jogai (lásd supabase/frissitesek/2026-12-05_service_role_jogok.sql) =====
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
-- a jövőben létrehozott táblákra is
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- ===== 2026-12-05: közösségi és admin csomag (lásd supabase/frissitesek/2026-12-05_kozosseg.sql) =====

-- ============ 1. Mentett helyek, saját listák ============
create table if not exists public.mentesek (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  jeloles uuid not null references public.jelolesek(id) on delete cascade,
  lista text not null default 'Kedvencek' check (char_length(lista) between 1 and 40),
  letrehozva timestamptz not null default now(),
  primary key (user_id, jeloles, lista)
);
alter table public.mentesek enable row level security;
drop policy if exists mentes_sajat on public.mentesek;
create policy mentes_sajat on public.mentesek for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.mentesek from anon, authenticated;
grant select, insert, update, delete on public.mentesek to authenticated;

-- ============ 2. Fotó a hozzászólásnál, „Ez segített” ============
alter table public.hozzaszolasok add column if not exists foto_ut text check (foto_ut is null or char_length(foto_ut) <= 200);

create table if not exists public.hasznos (
  hozzaszolas uuid not null references public.hozzaszolasok(id) on delete cascade,
  szerzo uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  letrehozva timestamptz not null default now(),
  primary key (hozzaszolas, szerzo)
);
alter table public.hasznos enable row level security;
drop policy if exists hasznos_olvas on public.hasznos;
drop policy if exists hasznos_ir on public.hasznos;
drop policy if exists hasznos_torol on public.hasznos;
create policy hasznos_olvas on public.hasznos for select using (true);
-- a saját hozzászólásodat nem jelölheted hasznosnak
create policy hasznos_ir on public.hasznos for insert to authenticated with check (
  szerzo = auth.uid() and not public.tiltott_e()
  and not exists (select 1 from public.hozzaszolasok h where h.id = hozzaszolas and h.szerzo = auth.uid()));
create policy hasznos_torol on public.hasznos for delete to authenticated using (szerzo = auth.uid());
revoke all on public.hasznos from anon, authenticated;
grant select on public.hasznos to anon, authenticated;
grant insert, delete on public.hasznos to authenticated;

-- ============ 3. Heti kihívás ============
create table if not exists public.kihivasok (
  id bigint generated always as identity primary key,
  cim text not null check (char_length(cim) between 2 and 100),
  leiras text not null default '' check (char_length(leiras) <= 1000),
  tipus text check (tipus is null or tipus in ('pont','szakasz','jatszoter','pelenkazo','szoptato','lift')),  -- null = bármilyen jelölés
  kozep_lat double precision, kozep_lng double precision, sugar_km double precision check (sugar_km is null or sugar_km > 0),
  hely_nev text check (hely_nev is null or char_length(hely_nev) <= 80),
  cel_db int not null default 3 check (cel_db between 1 and 100),
  kezd date not null, vege date not null check (vege >= kezd),
  letrehozva timestamptz not null default now()
);
alter table public.kihivasok enable row level security;
drop policy if exists kih_olvas on public.kihivasok;
drop policy if exists kih_admin on public.kihivasok;
create policy kih_olvas on public.kihivasok for select using (true);
create policy kih_admin on public.kihivasok for all to authenticated using (public.moderator_e()) with check (public.moderator_e());
revoke all on public.kihivasok from anon, authenticated;
grant select on public.kihivasok to anon, authenticated;
grant insert, update, delete on public.kihivasok to authenticated;

-- egy jelölés beleszámít-e egy kihívásba
create or replace function public.kihivasba_szamit(k public.kihivasok, j public.jelolesek) returns boolean
language sql immutable as $$
  select not j.rejtett
    and j.letrehozva >= k.kezd::timestamptz and j.letrehozva < (k.vege + 1)::timestamptz
    and (k.tipus is null or j.tipus = k.tipus)
    and (k.sugar_km is null or k.kozep_lat is null or
         6371 * 2 * asin(sqrt(power(sin(radians(((j.min_lat + j.max_lat) / 2 - k.kozep_lat) / 2)), 2)
           + cos(radians(k.kozep_lat)) * cos(radians((j.min_lat + j.max_lat) / 2))
           * power(sin(radians(((j.min_lng + j.max_lng) / 2 - k.kozep_lng) / 2)), 2))) <= k.sugar_km)
$$;

-- a mostani (vagy legutóbbi) kihívás állása: saját darabszám, résztvevők, teljesítők
create or replace function public.kihivas_allas(p_user uuid default null)
returns table (id bigint, cim text, leiras text, tipus text, hely_nev text, cel_db int, kezd date, vege date,
               sajat bigint, resztvevok bigint, teljesitok bigint)
language sql stable security definer set search_path = public as $$
  with k as (select * from public.kihivasok where kezd <= current_date order by (vege >= current_date) desc, kezd desc limit 1),
  sz as (select j.szerzo, count(*) db from public.jelolesek j, k where public.kihivasba_szamit(k, j) group by j.szerzo)
  select k.id, k.cim, k.leiras, k.tipus, k.hely_nev, k.cel_db, k.kezd, k.vege,
    coalesce((select db from sz where szerzo = p_user), 0),
    (select count(*) from sz), (select count(*) from sz where db >= k.cel_db)
  from k
$$;
grant execute on function public.kihivas_allas(uuid) to anon, authenticated;

-- ============ 4. Pontok: „Ez segített” +2 a hozzászólás szerzőjének; teljesített kihívások a jelvényhez ============
drop function if exists public.toplista(int, int);
create or replace function public.toplista(p_napok int default 30, p_db int default 20)
returns table (user_id uuid, nev text, avatar text, jelolesek bigint, fotok bigint, hozzaszolasok bigint, megerositesek bigint, segitett bigint, pont bigint)
language sql stable security definer set search_path = public as $$
  with tol as (select now() - make_interval(days => least(greatest(p_napok, 1), 3650)) t),
  j as (select szerzo u, count(*) db, count(foto_ut) foto from public.jelolesek, tol where not rejtett and letrehozva >= tol.t group by szerzo),
  h as (select szerzo u, count(*) db, count(foto_ut) foto from public.hozzaszolasok, tol where not rejtett and letrehozva >= tol.t group by szerzo),
  m as (select szerzo u, count(*) db from (select szerzo, letrehozva from public.megerositesek union all select szerzo, letrehozva from public.ertekelesek) x, tol where letrehozva >= tol.t group by szerzo),
  s as (select hz.szerzo u, count(*) db from public.hasznos x join public.hozzaszolasok hz on hz.id = x.hozzaszolas, tol where not hz.rejtett and x.letrehozva >= tol.t group by hz.szerzo)
  select p.id, p.nev, p.avatar, coalesce(j.db, 0), coalesce(j.foto, 0) + coalesce(h.foto, 0), coalesce(h.db, 0), coalesce(m.db, 0), coalesce(s.db, 0),
    coalesce(j.db, 0) * 10 + coalesce(j.foto, 0) * 5 + coalesce(h.db, 0) * 2 + coalesce(h.foto, 0) * 5 + coalesce(m.db, 0) + coalesce(s.db, 0) * 2 as pont
  from public.profiles p left join j on j.u = p.id left join h on h.u = p.id left join m on m.u = p.id left join s on s.u = p.id
  where not p.tiltva and (j.db is not null or h.db is not null or m.db is not null or s.db is not null)
  order by pont desc, p.letrehozva
  limit least(greatest(p_db, 1), 100)
$$;
grant execute on function public.toplista(int, int) to anon, authenticated;

drop function if exists public.felhasznalo_szamok(uuid);
create or replace function public.felhasznalo_szamok(p_user uuid)
returns table (jelolesek bigint, fotok bigint, hozzaszolasok bigint, megerositesek bigint, helyek bigint, szakaszok bigint, regisztralt timestamptz,
               segitett bigint, kihivasok bigint)
language sql stable security definer set search_path = public as $$
  select (select count(*) from public.jelolesek where szerzo = p_user and not rejtett),
    (select count(foto_ut) from public.jelolesek where szerzo = p_user and not rejtett) + (select count(foto_ut) from public.hozzaszolasok where szerzo = p_user and not rejtett),
    (select count(*) from public.hozzaszolasok where szerzo = p_user and not rejtett),
    (select count(*) from public.megerositesek where szerzo = p_user) + (select count(*) from public.ertekelesek where szerzo = p_user),
    (select count(*) from public.jelolesek where szerzo = p_user and not rejtett and tipus in ('jatszoter','pelenkazo','szoptato','lift')),
    (select count(*) from public.jelolesek where szerzo = p_user and not rejtett and tipus = 'szakasz'),
    (select letrehozva from public.profiles where id = p_user),
    (select count(*) from public.hasznos x join public.hozzaszolasok h on h.id = x.hozzaszolas where h.szerzo = p_user and not h.rejtett),
    (select count(*) from public.kihivasok k where k.vege < current_date + 1 and
       (select count(*) from public.jelolesek j where j.szerzo = p_user and public.kihivasba_szamit(k, j)) >= k.cel_db)
$$;
grant execute on function public.felhasznalo_szamok(uuid) to anon, authenticated;

-- ============ 5. Névtelen elemzés: honnan jönnek, mit keresnek hiába ============
-- személyes adat nincs benne: csak a nap, a hivatkozó oldal domainje és a darabszám; a keresésnél a szöveg és a találatok száma
create table if not exists public.latogatasok (
  nap date not null default current_date,
  forras text not null check (char_length(forras) between 1 and 80),
  db int not null default 0,
  primary key (nap, forras)
);
create table if not exists public.keresesek (
  id bigint generated always as identity primary key,
  szoveg text not null check (char_length(szoveg) between 1 and 100),
  talalat int not null default 0,
  letrehozva timestamptz not null default now()
);
alter table public.latogatasok enable row level security;
alter table public.keresesek enable row level security;
drop policy if exists lat_admin on public.latogatasok;
drop policy if exists ker_admin on public.keresesek;
create policy lat_admin on public.latogatasok for select to authenticated using (public.moderator_e());
create policy ker_admin on public.keresesek for select to authenticated using (public.moderator_e());
revoke all on public.latogatasok, public.keresesek from anon, authenticated;
grant select on public.latogatasok, public.keresesek to authenticated;

create or replace function public.naplo_latogatas(p_forras text) returns void
language sql security definer set search_path = public as $$
  insert into public.latogatasok (forras, db) values (left(coalesce(nullif(trim(lower(p_forras)), ''), 'közvetlen'), 80), 1)
  on conflict (nap, forras) do update set db = latogatasok.db + 1
$$;
create or replace function public.naplo_kereses(p_szoveg text, p_talalat int) returns void
language sql security definer set search_path = public as $$
  insert into public.keresesek (szoveg, talalat)
  select left(trim(lower(p_szoveg)), 100), greatest(coalesce(p_talalat, 0), 0) where char_length(trim(coalesce(p_szoveg, ''))) between 2 and 100
$$;
grant execute on function public.naplo_latogatas(text), public.naplo_kereses(text, int) to anon, authenticated;

-- admin összesítő: látogatás-források, napi látogatás, sikertelen keresések, ritkán jelölt környékek (kb. 1×1 km-es cellák)
create or replace function public.admin_elemzes(p_napok int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tol date := current_date - least(greatest(p_napok, 1), 365);
begin
  if not public.moderator_e() then raise exception 'Ehhez admin jog kell.'; end if;
  return jsonb_build_object(
    'forrasok', coalesce((select jsonb_agg(x order by x.db desc) from (select forras, sum(db) db from public.latogatasok where nap >= tol group by forras order by 2 desc limit 30) x), '[]'),
    'napok', coalesce((select jsonb_agg(x order by x.nap) from (select nap, sum(db) db from public.latogatasok where nap >= tol group by nap) x), '[]'),
    'sikertelen', coalesce((select jsonb_agg(x order by x.db desc) from (select szoveg, count(*) db, max(letrehozva) utoljara from public.keresesek where letrehozva >= tol and talalat = 0 group by szoveg order by 2 desc limit 40) x), '[]'),
    'keresesek', (select count(*) from public.keresesek where letrehozva >= tol),
    'cellak', coalesce((select jsonb_agg(x) from (
        select round(((min_lat + max_lat) / 2 / 0.009)::numeric) * 0.009 lat, round(((min_lng + max_lng) / 2 / 0.013)::numeric) * 0.013 lng, count(*) db
        from public.jelolesek where not rejtett group by 1, 2) x), '[]'));
end $$;
grant execute on function public.admin_elemzes(int) to authenticated;
-- régi keresések törlése (fél év után), a látogatás-összesítő marad
create or replace function public.elemzes_takarit() returns void language sql security definer set search_path = public as $$
  delete from public.keresesek where letrehozva < now() - interval '180 days'
$$;
revoke execute on function public.elemzes_takarit() from public, anon, authenticated;

-- ============ 6. Moderátor-napló ============
create table if not exists public.admin_naplo (
  id bigint generated always as identity primary key,
  ki uuid references public.profiles(id) on delete set null,
  muvelet text not null,             -- pl. 'jelolesek: módosítás'
  cel text,                          -- az érintett elem azonosítója
  cel_nev text,
  reszlet jsonb,
  letrehozva timestamptz not null default now()
);
create index if not exists admin_naplo_ido on public.admin_naplo (letrehozva desc);
alter table public.admin_naplo enable row level security;
drop policy if exists naplo_olvas on public.admin_naplo;
create policy naplo_olvas on public.admin_naplo for select to authenticated using (public.moderator_e());
revoke all on public.admin_naplo from anon, authenticated;
grant select on public.admin_naplo to authenticated;

-- a moderátor műveleteit naplózza (amit más tartalmán vagy az admin táblákban csinál)
create or replace function public.naplo_ir() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb; o jsonb; valt jsonb; szerzo uuid; nev text; ido text;
begin
  if auth.uid() is null or not public.moderator_e() then return coalesce(new, old); end if;
  r := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  o := case when tg_op = 'UPDATE' then to_jsonb(old) else null end;
  szerzo := nullif(r->>'szerzo', '')::uuid;
  -- a saját tartalmát mindenki szabadon kezeli (kivéve az admin táblákat)
  if tg_table_name in ('jelolesek', 'hozzaszolasok') and szerzo = auth.uid() then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_object('regi', o->k, 'uj', r->k)) into valt
    from jsonb_object_keys(r) k where k not in ('modositva', 'frissitve', 'min_lat', 'max_lat', 'min_lng', 'max_lng', 'geom') and (o->k) is distinct from (r->k);
    if valt is null then return new; end if;
  end if;
  nev := coalesce(r->>'nev', r->>'cim', r->>'termek_nev', left(r->>'szoveg', 60), left(r->>'ok', 60));
  insert into public.admin_naplo (ki, muvelet, cel, cel_nev, reszlet)
  values (auth.uid(), tg_table_name || ': ' || case tg_op when 'INSERT' then 'új' when 'UPDATE' then 'módosítás' else 'törlés' end,
          r->>'id', nev, case when tg_op = 'UPDATE' then valt when tg_op = 'DELETE' then r - 'geom' else null end);
  return coalesce(new, old);
end $$;
revoke execute on function public.naplo_ir() from public, anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['jelolesek', 'hozzaszolasok', 'jelentesek', 'bejegyzesek', 'termekek', 'rendelesek', 'kihivasok'] loop
    execute format('drop trigger if exists naplo on public.%I', t);
    execute format('create trigger naplo after insert or update or delete on public.%I for each row execute function public.naplo_ir()', t);
  end loop;
end $$;
-- profilnál csak az admin jog és a kitiltás érdekes
drop trigger if exists naplo on public.profiles;
create trigger naplo after update of moderator, tiltva on public.profiles for each row execute function public.naplo_ir();

-- ============ 7. Gyanús tartalom: automatikus jelentés a moderátornak ============
alter table public.jelentesek alter column szerzo drop not null;
alter table public.jelentesek add column if not exists automatikus boolean not null default false;

create table if not exists public.szuro_szavak (szo text primary key check (char_length(szo) between 2 and 40));
alter table public.szuro_szavak enable row level security;
drop policy if exists szuro_admin on public.szuro_szavak;
create policy szuro_admin on public.szuro_szavak for all to authenticated using (public.moderator_e()) with check (public.moderator_e());
revoke all on public.szuro_szavak from anon, authenticated;
grant select, insert, delete on public.szuro_szavak to authenticated;
insert into public.szuro_szavak (szo) values
  ('kurva'), ('geci'), ('fasz'), ('picsa'), ('buzi'), ('cigány'), ('köcsög'), ('kibasz'), ('bazdmeg'), ('baszd'), ('anyád'), ('hülye'), ('idióta'),
  ('casino'), ('kaszinó'), ('viagra'), ('crypto'), ('bitcoin'), ('telegram'), ('whatsapp')
on conflict do nothing;

create or replace function public.gyanus_ellenoriz() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(new); sz text; okok text[] := '{}'; talalt text; linkek int; korabbi int; dupla record;
begin
  -- a két tábla mezői eltérnek, ezért jsonb-ből olvasunk
  sz := lower(concat_ws(' ', r->>'szoveg', r->>'nev', r->>'leiras'));
  select string_agg(szo, ', ') into talalt from public.szuro_szavak where sz ~ ('(^|[^[:alpha:]])' || szo);
  if talalt is not null then okok := okok || ('tiltott szó: ' || talalt); end if;
  linkek := (select count(*) from regexp_matches(sz, '(https?://|www\.|\.(hu|com|net|ru|io)\M)', 'g'));
  select (select count(*) from public.jelolesek where szerzo = new.szerzo) + (select count(*) from public.hozzaszolasok where szerzo = new.szerzo) into korabbi;
  if linkek >= 3 or (linkek >= 1 and korabbi <= 3) then okok := okok || 'link (új felhasználótól vagy sok link)'::text; end if;
  if tg_table_name = 'hozzaszolasok' and exists (select 1 from public.hozzaszolasok h where h.szerzo = new.szerzo and h.id <> new.id
       and lower(h.szoveg) = lower(r->>'szoveg') and h.letrehozva > now() - interval '1 day') then
    okok := okok || 'ugyanaz a szöveg többször'::text;
  end if;
  if tg_table_name = 'jelolesek' and r->>'tipus' <> 'szakasz' then
    select j.id, j.nev into dupla from public.jelolesek j
    where j.id <> (r->>'id')::uuid and j.tipus = r->>'tipus' and not j.rejtett
      and abs((j.min_lat + j.max_lat) / 2 - ((r->>'min_lat')::float8 + (r->>'max_lat')::float8) / 2) < 0.00025
      and abs((j.min_lng + j.max_lng) / 2 - ((r->>'min_lng')::float8 + (r->>'max_lng')::float8) / 2) < 0.00037
    limit 1;
    if found then okok := okok || ('lehetséges dupla: „' || dupla.nev || '” (kb. 25 m-en belül)'); end if;
  end if;
  if array_length(okok, 1) > 0 then
    insert into public.jelentesek (jeloles, hozzaszolas, szerzo, ok, automatikus)
    values (coalesce((r->>'jeloles')::uuid, (r->>'id')::uuid),
            case when tg_table_name = 'hozzaszolasok' then (r->>'id')::uuid end, null,
            left('🤖 Automatikus: ' || array_to_string(okok, '; '), 500), true);
  end if;
  return new;
exception when others then
  return new;   -- a szűrő hibája ne akadályozza a mentést
end $$;
revoke execute on function public.gyanus_ellenoriz() from public, anon, authenticated;
drop trigger if exists gyanus on public.hozzaszolasok;
create trigger gyanus after insert on public.hozzaszolasok for each row execute function public.gyanus_ellenoriz();
drop trigger if exists gyanus on public.jelolesek;
create trigger gyanus after insert on public.jelolesek for each row execute function public.gyanus_ellenoriz();

-- ============ 8. Dupla jelölések: keresés és összevonás ============
create or replace function public.admin_duplak(p_m double precision default 30)
returns table (a uuid, a_nev text, a_letrehozva timestamptz, a_db bigint, b uuid, b_nev text, b_letrehozva timestamptz, b_db bigint, tipus text, tav_m double precision)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.moderator_e() then raise exception 'Ehhez admin jog kell.'; end if;
  return query
  with p as (select j.id, j.nev, j.letrehozva, j.tipus, (j.min_lat + j.max_lat) / 2 lat, (j.min_lng + j.max_lng) / 2 lng,
               (select count(*) from public.hozzaszolasok h where h.jeloles = j.id) + (select count(*) from public.ertekelesek e where e.jeloles = j.id) db
             from public.jelolesek j where not j.rejtett and j.tipus <> 'szakasz')
  select x.id, x.nev, x.letrehozva, x.db, y.id, y.nev, y.letrehozva, y.db, x.tipus,
    round((6371000 * 2 * asin(sqrt(power(sin(radians((y.lat - x.lat) / 2)), 2) + cos(radians(x.lat)) * cos(radians(y.lat)) * power(sin(radians((y.lng - x.lng) / 2)), 2))))::numeric, 1)::double precision
  from p x join p y on x.tipus = y.tipus and x.id < y.id
    and abs(x.lat - y.lat) < p_m / 111000.0 and abs(x.lng - y.lng) < p_m / 75000.0
  where 6371000 * 2 * asin(sqrt(power(sin(radians((y.lat - x.lat) / 2)), 2) + cos(radians(x.lat)) * cos(radians(y.lat)) * power(sin(radians((y.lng - x.lng) / 2)), 2))) <= p_m
  order by 10 limit 200;
end $$;
grant execute on function public.admin_duplak(double precision) to authenticated;

-- p_torol tartalmát (hozzászólások, értékelések, megerősítések, mentések, jelentések, fotó, címkék) átteszi p_marad-ra, majd p_torol-t törli
create or replace function public.admin_osszevon(p_marad uuid, p_torol uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.jelolesek; t public.jelolesek;
begin
  if not public.moderator_e() then raise exception 'Ehhez admin jog kell.'; end if;
  select * into m from public.jelolesek where id = p_marad;
  select * into t from public.jelolesek where id = p_torol;
  if m.id is null or t.id is null or m.id = t.id then raise exception 'Hibás jelölések.'; end if;
  update public.hozzaszolasok set jeloles = p_marad where jeloles = p_torol;
  update public.jelentesek set jeloles = p_marad where jeloles = p_torol;
  insert into public.ertekelesek (jeloles, szerzo, csillag, letrehozva) select p_marad, szerzo, csillag, letrehozva from public.ertekelesek where jeloles = p_torol on conflict do nothing;
  insert into public.megerositesek (jeloles, szerzo, igy_van, letrehozva) select p_marad, szerzo, igy_van, letrehozva from public.megerositesek where jeloles = p_torol on conflict do nothing;
  insert into public.mentesek (user_id, jeloles, lista, letrehozva) select user_id, p_marad, lista, letrehozva from public.mentesek where jeloles = p_torol on conflict do nothing;
  update public.jelolesek set
    foto_ut = coalesce(m.foto_ut, t.foto_ut),
    cimkek = (select coalesce(array_agg(distinct c), '{}') from unnest(m.cimkek || t.cimkek) c),
    leiras = case when coalesce(m.leiras, '') = '' then t.leiras when coalesce(t.leiras, '') = '' or position(t.leiras in m.leiras) > 0 then m.leiras
                  else left(m.leiras || E'\n' || t.leiras, 1000) end
  where id = p_marad;
  insert into public.admin_naplo (ki, muvelet, cel, cel_nev, reszlet)
  values (auth.uid(), 'jelolesek: összevonás', p_marad::text, m.nev, jsonb_build_object('torolt', p_torol, 'torolt_nev', t.nev));
  -- a fotó maradjon meg, ha átvettük (a törléskor a fotót nem töröljük, a kliens sem)
  delete from public.jelolesek where id = p_torol;
end $$;
grant execute on function public.admin_osszevon(uuid, uuid) to authenticated;

-- ============ 9. Ütemezés: régi keresések takarítása hetente ============
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'gordulo-elemzes-takarit';
  perform cron.schedule('gordulo-elemzes-takarit', '30 3 * * 1', 'select public.elemzes_takarit()');
end $$;

-- a szerverfüggvények (service_role) az új táblákat is érjék el
grant all on public.mentesek, public.hasznos, public.kihivasok, public.latogatasok, public.keresesek, public.admin_naplo, public.szuro_szavak to service_role;

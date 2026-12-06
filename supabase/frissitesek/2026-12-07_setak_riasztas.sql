-- Gördülünk – 2026-12-07: mentett séták és riasztás a környékről (új akadálynál push)
-- Futtatás: npx supabase db query --remote=snjrccztjdadjmpodhpc --yes -f supabase/frissitesek/2026-12-07_setak_riasztas.sql
-- Utána az ertesit függvény újratelepítése: npx supabase functions deploy ertesit --no-verify-jwt
-- Többször is lefuttatható.

-- ============ 1. Mentett séták ============
create table if not exists public.setak (
  id uuid primary key default gen_random_uuid(),
  szerzo uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  nev text not null check (char_length(nev) between 2 and 80),
  leiras text check (leiras is null or char_length(leiras) <= 1000),
  geom jsonb not null,                       -- GeoJSON LineString, [lng, lat] párok, 2–500 pont
  hossz_m int not null default 0 check (hossz_m >= 0),
  kor boolean not null default false,        -- körséta (oda ér vissza, ahonnan indul)
  nyilvanos boolean not null default true,
  riaszt boolean not null default false,     -- a szerzőnek szóljunk, ha új akadály kerül a séta mellé
  rejtett boolean not null default false,
  min_lat double precision, max_lat double precision, min_lng double precision, max_lng double precision,
  letrehozva timestamptz not null default now()
);
create index if not exists setak_keret on public.setak (min_lat, max_lat, min_lng, max_lng);
create index if not exists setak_szerzo on public.setak (szerzo);

-- a vonal ellenőrzése és a befoglaló téglalap kiszámítása
create or replace function public.seta_geom() returns trigger
language plpgsql set search_path = public as $$
declare k jsonb; n int;
begin
  if new.geom->>'type' <> 'LineString' then raise exception 'a sétához LineString kell'; end if;
  k := new.geom->'coordinates'; n := jsonb_array_length(k);
  if n < 2 or n > 500 then raise exception 'a séta 2–500 pontból állhat'; end if;
  select min((p->>1)::float8), max((p->>1)::float8), min((p->>0)::float8), max((p->>0)::float8)
    into new.min_lat, new.max_lat, new.min_lng, new.max_lng from jsonb_array_elements(k) p;
  if new.min_lat < 45.5 or new.max_lat > 48.8 or new.min_lng < 15.7 or new.max_lng > 23.3 then raise exception 'Magyarországon kívül esik'; end if;
  -- a rejtett jelzőt csak moderátor állíthatja
  if auth.uid() is not null and not public.moderator_e() then
    if tg_op = 'INSERT' then new.rejtett := false;
    elsif new.rejtett is distinct from old.rejtett then raise exception 'A rejtett jelzőt csak moderátor módosíthatja'; end if;
  end if;
  return new;
end $$;
drop trigger if exists seta_geom on public.setak;
create trigger seta_geom before insert or update on public.setak for each row execute function public.seta_geom();

alter table public.setak enable row level security;
drop policy if exists seta_olvas on public.setak;
drop policy if exists seta_uj on public.setak;
drop policy if exists seta_mod on public.setak;
drop policy if exists seta_tor on public.setak;
create policy seta_olvas on public.setak for select using ((nyilvanos and not rejtett) or szerzo = auth.uid() or public.moderator_e());
create policy seta_uj on public.setak for insert to authenticated with check (szerzo = auth.uid() and not public.tiltott_e());
create policy seta_mod on public.setak for update to authenticated
  using ((szerzo = auth.uid() and not public.tiltott_e()) or public.moderator_e()) with check ((szerzo = auth.uid() and not public.tiltott_e()) or public.moderator_e());
create policy seta_tor on public.setak for delete to authenticated using (szerzo = auth.uid() or public.moderator_e());
revoke all on public.setak from anon, authenticated;
grant select on public.setak to anon, authenticated;
grant insert, update, delete on public.setak to authenticated;
grant all on public.setak to service_role;

-- a séták a szerző nevével
drop view if exists public.setak_osszes;
create view public.setak_osszes with (security_invoker = true) as
select s.*, p.nev as szerzo_nev from public.setak s join public.profiles p on p.id = s.szerzo;
grant select on public.setak_osszes to anon, authenticated;

-- moderátor-napló
drop trigger if exists naplo on public.setak;
create trigger naplo after insert or update or delete on public.setak for each row execute function public.naplo_ir();

-- ============ 2. Figyelt környékek ============
create table if not exists public.figyelt_kornyekek (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  nev text not null check (char_length(nev) between 1 and 80),
  lat double precision not null check (lat between 45.5 and 48.8),
  lng double precision not null check (lng between 15.7 and 23.3),
  sugar_m int not null default 1000 check (sugar_m between 200 and 5000),
  letrehozva timestamptz not null default now()
);
create index if not exists figyelt_hely on public.figyelt_kornyekek (lat, lng);
alter table public.figyelt_kornyekek enable row level security;
drop policy if exists figyelt_sajat on public.figyelt_kornyekek;
create policy figyelt_sajat on public.figyelt_kornyekek for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.figyelt_kornyekek from anon, authenticated;
grant select, insert, update, delete on public.figyelt_kornyekek to authenticated;
grant all on public.figyelt_kornyekek to service_role;

-- legfeljebb 10 környék felhasználónként
create or replace function public.figyelt_korlat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.figyelt_kornyekek where user_id = new.user_id) >= 10 then
    raise exception 'Legfeljebb 10 környéket figyelhetsz.';
  end if;
  return new;
end $$;
drop trigger if exists figyelt_korlat on public.figyelt_kornyekek;
create trigger figyelt_korlat before insert on public.figyelt_kornyekek for each row execute function public.figyelt_korlat();

-- ============ 3. Új akadály → push a környéket figyelőknek és a séták szerzőinek (supabase/functions/ertesit, tip 'akadaly') ============
create or replace function public.akadaly_riaszt() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://snjrccztjdadjmpodhpc.supabase.co/functions/v1/ertesit',
    body := jsonb_build_object('tip', 'akadaly', 'jeloles', new.id, 'szerzo', new.szerzo),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-titok', public._titok('push_ertesit', 'x-titok')));
  return new;
exception when others then
  return new;   -- az értesítés hibája ne akadályozza a mentést
end $$;
revoke execute on function public.akadaly_riaszt() from public, anon, authenticated;
drop trigger if exists akadaly_riaszt on public.jelolesek;
create trigger akadaly_riaszt after insert on public.jelolesek for each row when (new.tipus = 'akadaly' and not new.rejtett)
  execute function public.akadaly_riaszt();

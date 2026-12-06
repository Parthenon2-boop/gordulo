-- Gördülünk – 2026-12-07: kérdőívek (az admin szabadon összerakja, a térképen kitölthető)
-- Futtatás: npx supabase db query --remote=snjrccztjdadjmpodhpc --yes -f supabase/frissitesek/2026-12-07_kerdoivek.sql
-- Többször is lefuttatható.
--
-- kerdesek: [{id, tipus: egy|tobb|skala|igennem|szoveg, kerdes, opciok: [..], kotelezo, egyeb}]
-- valasz:   {"<kérdés id>": "opció" | ["opció", ..] | 1..5 | "igen"/"nem" | "szabad szöveg"}

create table if not exists public.kerdoivek (
  id bigint generated always as identity primary key,
  cim text not null check (char_length(cim) between 2 and 120),
  leiras text check (leiras is null or char_length(leiras) <= 2000),
  kerdesek jsonb not null default '[]' check (jsonb_typeof(kerdesek) = 'array' and jsonb_array_length(kerdesek) <= 40),
  allapot text not null default 'vazlat' check (allapot in ('vazlat', 'aktiv', 'lezart')),
  csak_belepett boolean not null default false,   -- csak belépett felhasználó töltheti ki
  vege date,                                       -- eddig a napig (bezárólag) tölthető ki
  szerzo uuid default auth.uid() references public.profiles(id) on delete set null,
  letrehozva timestamptz not null default now(),
  modositva timestamptz not null default now()
);

create table if not exists public.kerdoiv_valaszok (
  id bigint generated always as identity primary key,
  kerdoiv bigint not null references public.kerdoivek(id) on delete cascade,
  user_id uuid default auth.uid() references public.profiles(id) on delete set null,
  eszkoz text check (eszkoz is null or char_length(eszkoz) <= 40),   -- névtelen kitöltőnél véletlen eszközazonosító (dupla kitöltés ellen)
  valasz jsonb not null check (jsonb_typeof(valasz) = 'object' and pg_column_size(valasz) < 30000),
  nyelv text check (nyelv is null or char_length(nyelv) <= 5),
  letrehozva timestamptz not null default now()
);
create index if not exists kerdoiv_valaszok_kerdoiv on public.kerdoiv_valaszok (kerdoiv);
create unique index if not exists kerdoiv_valaszok_user on public.kerdoiv_valaszok (kerdoiv, user_id) where user_id is not null;
create unique index if not exists kerdoiv_valaszok_eszkoz on public.kerdoiv_valaszok (kerdoiv, eszkoz) where eszkoz is not null;

-- kitölthető-e most a kérdőív (a válasz-beszúrás jogosultságához)
create or replace function public.kerdoiv_nyitott(p_id bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kerdoivek k where k.id = p_id and k.allapot = 'aktiv'
    and (k.vege is null or k.vege >= (now() at time zone 'Europe/Budapest')::date)
    and (not k.csak_belepett or auth.uid() is not null));
$$;
grant execute on function public.kerdoiv_nyitott(bigint) to anon, authenticated;

create or replace function public.kerdoiv_modositva() returns trigger language plpgsql as $$
begin new.modositva := now(); return new; end $$;
drop trigger if exists kerdoiv_modositva on public.kerdoivek;
create trigger kerdoiv_modositva before update on public.kerdoivek for each row execute function public.kerdoiv_modositva();

alter table public.kerdoivek enable row level security;
alter table public.kerdoiv_valaszok enable row level security;
drop policy if exists kerdoiv_olvas on public.kerdoivek;
drop policy if exists kerdoiv_admin on public.kerdoivek;
create policy kerdoiv_olvas on public.kerdoivek for select using (allapot = 'aktiv' or public.moderator_e());
create policy kerdoiv_admin on public.kerdoivek for all to authenticated using (public.moderator_e()) with check (public.moderator_e());

drop policy if exists kv_uj on public.kerdoiv_valaszok;
drop policy if exists kv_olvas on public.kerdoiv_valaszok;
drop policy if exists kv_torol on public.kerdoiv_valaszok;
create policy kv_uj on public.kerdoiv_valaszok for insert to anon, authenticated
  with check (public.kerdoiv_nyitott(kerdoiv) and user_id is not distinct from auth.uid() and not coalesce(public.tiltott_e(), false));
create policy kv_olvas on public.kerdoiv_valaszok for select using (public.moderator_e() or (auth.uid() is not null and user_id = auth.uid()));
create policy kv_torol on public.kerdoiv_valaszok for delete to authenticated using (public.moderator_e());

revoke all on public.kerdoivek, public.kerdoiv_valaszok from anon, authenticated;
grant select on public.kerdoivek to anon, authenticated;
grant insert, update, delete on public.kerdoivek to authenticated;
grant select, insert on public.kerdoiv_valaszok to anon, authenticated;
grant delete on public.kerdoiv_valaszok to authenticated;
grant all on public.kerdoivek, public.kerdoiv_valaszok to service_role;

-- kitöltések száma kérdőívenként (az admin listájához)
create or replace function public.kerdoiv_szamok() returns table (kerdoiv bigint, db bigint)
language sql stable security definer set search_path = public as $$
  select v.kerdoiv, count(*) from public.kerdoiv_valaszok v where public.moderator_e() group by v.kerdoiv;
$$;
grant execute on function public.kerdoiv_szamok() to authenticated;

-- moderátor-napló
drop trigger if exists naplo on public.kerdoivek;
create trigger naplo after insert or update or delete on public.kerdoivek for each row execute function public.naplo_ir();

-- Gördülünk – push-körlevél az admin felületről (supabase/functions/korlevel). Többször is futtatható. (A schema.sql végén is megvan.)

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

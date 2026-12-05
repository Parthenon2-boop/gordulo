-- Gördülünk – admin-tartalom: hírek (bejegyzések), termékek, képtár
-- Futtatás: Supabase > SQL Editor. Többször is futtatható. (A schema.sql végén is megvan.)
-- Admin = akinek a profiles.moderator mezője igaz (public.moderator_e()).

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

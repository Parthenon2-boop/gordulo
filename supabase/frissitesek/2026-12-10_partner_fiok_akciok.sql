-- Gördülünk – 2026-12-10: külön partnerfiók-típus és partner-akciók
-- Futtatás: npx supabase db query --remote=snjrccztjdadjmpodhpc --yes -f supabase/frissitesek/2026-12-10_partner_fiok_akciok.sql
-- Újrafuttatható.

-- 1) fióktípus: a partneroldalon regisztrált fiók 'partner' (a térképen nem kapja a sima felhasználói funkciókat)
alter table public.profiles add column if not exists fiok_tipus text not null default 'felhasznalo';
alter table public.profiles drop constraint if exists profiles_fiok_tipus_check;
alter table public.profiles add constraint profiles_fiok_tipus_check check (fiok_tipus in ('felhasznalo', 'partner'));
-- a felhasználó maga nem írhatja (csak nev és avatar oszlopra van update-joga), a moderátor az adminból igen

create or replace function public.uj_profil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, nev, fiok_tipus)
  values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'nev',''), nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1), 'Névtelen'), 40),
          case when new.raw_user_meta_data->>'fiok' = 'partner' then 'partner' else 'felhasznalo' end)
  on conflict (id) do nothing;
  return new;
end $$;

-- a teszt partnerfiók is partnertípusú legyen
update public.profiles set fiok_tipus = 'partner'
  where id in (select id from auth.users where email = 'teszt-partner@gordulunk.hu');

-- 2) akciók: a partnerhely kezelője teszi közzé (cím, leírás, kép, érvényesség)
create or replace function public.partner_kezeloje(p_jeloles uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.partner_kezelok where jeloles = p_jeloles and user_id = auth.uid())
$$;
revoke execute on function public.partner_kezeloje(uuid) from public, anon;
grant execute on function public.partner_kezeloje(uuid) to authenticated;

create table if not exists public.partner_akciok (
  id bigint generated always as identity primary key,
  jeloles uuid not null references public.jelolesek(id) on delete cascade,
  cim text not null check (char_length(cim) between 3 and 100),
  leiras text check (leiras is null or char_length(leiras) <= 600),
  kep text check (kep is null or kep ~ '^partner/'),
  kezd date not null default current_date,
  vege date,
  szerzo uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  letrehozva timestamptz not null default now(),
  check (vege is null or vege >= kezd)
);
create index if not exists partner_akciok_jeloles on public.partner_akciok (jeloles);
alter table public.partner_akciok enable row level security;
drop policy if exists pa_olvas on public.partner_akciok;
drop policy if exists pa_uj on public.partner_akciok;
drop policy if exists pa_mod on public.partner_akciok;
drop policy if exists pa_tor on public.partner_akciok;
-- mindenki a futó akciókat látja (élő partnerhelyen); a kezelő és a moderátor mindet
create policy pa_olvas on public.partner_akciok for select using (
  (kezd <= current_date and (vege is null or vege >= current_date)
    and exists (select 1 from public.jelolesek j where j.id = jeloles and j.partner and not j.rejtett))
  or (auth.uid() is not null and (public.partner_kezeloje(jeloles) or public.moderator_e())));
create policy pa_uj on public.partner_akciok for insert to authenticated with check (
  (public.partner_kezeloje(jeloles) or public.moderator_e()) and not public.tiltott_e()
  and exists (select 1 from public.jelolesek j where j.id = jeloles and j.partner));
create policy pa_mod on public.partner_akciok for update to authenticated
  using (public.partner_kezeloje(jeloles) or public.moderator_e()) with check (public.partner_kezeloje(jeloles) or public.moderator_e());
create policy pa_tor on public.partner_akciok for delete to authenticated using (public.partner_kezeloje(jeloles) or public.moderator_e());
revoke all on public.partner_akciok from anon, authenticated;
grant select on public.partner_akciok to anon, authenticated;
grant insert, update, delete on public.partner_akciok to authenticated;
grant all on public.partner_akciok to service_role;
drop trigger if exists naplo on public.partner_akciok;
create trigger naplo after insert or update or delete on public.partner_akciok for each row execute function public.naplo_ir();

-- legfeljebb 10 akció egy helyen (régiek törölhetők)
create or replace function public.akcio_korlat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.partner_akciok where jeloles = new.jeloles) >= 10 then
    raise exception 'Egy helyen legfeljebb 10 akció lehet. Törölj egy régit.'; end if;
  return new;
end $$;
drop trigger if exists akcio_korlat on public.partner_akciok;
create trigger akcio_korlat before insert on public.partner_akciok for each row execute function public.akcio_korlat();

select 'kész' as allapot, (select count(*) from public.profiles where fiok_tipus = 'partner') as partnerfiokok;

-- Gördülünk – 2026-12-08: liftállapot élőben, családi fiók, program-naptár, partner-önkiszolgálás
-- Futtatás: npx supabase db query --remote=snjrccztjdadjmpodhpc --yes -f supabase/frissitesek/2026-12-08_lift_csalad_program_partner.sql
-- Utána: npx supabase functions deploy ertesit --no-verify-jwt --remote=snjrccztjdadjmpodhpc --yes
-- Többször is lefuttatható.

-- ============ 1. Liftállapot élőben: „Működik / Nem működik” gyorsjelzés ============
-- hely: a jelölés uuid-ja, vagy OSM-liftnél 'osm:<azonosító>'
create table if not exists public.lift_jelzesek (
  id bigint generated always as identity primary key,
  hely text not null check (char_length(hely) between 3 and 60),
  mukodik boolean not null,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  letrehozva timestamptz not null default now()
);
create index if not exists lift_jelzesek_hely on public.lift_jelzesek (hely, letrehozva desc);
alter table public.lift_jelzesek enable row level security;
drop policy if exists lift_olvas on public.lift_jelzesek;
drop policy if exists lift_uj on public.lift_jelzesek;
drop policy if exists lift_tor on public.lift_jelzesek;
create policy lift_olvas on public.lift_jelzesek for select using (true);
create policy lift_uj on public.lift_jelzesek for insert to authenticated with check (user_id = auth.uid() and not public.tiltott_e());
create policy lift_tor on public.lift_jelzesek for delete to authenticated using (user_id = auth.uid() or public.moderator_e());
revoke all on public.lift_jelzesek from anon, authenticated;
grant select on public.lift_jelzesek to anon, authenticated;
grant insert, delete on public.lift_jelzesek to authenticated;
grant all on public.lift_jelzesek to service_role;

-- egy felhasználó egy liftre 10 percenként egyszer jelezhet
create or replace function public.lift_korlat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.lift_jelzesek where hely = new.hely and user_id = new.user_id and letrehozva > now() - interval '10 minutes') then
    raise exception 'Ezt a liftet az előbb már jelezted.';
  end if;
  return new;
end $$;
drop trigger if exists lift_korlat on public.lift_jelzesek;
create trigger lift_korlat before insert on public.lift_jelzesek for each row execute function public.lift_korlat();

-- a liftek legutóbbi állapota (72 órán belüli jelzések): az utolsó jelzés, és hány egyező jelzés jött 24 órán belül
drop view if exists public.lift_allapot;
create view public.lift_allapot with (security_invoker = true) as
select distinct on (l.hely) l.hely, l.mukodik, l.letrehozva as ido,
  (select count(*) from public.lift_jelzesek x where x.hely = l.hely and x.mukodik = l.mukodik and x.letrehozva > now() - interval '24 hours') as db
from public.lift_jelzesek l
where l.letrehozva > now() - interval '72 hours'
order by l.hely, l.letrehozva desc;
grant select on public.lift_allapot to anon, authenticated;

-- ============ 2. Családi fiók: közös kedvenc címek, séták, egymás jelölései ============
create table if not exists public.csaladok (
  id uuid primary key default gen_random_uuid(),
  nev text not null check (char_length(nev) between 1 and 60),
  kod text not null unique check (kod ~ '^[A-Z0-9]{6}$'),     -- meghívókód
  letrehozva timestamptz not null default now()
);
create table if not exists public.csalad_tagok (
  user_id uuid primary key references public.profiles(id) on delete cascade,   -- egy ember egy családban
  csalad uuid not null references public.csaladok(id) on delete cascade,
  csatlakozott timestamptz not null default now()
);
create index if not exists csalad_tagok_csalad on public.csalad_tagok (csalad);
create table if not exists public.csalad_cimek (
  id bigint generated always as identity primary key,
  csalad uuid not null references public.csaladok(id) on delete cascade,
  fajta text not null check (char_length(fajta) between 1 and 30),
  nev text check (nev is null or char_length(nev) <= 40),
  lat double precision not null check (lat between 45.5 and 48.8),
  lng double precision not null check (lng between 15.7 and 23.3),
  cim text check (cim is null or char_length(cim) <= 120),
  szerzo uuid default auth.uid() references public.profiles(id) on delete set null,
  letrehozva timestamptz not null default now()
);

-- a bejelentkezett felhasználó családja
create or replace function public.sajat_csalad() returns uuid
language sql stable security definer set search_path = public as $$
  select csalad from public.csalad_tagok where user_id = auth.uid();
$$;
grant execute on function public.sajat_csalad() to authenticated;

alter table public.csaladok enable row level security;
alter table public.csalad_tagok enable row level security;
alter table public.csalad_cimek enable row level security;
drop policy if exists csalad_olvas on public.csaladok;
drop policy if exists csalad_mod on public.csaladok;
create policy csalad_olvas on public.csaladok for select to authenticated using (id = public.sajat_csalad());
create policy csalad_mod on public.csaladok for update to authenticated using (id = public.sajat_csalad()) with check (id = public.sajat_csalad());
drop policy if exists ctag_olvas on public.csalad_tagok;
create policy ctag_olvas on public.csalad_tagok for select to authenticated using (csalad = public.sajat_csalad());
drop policy if exists ccim_mind on public.csalad_cimek;
create policy ccim_mind on public.csalad_cimek for all to authenticated using (csalad = public.sajat_csalad()) with check (csalad = public.sajat_csalad());
revoke all on public.csaladok, public.csalad_tagok, public.csalad_cimek from anon, authenticated;
grant select, update on public.csaladok to authenticated;
grant select on public.csalad_tagok to authenticated;
grant select, insert, update, delete on public.csalad_cimek to authenticated;
grant all on public.csaladok, public.csalad_tagok, public.csalad_cimek to service_role;

-- létrehozás, csatlakozás kóddal, kilépés (a tagságot csak ezek írják)
create or replace function public.csalad_letrehoz(p_nev text) returns text
language plpgsql security definer set search_path = public as $$
declare k text; c uuid;
begin
  if auth.uid() is null then raise exception 'Előbb lépj be.'; end if;
  if public.sajat_csalad() is not null then raise exception 'Már tagja vagy egy családnak.'; end if;
  loop
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') into k from generate_series(1, 6);
    exit when not exists (select 1 from public.csaladok where kod = k);
  end loop;
  insert into public.csaladok (nev, kod) values (left(coalesce(nullif(trim(p_nev), ''), 'Családunk'), 60), k) returning id into c;
  insert into public.csalad_tagok (user_id, csalad) values (auth.uid(), c);
  return k;
end $$;
create or replace function public.csalad_csatlakoz(p_kod text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Előbb lépj be.'; end if;
  select id into c from public.csaladok where kod = upper(trim(p_kod));
  if c is null then raise exception 'Nincs ilyen meghívókód.'; end if;
  if (select count(*) from public.csalad_tagok where csalad = c) >= 8 then raise exception 'Egy családban legfeljebb 8 tag lehet.'; end if;
  delete from public.csalad_tagok where user_id = auth.uid();
  insert into public.csalad_tagok (user_id, csalad) values (auth.uid(), c);
  -- az üresen maradt családok törlése
  delete from public.csaladok f where not exists (select 1 from public.csalad_tagok t where t.csalad = f.id);
  return c;
end $$;
create or replace function public.csalad_kilep() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.csalad_tagok where user_id = auth.uid();
  delete from public.csaladok f where not exists (select 1 from public.csalad_tagok t where t.csalad = f.id);
end $$;
-- a családtagok neve és avatarja
create or replace function public.csalad_tagjai() returns table (user_id uuid, nev text, avatar text, csatlakozott timestamptz)
language sql stable security definer set search_path = public as $$
  select t.user_id, p.nev, p.avatar, t.csatlakozott from public.csalad_tagok t join public.profiles p on p.id = t.user_id
  where t.csalad = public.sajat_csalad() order by t.csatlakozott;
$$;
revoke execute on function public.csalad_letrehoz(text), public.csalad_csatlakoz(text), public.csalad_kilep(), public.csalad_tagjai() from public, anon;
grant execute on function public.csalad_letrehoz(text), public.csalad_csatlakoz(text), public.csalad_kilep(), public.csalad_tagjai() to authenticated;

-- a séták a családdal is megoszthatók (a nem nyilvános is)
alter table public.setak add column if not exists csaladnak boolean not null default false;
drop policy if exists seta_olvas on public.setak;
create policy seta_olvas on public.setak for select using (
  (nyilvanos and not rejtett) or szerzo = auth.uid() or public.moderator_e()
  or (csaladnak and auth.uid() is not null and exists (select 1 from public.csalad_tagok t where t.user_id = setak.szerzo and t.csalad = public.sajat_csalad())));
drop view if exists public.setak_osszes;
create view public.setak_osszes with (security_invoker = true) as
select s.*, p.nev as szerzo_nev from public.setak s join public.profiles p on p.id = s.szerzo;
grant select on public.setak_osszes to anon, authenticated;

-- a családtagok mentett helyei (a mentesek tábla saját soros RLS-ét egy olvasó szabály egészíti ki)
drop policy if exists mentes_csalad on public.mentesek;
create policy mentes_csalad on public.mentesek for select to authenticated
  using (exists (select 1 from public.csalad_tagok t where t.user_id = mentesek.user_id and t.csalad = public.sajat_csalad()));

-- ============ 3. Program-naptár ============
create table if not exists public.esemenyek (
  id bigint generated always as identity primary key,
  cim text not null check (char_length(cim) between 3 and 120),
  leiras text check (leiras is null or char_length(leiras) <= 2000),
  kategoria text not null default 'egyeb' check (kategoria in ('ringato', 'babauszas', 'foglalkozas', 'kozosseg', 'piac', 'eloadas', 'szabadteri', 'egyeb')),
  kezd timestamptz not null,
  vege timestamptz,
  hely_nev text check (hely_nev is null or char_length(hely_nev) <= 120),
  lat double precision check (lat is null or lat between 45.5 and 48.8),
  lng double precision check (lng is null or lng between 15.7 and 23.3),
  jeloles uuid references public.jelolesek(id) on delete set null,     -- partnerhely, ha ott van
  ar text check (ar is null or char_length(ar) <= 60),
  korosztaly text check (korosztaly is null or char_length(korosztaly) <= 60),
  link text check (link is null or link ~ '^https?://'),
  allapot text not null default 'fuggo' check (allapot in ('fuggo', 'jovahagyva', 'elutasitva')),
  szerzo uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  letrehozva timestamptz not null default now(),
  check (vege is null or vege >= kezd)
);
create index if not exists esemenyek_kezd on public.esemenyek (kezd) where allapot = 'jovahagyva';

-- partnerhelyek kezelői (az admin rendeli hozzá, lásd 4. rész)
create table if not exists public.partner_kezelok (
  jeloles uuid not null references public.jelolesek(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  letrehozva timestamptz not null default now(),
  primary key (jeloles, user_id)
);

-- új programnál: moderátor és partnerhely kezelője rögtön jóváhagyott, mindenki más függő (az admin hagyja jóvá)
create or replace function public.esemeny_ellenoriz() returns trigger
language plpgsql security definer set search_path = public as $$
declare kezelo boolean;
begin
  if auth.uid() is null then return new; end if;
  if public.moderator_e() then
    if tg_op = 'INSERT' then new.allapot := 'jovahagyva'; end if;   -- a moderátoré rögtön kint van
    return new;
  end if;
  kezelo := new.jeloles is not null and exists (select 1 from public.partner_kezelok k where k.jeloles = new.jeloles and k.user_id = auth.uid());
  if tg_op = 'INSERT' then
    new.szerzo := auth.uid();
    if (select count(*) from public.esemenyek where szerzo = auth.uid() and letrehozva > now() - interval '1 day') >= 20 then raise exception 'Egy nap legfeljebb 20 programot küldhetsz be.'; end if;
  end if;
  -- a partnerhely kezelőjéé rögtön kint van, másé (új vagy szerkesztett) jóváhagyásra vár
  new.allapot := case when kezelo then 'jovahagyva' else 'fuggo' end;
  return new;
end $$;
drop trigger if exists esemeny_ellenoriz on public.esemenyek;
create trigger esemeny_ellenoriz before insert or update on public.esemenyek for each row execute function public.esemeny_ellenoriz();

alter table public.esemenyek enable row level security;
drop policy if exists esemeny_olvas on public.esemenyek;
drop policy if exists esemeny_uj on public.esemenyek;
drop policy if exists esemeny_mod on public.esemenyek;
drop policy if exists esemeny_tor on public.esemenyek;
create policy esemeny_olvas on public.esemenyek for select using (allapot = 'jovahagyva' or szerzo = auth.uid() or public.moderator_e());
create policy esemeny_uj on public.esemenyek for insert to authenticated with check (not public.tiltott_e());
create policy esemeny_mod on public.esemenyek for update to authenticated using (szerzo = auth.uid() or public.moderator_e()) with check (szerzo = auth.uid() or public.moderator_e());
create policy esemeny_tor on public.esemenyek for delete to authenticated using (szerzo = auth.uid() or public.moderator_e());
revoke all on public.esemenyek from anon, authenticated;
grant select on public.esemenyek to anon, authenticated;
grant insert, update, delete on public.esemenyek to authenticated;
grant all on public.esemenyek to service_role;
drop trigger if exists naplo on public.esemenyek;
create trigger naplo after insert or update or delete on public.esemenyek for each row execute function public.naplo_ir();

-- emlékeztetők: 2 órával a kezdés előtt push (supabase/functions/ertesit, tip 'programok')
create table if not exists public.esemeny_emlekeztetok (
  esemeny bigint not null references public.esemenyek(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kuldve timestamptz,
  primary key (esemeny, user_id)
);
alter table public.esemeny_emlekeztetok enable row level security;
drop policy if exists emlek_sajat on public.esemeny_emlekeztetok;
create policy emlek_sajat on public.esemeny_emlekeztetok for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.esemeny_emlekeztetok from anon, authenticated;
grant select, insert, delete on public.esemeny_emlekeztetok to authenticated;
grant all on public.esemeny_emlekeztetok to service_role;

create or replace function public.program_emlekeztetok() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare l jsonb;
begin
  with k as (
    update public.esemeny_emlekeztetok m set kuldve = now()
    from public.esemenyek e
    where e.id = m.esemeny and m.kuldve is null and e.allapot = 'jovahagyva' and e.kezd > now() and e.kezd <= now() + interval '2 hours'
    returning m.esemeny, m.user_id)
  select jsonb_agg(jsonb_build_object('esemeny', esemeny, 'user_id', user_id)) into l from k;
  if l is null then return; end if;
  perform net.http_post(url := 'https://snjrccztjdadjmpodhpc.supabase.co/functions/v1/ertesit',
    body := jsonb_build_object('tip', 'programok', 'lista', l),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-titok', public._titok('push_ertesit', 'x-titok')));
end $$;
revoke execute on function public.program_emlekeztetok() from public, anon, authenticated;
create extension if not exists pg_cron;
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'gordulo-programok';
  perform cron.schedule('gordulo-programok', '*/10 * * * *', 'select public.program_emlekeztetok()');
end $$;

-- ============ 4. Partner-önkiszolgálás: a hely gazdája igényli, az admin jóváhagyja, utána ő szerkeszti ============
create table if not exists public.partner_igenyek (
  id bigint generated always as identity primary key,
  jeloles uuid not null references public.jelolesek(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  cegnev text not null check (char_length(cegnev) between 2 and 120),
  kapcsolat text not null check (char_length(kapcsolat) between 5 and 120),
  uzenet text check (uzenet is null or char_length(uzenet) <= 1000),
  allapot text not null default 'fuggo' check (allapot in ('fuggo', 'elfogadva', 'elutasitva')),
  letrehozva timestamptz not null default now()
);
create unique index if not exists partner_igeny_egy on public.partner_igenyek (jeloles, user_id) where allapot = 'fuggo';
alter table public.partner_igenyek enable row level security;
alter table public.partner_kezelok enable row level security;
drop policy if exists pig_olvas on public.partner_igenyek;
drop policy if exists pig_uj on public.partner_igenyek;
drop policy if exists pig_mod on public.partner_igenyek;
create policy pig_olvas on public.partner_igenyek for select to authenticated using (user_id = auth.uid() or public.moderator_e());
create policy pig_uj on public.partner_igenyek for insert to authenticated with check (user_id = auth.uid() and allapot = 'fuggo' and not public.tiltott_e());
create policy pig_mod on public.partner_igenyek for update to authenticated using (public.moderator_e()) with check (public.moderator_e());
drop policy if exists pk_olvas on public.partner_kezelok;
drop policy if exists pk_admin on public.partner_kezelok;
create policy pk_olvas on public.partner_kezelok for select to authenticated using (user_id = auth.uid() or public.moderator_e());
create policy pk_admin on public.partner_kezelok for all to authenticated using (public.moderator_e()) with check (public.moderator_e());
revoke all on public.partner_igenyek, public.partner_kezelok from anon, authenticated;
grant select, insert, update on public.partner_igenyek to authenticated;
grant select, insert, delete on public.partner_kezelok to authenticated;
grant all on public.partner_igenyek, public.partner_kezelok to service_role;
drop trigger if exists naplo on public.partner_igenyek;
create trigger naplo after insert or update or delete on public.partner_igenyek for each row execute function public.naplo_ir();

-- az admin elfogadja: a hely partner lesz, az igénylő a kezelője
create or replace function public.partner_elfogad(p_igeny bigint) returns void
language plpgsql security definer set search_path = public as $$
declare i record;
begin
  if not public.moderator_e() then raise exception 'Csak moderátor fogadhat el partnert.'; end if;
  select * into i from public.partner_igenyek where id = p_igeny;
  if i is null then raise exception 'Nincs ilyen igény.'; end if;
  update public.partner_igenyek set allapot = 'elfogadva' where id = p_igeny;
  update public.jelolesek set partner = true, partner_info = coalesce(partner_info, '{}'::jsonb) where id = i.jeloles;
  insert into public.partner_kezelok (jeloles, user_id) values (i.jeloles, i.user_id) on conflict do nothing;
end $$;
revoke execute on function public.partner_elfogad(bigint) from public, anon;
grant execute on function public.partner_elfogad(bigint) to authenticated;

-- a kezelő a partner-adatlapot szerkeszti (leírás, kedvezmény, weboldal, nyitvatartás, logó) – a partner jelzőt nem
create or replace function public.partner_frissit(p_jeloles uuid, p_info jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare uj jsonb;
begin
  if not (public.moderator_e() or exists (select 1 from public.partner_kezelok where jeloles = p_jeloles and user_id = auth.uid())) then
    raise exception 'Ezt a partnerhelyet nem te kezeled.'; end if;
  if pg_column_size(p_info) > 8000 then raise exception 'Túl hosszú adatlap.'; end if;
  select jsonb_strip_nulls(jsonb_build_object(
    'leiras', left(nullif(trim(p_info->>'leiras'), ''), 600),
    'kedvezmeny', left(nullif(trim(p_info->>'kedvezmeny'), ''), 200),
    'link', case when p_info->>'link' ~ '^https?://' then left(p_info->>'link', 300) end,
    'nyitva', left(nullif(trim(p_info->>'nyitva'), ''), 200),
    'telefon', left(nullif(trim(p_info->>'telefon'), ''), 40),
    'logo', coalesce(p_info->>'logo', (select partner_info->>'logo' from public.jelolesek where id = p_jeloles))))
  into uj;
  perform set_config('gordulo.partner_ok', '1', true);
  update public.jelolesek set partner_info = uj where id = p_jeloles and partner;
  if not found then raise exception 'Ez a hely nem partner.'; end if;
end $$;
revoke execute on function public.partner_frissit(uuid, jsonb) from public, anon;
grant execute on function public.partner_frissit(uuid, jsonb) to authenticated;

-- a védő trigger: a partner_info a partner_frissit() függvényből is írható
create or replace function public.rejtett_ved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.moderator_e() then
    if tg_op = 'UPDATE' and new.rejtett is distinct from old.rejtett then raise exception 'A rejtett jelzőt csak moderátor módosíthatja'; end if;
    if tg_table_name = 'jelolesek' then
      if tg_op = 'INSERT' and (new.partner or new.partner_info is not null) then raise exception 'Partnert csak moderátor jelölhet ki'; end if;
      if tg_op = 'UPDATE' and (new.partner is distinct from old.partner
          or (new.partner_info is distinct from old.partner_info and coalesce(current_setting('gordulo.partner_ok', true), '') <> '1')) then
        raise exception 'Partnert csak moderátor jelölhet ki'; end if;
    end if;
  end if;
  return new;
end $$;

-- a partner logója a 'tartalom' tárolóba a partner/<jelölés>/ mappába tölthető fel a kezelő által
drop policy if exists partner_logo_fel on storage.objects;
create policy partner_logo_fel on storage.objects for insert to authenticated with check (
  bucket_id = 'tartalom' and (storage.foldername(name))[1] = 'partner'
  and exists (select 1 from public.partner_kezelok k where k.user_id = auth.uid() and k.jeloles::text = (storage.foldername(name))[2]));

-- a partner megtekintései (A közelemben/adatlap): naponta számolva, a kezelő látja
create table if not exists public.partner_megtekintes (
  jeloles uuid not null references public.jelolesek(id) on delete cascade,
  nap date not null default current_date,
  db int not null default 0,
  primary key (jeloles, nap)
);
alter table public.partner_megtekintes enable row level security;
drop policy if exists pm_olvas on public.partner_megtekintes;
create policy pm_olvas on public.partner_megtekintes for select to authenticated
  using (public.moderator_e() or exists (select 1 from public.partner_kezelok k where k.jeloles = partner_megtekintes.jeloles and k.user_id = auth.uid()));
revoke all on public.partner_megtekintes from anon, authenticated;
grant select on public.partner_megtekintes to authenticated;
grant all on public.partner_megtekintes to service_role;
create or replace function public.partner_nezve(p_jeloles uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.partner_megtekintes (jeloles) select p_jeloles where exists (select 1 from public.jelolesek where id = p_jeloles and partner)
  on conflict (jeloles, nap) do update set db = partner_megtekintes.db + 1;
$$;
grant execute on function public.partner_nezve(uuid) to anon, authenticated;

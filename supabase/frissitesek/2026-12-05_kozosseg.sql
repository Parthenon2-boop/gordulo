-- Gördülünk – közösségi és admin csomag (2026-12-05, 2. kör):
-- mentett helyek, fotó a hozzászólásnál, „Ez segített”, heti kihívás, névtelen elemzés (látogatás-forrás, keresések),
-- gyanús tartalom automatikus jelentése, dupla jelölések összevonása, moderátor-napló.
-- Többször is futtatható. (A schema.sql végén is megvan.)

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

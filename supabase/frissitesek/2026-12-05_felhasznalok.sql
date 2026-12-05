-- Gördülünk – felhasználók listája az admin felületnek. Többször is futtatható. (A schema.sql végén is megvan.)
-- Az auth.users táblát a böngésző nem olvashatja; ez a függvény csak moderátornak adja ki a szükséges mezőket.
-- Jelszót nem ad ki (az nincs is meg olvasható formában); új jelszóhoz az admin jelszó-visszaállító levelet küld.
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

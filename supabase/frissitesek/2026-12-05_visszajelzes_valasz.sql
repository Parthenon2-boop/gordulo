-- Gördülünk – válasz a visszajelzésekre az admin felületről. Többször is futtatható. (A schema.sql végén is megvan.)
-- A belépett beküldő a térkép Visszajelzés oldalán látja a választ (+ push-értesítés: supabase/functions/korlevel, mod 'valasz');
-- akinek csak e-mail-címe van, annak az admin a saját levelezőjéből válaszol.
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

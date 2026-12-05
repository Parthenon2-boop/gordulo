-- Gördülünk – a bolt forintos fizetése Stripe-pal (a Gumroad nem tud forintot).
-- Az óránkénti rendelés-szinkron akkor is fusson, ha a termék „Vásárlás linkje” Stripe fizetési link (https://buy.stripe.com/…).
-- A szinkront a korlevel szerverfüggvény végzi (STRIPE_KULCS titok). Többször is futtatható.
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

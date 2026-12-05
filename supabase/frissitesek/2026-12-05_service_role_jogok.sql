-- Gördülünk – a service_role (szerverfüggvények: korlevel, ertesit) jogai a public sémában.
-- A projektben a service_role egyik táblához sem kapott jogot, ezért a szerverfüggvények semmit nem tudtak
-- olvasni vagy írni ("permission denied for table …"). A service_role amúgy is megkerüli a sorszintű
-- jogosultságot (RLS), ezek a Supabase szokásos alapjogai. Többször is futtatható.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
-- a jövőben létrehozott táblákra is
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- Gördülünk – 2026-12-08: 3D-nyomtatott, márkához illő termékek a boltba (REJTVE: fotó és Stripe-link után az adminban kapcsold be)
-- Futtatás: npx supabase db query --remote=snjrccztjdadjmpodhpc --yes -f supabase/frissitesek/2026-12-08_termekek_3d.sql
-- Többször is lefuttatható (név alapján nem vesz fel duplán).

insert into public.termekek (nev, leiras, ar, megjelent, keszleten, sorrend)
select v.nev, v.leiras, v.ar, false, true, v.sorrend
from (values
('Gördülő pohártartó babakocsira',
$$Tolás közben is kéznél a kávé vagy a kulacs. A babakocsi fogantyújára csíptethető, Gördülünk-kék pohártartó.

- 22–35 mm-es fogantyúra illik, szerszám nélkül fel- és levehető
- 7–9 cm átmérőjű poharat, kulacsot tart
- hő- és UV-álló PETG-ből nyomtatva, a nyári napon sem vetemedik
- itthon, Magyarországon tervezzük és nyomtatjuk

**Fontos:** forró italt csak fedeles pohárban tegyél bele, és ne a baba feje fölött.$$, 2990, 10),

('Személyre szabott névtábla babakocsira',
$$A baba neve a babakocsin: kétszínű, domború betűs tábla, amit mindenki megcsodál a játszótéren.

- legfeljebb 12 betű (ékezetekkel is), Gördülünk-kék vagy választható színben
- kb. 14 × 4 cm, két tépőzáras pánttal a fogantyúra vagy a kosárra rögzíthető
- PETG, időjárásálló, nem fakul ki
- rendelés után 3–5 munkanapon belül elkészül

A nevet a fizetésnél, a „Név a táblára” mezőben add meg.$$, 3990, 20),

('Táskakampó-pár babakocsira',
$$Két erős kampó a fogantyúra: a bevásárlószatyor, a pelenkázótáska nem a kosárban gyűrődik.

- 22–35 mm-es fogantyúra
- teherbírás: kampónként legfeljebb 3 kg
- PETG, a kampó vége lekerekített

**Fontos:** a túl nehéz táska felboríthatja a babakocsit, ezért ne lépd túl a 3 kg-ot, és ha kiveszed a babát, előbb a táskát vedd le.$$, 1990, 30),

('Gördülünk kulcstartó',
$$A Gördülünk kék babakocsija kulcstartóként: hogy mindig kéznél legyen a közösség, amely segít gördülni.

- kb. 5 cm, kétszínű nyomtatás, fém karikával
- a hátoldalán QR-kód, ami a gordulunk.hu térképre visz – add tovább egy másik szülőnek!$$, 1490, 40),

('„Bababarát partner” asztali tábla QR-kóddal',
$$Kávézóknak, éttermeknek, könyvtáraknak, boltoknak: mutassa meg mindenkinek, hogy nálatok babakocsival is szívesen látnak.

- „⭐ Bababarát partner – Gördülünk” felirat, a ti helyetek Gördülünk-adatlapjára vivő QR-kóddal
- választható piktogramok: 🚼 pelenkázó, 🤱 szoptatóbarát, 🛝 játszósarok, ♿ akadálymentes bejárat
- kb. 10 × 15 cm, stabil talpon, asztalra vagy pultra
- a QR-kódot a ti partneroldalatokra készítjük – írjátok meg a hely nevét a rendelésnél

Partnerként igényeld a helyet a térképen („Legyél Bababarát partner!”), és a táblával a vendégeitek egy koppintással megtalálnak minket.$$, 5990, 50)
) as v(nev, leiras, ar, sorrend)
where not exists (select 1 from public.termekek t where t.nev = v.nev);

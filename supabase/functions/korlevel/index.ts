// Gördülünk – push-körlevél, rendszerértesítések és a bolt rendeléseinek szinkronja (Stripe, forintban; Gumroad régről).
// Hívók:
//   - az admin felület (docs/admin.html) a bejelentkezett moderátor JWT-jével: mod szam | proba | mindenki | valasz | hir | gumroad
//   - az adatbázis (pg_cron, supabase/frissitesek/2026-12-05_fejlesztesek.sql) az x-titok fejléccel: mod hir | moderatorok | gumroad
// Telepítés: supabase functions deploy korlevel --no-verify-jwt   (a hívót a függvény maga ellenőrzi)
// Titkok: VAPID_PUBLIC, VAPID_PRIVATE, ERTESITO_TITOK (ugyanazok, mint az ertesit függvénynél),
//         STRIPE_KULCS (korlátozott, csak olvasó kulcs: rk_live_…), GUMROAD_TOKEN (nem kötelező)
import webpush from 'npm:web-push@3.6.7';
import {createClient} from 'npm:@supabase/supabase-js@2.86.0';

// szerverkulcs: az új fajta (sb_secret_…, a SUPABASE_SECRET_KEYS-ben) ha van, különben a régi service_role
function szerverKulcs(): [string, string] {
  try {
    const t = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
    const k = t.default || Object.values(t)[0];
    if (k) return [String(k), 'SUPABASE_SECRET_KEYS'];
  } catch (_) { /* nincs */ }
  return [Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '', 'SUPABASE_SERVICE_ROLE_KEY'];
}
const [SZK, SZK_FORRAS] = szerverKulcs();
const sb = createClient(Deno.env.get('SUPABASE_URL')!, SZK, {auth: {persistSession: false, autoRefreshToken: false}});
webpush.setVapidDetails('https://gordulunk.hu', Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!);

const CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-region', 'Access-Control-Allow-Methods': 'POST, OPTIONS'};
const valasz = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {...CORS, 'Content-Type': 'application/json'}});

type Sub = {id: number; endpoint: string; p256dh: string; auth: string; nyelv?: string};
// kiküldés; a lejárt feliratkozásokat törli. uzenet: a feliratkozó nyelvéből készíti az üzenetet
async function kuld(subs: Sub[], uzenet: (s: Sub) => object, ttl = 3 * 86400) {
  let kuldve = 0, sikertelen = 0;
  for (let i = 0; i < subs.length; i += 50) {
    await Promise.all(subs.slice(i, i + 50).map(async s => {
      try {
        await webpush.sendNotification({endpoint: s.endpoint, keys: {p256dh: s.p256dh, auth: s.auth}}, JSON.stringify(uzenet(s)), {TTL: ttl});
        kuldve++;
      } catch (e) {
        sikertelen++;
        const kod = (e as {statusCode?: number}).statusCode;
        if (kod === 404 || kod === 410) await sb.from('push_feliratkozasok').delete().eq('id', s.id);
      }
    }));
  }
  return {osszes: subs.length, kuldve, sikertelen};
}

// egy hír kiküldése mindenkinek, aki a hírekre feliratkozott, a saját nyelvén (ha van fordítás)
async function hirKuld(id: number, kuldo: string | null) {
  const {data: b} = await sb.from('bejegyzesek').select('id, cim, kivonat, slug, forditasok, megjelent').eq('id', id).maybeSingle();
  if (!b || !b.megjelent) return {hiba: 'A hír nem található vagy nincs megjelenve.'};
  const {data: subs} = await sb.from('push_feliratkozasok').select('id, endpoint, p256dh, auth, nyelv').eq('hirek', true);
  const tag = 'hir-' + b.id;
  const r = await kuld(subs || [], s => {
    const f = (b.forditasok || {})[s.nyelv || 'hu'] || {};
    return {cim: f.cim || b.cim, szoveg: (f.kivonat || b.kivonat || '').slice(0, 240), url: './hirek.html?p=' + b.slug, tag};
  });
  await sb.from('korlevelek').insert({cim: b.cim, szoveg: b.kivonat || '', url: './hirek.html?p=' + b.slug, kuldve: r.kuldve, sikertelen: r.sikertelen, kuldo});
  await sb.from('bejegyzesek').update({ertesitve: new Date().toISOString()}).eq('id', b.id);
  return r;
}

type Termek = {id: number; nev: string; gumroad: string | null; link: string | null};

// a bolt rendeléseinek behúzása: Stripe (forint) és – ha be van állítva – Gumroad
async function boltSzinkron() {
  const {data: termekek} = await sb.from('termekek').select('id, nev, gumroad, link');
  const {data: meglevo} = await sb.from('rendelesek').select('id, allapot');
  const van = new Map((meglevo || []).map(r => [r.id as string, r.allapot as string]));
  const vanStripe = !!Deno.env.get('STRIPE_KULCS'), vanGumroad = !!Deno.env.get('GUMROAD_TOKEN');
  if (!vanStripe && !vanGumroad) return {hiba: 'Nincs beállítva a STRIPE_KULCS titok (lásd az admin Rendelések fülét).'};
  const ossz = {uj: 0, frissitve: 0} as {uj: number; frissitve: number; megjegyzes?: string};
  for (const f of [vanStripe && stripeSzinkron, vanGumroad && gumroadSzinkron]) {
    if (!f) continue;
    const r = await f(termekek || [], van) as {uj?: number; frissitve?: number; hiba?: string; megjegyzes?: string};
    if (r.hiba) return r;
    ossz.uj += r.uj || 0; ossz.frissitve += r.frissitve || 0;
    if (r.megjegyzes) ossz.megjegyzes = r.megjegyzes;
  }
  if (ossz.uj || ossz.frissitve) delete ossz.megjegyzes;
  return ossz;
}

// Stripe: a „Vásárlás linkje” egy Stripe fizetési link (https://buy.stripe.com/…); a kifizetett Checkout-munkameneteket húzzuk be
async function stripeSzinkron(termekek: Termek[], van: Map<string, string>) {
  const H = {Authorization: 'Bearer ' + Deno.env.get('STRIPE_KULCS')};
  const get = async (ut: string) => {
    const r = await fetch('https://api.stripe.com/v1/' + ut, {headers: H});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Stripe: ' + (j.error?.message || r.status));
    return j;
  };
  const norm = (u: string) => String(u || '').trim().split(/[?#]/)[0].replace(/\/+$/, '');
  const urlTermek = new Map(termekek.filter(t => /buy\.stripe\.com\//.test(t.link || '')).map(t => [norm(t.link!), t]));
  if (!urlTermek.size) return {uj: 0, frissitve: 0, megjegyzes: 'Egyik terméknél sincs megadva Stripe fizetési link (https://buy.stripe.com/…).'};
  try {
    // fizetési link azonosítója → termék
    const linkTermek = new Map<string, Termek>();
    let utana = '';
    do {
      const j = await get('payment_links?limit=100' + (utana ? '&starting_after=' + utana : ''));
      for (const p of j.data) { const t = urlTermek.get(norm(p.url)); if (t) linkTermek.set(p.id, t); }
      utana = j.has_more ? j.data[j.data.length - 1].id : '';
    } while (utana);
    const tol = Math.floor(Date.now() / 1000) - 120 * 86400;   // az elmúlt 120 nap
    let uj = 0, frissitve = 0, oldal = 0;
    utana = '';
    do {
      const j = await get(`checkout/sessions?limit=100&status=complete&created[gte]=${tol}&expand[]=data.line_items&expand[]=data.payment_intent.latest_charge` + (utana ? '&starting_after=' + utana : ''));
      for (const s of j.data) {
        const t = linkTermek.get(s.payment_link);
        if (!t || s.payment_status !== 'paid') continue;
        const ch = s.payment_intent?.latest_charge || {};
        const visszaterites = !!(ch.refunded || ch.disputed);
        if (van.has(s.id)) {
          if (visszaterites && van.get(s.id) !== 'visszaterites') { await sb.from('rendelesek').update({allapot: 'visszaterites', frissitve: new Date().toISOString()}).eq('id', s.id); frissitve++; }
          continue;
        }
        const sd = s.collected_information?.shipping_details || s.shipping_details || null, cd = s.customer_details || {};
        const a = sd?.address || null;
        const cim = a ? {nev: sd.name, utca: [a.line1, a.line2].filter(Boolean).join(', '), varos: a.city, irsz: a.postal_code, megye: a.state, orszag: a.country, telefon: cd.phone || null} : null;
        const tetel = s.line_items?.data?.[0];
        await sb.from('rendelesek').insert({id: s.id, termek_id: t.id, termek_nev: tetel?.description || t.nev, email: cd.email || null,
          nev: cd.name || sd?.name || null, cim, valtozat: null, mennyiseg: tetel?.quantity || 1,
          osszeg: s.amount_total ?? null, penznem: s.currency || null, allapot: visszaterites ? 'visszaterites' : 'uj', letrehozva: new Date(s.created * 1000).toISOString()});
        van.set(s.id, 'uj'); uj++;
      }
      utana = j.has_more ? j.data[j.data.length - 1].id : '';
    } while (utana && ++oldal < 20);
    return {uj, frissitve};
  } catch (e) { return {hiba: (e as Error).message}; }
}

// Gumroad-eladások behúzása a rendelesek táblába (csak a termekek.gumroad mezőben / Gumroad-linkben megadott termékeké)
async function gumroadSzinkron(termekek: Termek[], van: Map<string, string>) {
  const token = Deno.env.get('GUMROAD_TOKEN');
  const kulcs = (s: string) => String(s || '').trim().replace(/\/+$/, '').split('/').pop()!.toLowerCase();
  const map = new Map<string, {id: number; nev: string}>();
  for (const t of termekek) {
    for (const k of [t.gumroad, /gumroad\.com\/l\//.test(t.link || '') ? t.link : null]) if (k) map.set(kulcs(k), {id: t.id, nev: t.nev});
  }
  if (!map.size) return {uj: 0, frissitve: 0};
  const utolso = new Date(Date.now() - 120 * 86400e3).toISOString().slice(0, 10);   // az elmúlt 120 nap
  let pageKey = '', uj = 0, frissitve = 0, oldal = 0;
  do {
    const u = new URL('https://api.gumroad.com/v2/sales');
    u.searchParams.set('access_token', token); u.searchParams.set('after', utolso);
    if (pageKey) u.searchParams.set('page_key', pageKey);
    const r = await fetch(u);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) return {hiba: 'Gumroad: ' + (j.message || r.status)};
    for (const s of j.sales || []) {
      const t = map.get(kulcs(s.product_id)) || map.get(kulcs(s.product_permalink || s.permalink || ''));
      if (!t) continue;
      const visszaterites = !!(s.refunded || s.chargedback || s.disputed);
      if (van.has(s.id)) {
        if (visszaterites && van.get(s.id) !== 'visszaterites') { await sb.from('rendelesek').update({allapot: 'visszaterites', frissitve: new Date().toISOString()}).eq('id', s.id); frissitve++; }
        continue;
      }
      const si = s.shipping_information || {};
      const cim = (si.street_address || s.street_address) ? {nev: si.full_name || s.full_name, utca: si.street_address || s.street_address, varos: si.city || s.city,
        irsz: si.zip_code || s.zip_code, megye: si.state || s.state, orszag: si.country || s.country} : null;
      await sb.from('rendelesek').insert({id: s.id, termek_id: t.id, termek_nev: s.product_name || t.nev, email: s.email || s.purchase_email,
        nev: si.full_name || s.full_name || null, cim, valtozat: s.variants_and_quantity || null, mennyiseg: s.quantity || 1,
        osszeg: s.price ?? null, penznem: s.currency || s.currency_symbol || null, allapot: visszaterites ? 'visszaterites' : 'uj', letrehozva: s.created_at});
      uj++;
    }
    pageKey = j.next_page_key || '';
  } while (pageKey && ++oldal < 20);
  return {uj, frissitve};
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: CORS});
  if (req.method !== 'POST') return valasz({hiba: 'csak POST'}, 405);
  const body = await req.json().catch(() => ({}));
  const {cim = '', szoveg = '', url = './', mod = 'szam', vj = null, hir = null} = body;

  // rendszerhívás (pg_cron) a titkos kulccsal
  const titok = Deno.env.get('ERTESITO_TITOK');
  if (titok && req.headers.get('x-titok') === titok) {
    if (mod === 'hir') return valasz(await hirKuld(+hir, null));
    if (mod === 'gumroad' || mod === 'bolt') return valasz(await boltSzinkron());
    if (mod === 'moderatorok') {
      const {data: mods} = await sb.from('profiles').select('id').eq('moderator', true);
      const {data: subs} = await sb.from('push_feliratkozasok').select('id, endpoint, p256dh, auth').in('user_id', (mods || []).map(m => m.id));
      return valasz(await kuld(subs || [], () => ({cim: String(cim).slice(0, 80), szoveg: String(szoveg).slice(0, 240), url: String(url).slice(0, 300), tag: 'napi'}), 86400));
    }
    return valasz({hiba: 'ismeretlen mód'}, 400);
  }

  // ki hív? csak moderátor
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const {data: {user}} = await sb.auth.getUser(jwt);
  if (!user) return valasz({hiba: 'Lépj be újra.'}, 401);
  // az admin jogot a hívó saját jogán kérdezzük (ugyanaz a moderator_e(), amit az admin oldal is használ)
  const ub = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {global: {headers: {Authorization: 'Bearer ' + jwt}}});
  const {data: moderator, error: mHiba} = await ub.rpc('moderator_e');
  if (mHiba) return valasz({hiba: 'Adatbázis: ' + mHiba.message}, 500);
  if (!moderator) return valasz({hiba: 'Ehhez admin jog kell.'}, 403);
  // a szerverkulcs működik-e? (ha nem, érthető hibát adunk, nem csendben üres listát)
  const {error: sHiba, status: sKod} = await sb.from('push_feliratkozasok').select('id').limit(1);
  if (sHiba) return valasz({hiba: `Szerverkulcs (${SZK_FORRAS}, ${SZK.slice(0, 9)}…, HTTP ${sKod}): ${sHiba.message || sHiba.code || '?'}`}, 500);

  if (mod === 'hir') return valasz(await hirKuld(+hir, user.id));
  if (mod === 'gumroad' || mod === 'bolt') return valasz(await boltSzinkron());

  if (mod === 'valasz') {
    const {data: v} = await sb.from('visszajelzesek').select('user_id, valasz, nyelv').eq('id', vj).maybeSingle();
    if (!v?.user_id || !v.valasz) return valasz({osszes: 0, kuldve: 0});
    const {data: vs} = await sb.from('push_feliratkozasok').select('id, endpoint, p256dh, auth, nyelv').eq('user_id', v.user_id);
    const SZ: Record<string, string> = {hu: 'Válaszoltunk a visszajelzésedre.', en: 'We replied to your feedback.', de: 'Wir haben auf dein Feedback geantwortet.', fr: 'Nous avons répondu à votre message.', zh: '我们已回复你的反馈。'};
    return valasz(await kuld(vs || [], s => ({cim: 'Gördülünk', szoveg: (SZ[s.nyelv || 'hu'] || SZ.hu) + ' ' + String(v.valasz).slice(0, 120), url: './#vj', tag: 'vj-' + vj}), 7 * 86400));
  }

  let q = sb.from('push_feliratkozasok').select('id, endpoint, p256dh, auth');
  q = mod === 'proba' ? q.eq('user_id', user.id) : q.eq('hirek', true);
  const {data: subs, error} = await q;
  if (error) return valasz({hiba: error.message}, 500);
  if (mod === 'szam') return valasz({osszes: subs.length});

  const c = String(cim).trim().slice(0, 80), sz = String(szoveg).trim().slice(0, 240);
  if (!c || !sz) return valasz({hiba: 'A cím és a szöveg kötelező.'}, 400);
  const u = /^(\.\/|https:\/\/gordulunk\.hu\/)/.test(url) ? String(url).slice(0, 300) : './';
  if (mod === 'mindenki') {
    // véletlen dupla kattintás ellen: 2 percen belül ugyanazt nem küldjük ki újra
    const {data: utolso} = await sb.from('korlevelek').select('cim, szoveg, letrehozva').order('letrehozva', {ascending: false}).limit(1).maybeSingle();
    if (utolso && utolso.cim === c && utolso.szoveg === sz && Date.now() - new Date(utolso.letrehozva).getTime() < 120e3)
      return valasz({hiba: 'Ezt az értesítést az imént már kiküldted.'}, 409);
  }
  const r = await kuld(subs, () => ({cim: c, szoveg: sz, url: u, tag: 'hir-' + Date.now()}));
  if (mod === 'mindenki') await sb.from('korlevelek').insert({cim: c, szoveg: sz, url: u, kuldve: r.kuldve, sikertelen: r.sikertelen, kuldo: user.id});
  return valasz(r);
});

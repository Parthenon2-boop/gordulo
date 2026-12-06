// Gördülünk – push-értesítés a jelölés szerzőjének, ha valaki hozzászól, vagy jelzi, hogy „Már nem így van”;
// hozzászóláskor azoknak is, akik korábban hozzászóltak ugyanahhoz a helyhez (válasz).
// Új ideiglenes akadálynál (tip 'akadaly'): akik a közelét figyelik (figyelt_kornyekek), és akiknek a riasztós sétája mellette megy (setak).
// Az adatbázis triggere hívja (public.push_ertesit, pg_net), az x-titok fejléccel; JWT-ellenőrzés nélkül telepítendő:
//   supabase functions deploy ertesit --no-verify-jwt
// Titkok (supabase secrets set …): VAPID_PUBLIC, VAPID_PRIVATE, ERTESITO_TITOK
import webpush from 'npm:web-push@3.6.7';
import {createClient} from 'npm:@supabase/supabase-js@2.86.0';

// szerverkulcs: az új fajta (sb_secret_…, SUPABASE_SECRET_KEYS) ha van, különben a régi service_role
function szerverKulcs(): string {
  try { const t = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); const k = t.default || Object.values(t)[0]; if (k) return String(k); } catch (_) { /* nincs */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, szerverKulcs(), {auth: {persistSession: false, autoRefreshToken: false}});
webpush.setVapidDetails('https://gordulunk.hu', Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!);

type Fajta = 'hsz' | 'marnem' | 'valasz' | 'kornyek' | 'seta' | 'program';
const SZOVEG: Record<string, Record<Fajta | 'cim', string>> = {
  hu: {cim: 'Gördülünk', hsz: 'Új hozzászólás a jelölésednél: {0}', marnem: 'Valaki jelezte, hogy már nem így van: {0}', valasz: 'Új hozzászólás ott, ahová te is írtál: {0}',
       program: '⏰ 2 órán belül kezdődik: {0} ({1})', kornyek: '⚠️ Új akadály a figyelt környékeden ({1}): {0}', seta: '⚠️ Új akadály a sétád mentén ({1}): {0}'},
  en: {cim: 'Gördülünk', hsz: 'New comment on your marker: {0}', marnem: 'Someone reported it is no longer like this: {0}', valasz: 'New comment where you also commented: {0}',
       program: '⏰ Starting within 2 hours: {0} ({1})', kornyek: '⚠️ New obstacle in your watched area ({1}): {0}', seta: '⚠️ New obstacle along your walk ({1}): {0}'},
  de: {cim: 'Gördülünk', hsz: 'Neuer Kommentar zu deiner Markierung: {0}', marnem: 'Jemand meldet, dass es nicht mehr so ist: {0}', valasz: 'Neuer Kommentar, wo du auch kommentiert hast: {0}',
       program: '⏰ Beginnt in weniger als 2 Stunden: {0} ({1})', kornyek: '⚠️ Neues Hindernis in deiner beobachteten Gegend ({1}): {0}', seta: '⚠️ Neues Hindernis an deinem Spaziergang ({1}): {0}'},
  fr: {cim: 'Gördülünk', hsz: 'Nouveau commentaire sur votre repère : {0}', marnem: 'Quelqu’un signale que ce n’est plus le cas : {0}', valasz: 'Nouveau commentaire là où vous avez commenté : {0}',
       program: '⏰ Commence dans moins de 2 heures : {0} ({1})', kornyek: '⚠️ Nouvel obstacle dans votre zone suivie ({1}) : {0}', seta: '⚠️ Nouvel obstacle le long de votre promenade ({1}) : {0}'},
  zh: {cim: 'Gördülünk', hsz: '你的标记有新评论：{0}', marnem: '有人反映情况已经改变：{0}', valasz: '你评论过的地方有新评论：{0}',
       program: '⏰ 2小时内开始：{0}（{1}）', kornyek: '⚠️ 你关注的区域（{1}）有新障碍：{0}', seta: '⚠️ 你的散步路线（{1}）旁有新障碍：{0}'},
};

// távolság méterben (kis távolságokra elég pontos)
const tavM = (a: number[], b: number[]) => { const k = Math.cos(a[0] * Math.PI / 180); return Math.hypot(a[0] - b[0], (a[1] - b[1]) * k) * 111320; };
// pont és szakasz távolsága (síkban, méterre átszámolva)
function szakaszTav(p: number[], a: number[], b: number[]) {
  const k = Math.cos(p[0] * Math.PI / 180), ax = (a[1] - p[1]) * k, ay = a[0] - p[0], bx = (b[1] - p[1]) * k, by = b[0] - p[0];
  const dx = bx - ax, dy = by - ay, h = dx * dx + dy * dy;
  const t = h ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / h)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy) * 111320;
}

async function kuld(cimzett: Map<string, {f: Fajta; hol?: string}>, nev: string, jeloles: string | null, url?: string) {
  if (!cimzett.size) return new Response('nincs teendő');
  const {data: subs, error} = await sb.from('push_feliratkozasok').select('id, endpoint, p256dh, auth, nyelv, user_id').in('user_id', [...cimzett.keys()]);
  if (error) return new Response('adatbázis: ' + error.message, {status: 500});
  let kuldve = 0;
  for (const s of subs || []) {
    const sz = SZOVEG[s.nyelv] || SZOVEG.hu, c = cimzett.get(s.user_id)!;
    const uzenet = JSON.stringify({cim: sz.cim, szoveg: sz[c.f].replace('{0}', nev).replace('{1}', c.hol || ''), jeloles, ...(url ? {url, tag: 'p-' + url} : {})});
    try {
      await webpush.sendNotification({endpoint: s.endpoint, keys: {p256dh: s.p256dh, auth: s.auth}}, uzenet, {TTL: 86400});
      kuldve++;
    } catch (e) {
      // lejárt vagy visszavont feliratkozás: töröljük
      const kod = (e as {statusCode?: number}).statusCode;
      if (kod === 404 || kod === 410) await sb.from('push_feliratkozasok').delete().eq('id', s.id);
    }
  }
  return new Response(JSON.stringify({kuldve}), {headers: {'Content-Type': 'application/json'}});
}

async function akadaly(jeloles: string, szerzo: string) {
  const {data: j} = await sb.from('jelolesek').select('nev, szerzo, rejtett, tipus, geom').eq('id', jeloles).maybeSingle();
  if (!j || j.rejtett || j.tipus !== 'akadaly' || j.geom?.type !== 'Point') return new Response('nincs teendő');
  const p = [j.geom.coordinates[1], j.geom.coordinates[0]];
  const cimzett = new Map<string, {f: Fajta; hol?: string}>();
  // figyelt környékek (legfeljebb 5 km sugár → ±0,05° előszűrés)
  const {data: k} = await sb.from('figyelt_kornyekek').select('user_id, nev, lat, lng, sugar_m')
    .gte('lat', p[0] - 0.05).lte('lat', p[0] + 0.05).gte('lng', p[1] - 0.075).lte('lng', p[1] + 0.075);
  for (const r of k || []) if (r.user_id !== szerzo && tavM(p, [r.lat, r.lng]) <= r.sugar_m && !cimzett.has(r.user_id)) cimzett.set(r.user_id, {f: 'kornyek', hol: r.nev});
  // riasztós séták: legfeljebb 60 m-re a vonaltól
  const {data: s} = await sb.from('setak').select('szerzo, nev, geom').eq('riaszt', true).eq('rejtett', false)
    .lte('min_lat', p[0] + 0.001).gte('max_lat', p[0] - 0.001).lte('min_lng', p[1] + 0.0015).gte('max_lng', p[1] - 0.0015);
  for (const r of s || []) {
    if (r.szerzo === szerzo || cimzett.has(r.szerzo)) continue;
    const c = (r.geom?.coordinates || []).map((x: number[]) => [x[1], x[0]]);
    for (let i = 1; i < c.length; i++) if (szakaszTav(p, c[i - 1], c[i]) <= 60) { cimzett.set(r.szerzo, {f: 'seta', hol: r.nev}); break; }
  }
  return kuld(cimzett, j.nev, jeloles);
}

// program-emlékeztetők (pg_cron: public.program_emlekeztetok), lista: [{esemeny, user_id}]
async function programok(lista: {esemeny: number; user_id: string}[]) {
  const ids = [...new Set(lista.map(x => x.esemeny))].slice(0, 200);
  if (!ids.length) return new Response('nincs teendő');
  const {data: es} = await sb.from('esemenyek').select('id, cim, kezd, hely_nev').in('id', ids);
  let kuldve = 0;
  for (const e of es || []) {
    const ido = new Date(e.kezd).toLocaleTimeString('hu-HU', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Budapest'});
    const cimzett = new Map<string, {f: Fajta; hol?: string}>();
    for (const x of lista) if (x.esemeny === e.id) cimzett.set(x.user_id, {f: 'program', hol: ido + (e.hely_nev ? ', ' + e.hely_nev : '')});
    const r = await kuld(cimzett, e.cim, null, './?m=program&p=' + e.id);
    try { kuldve += (await r.json()).kuldve || 0; } catch (_) { /* nincs feliratkozás */ }
  }
  return new Response(JSON.stringify({kuldve}), {headers: {'Content-Type': 'application/json'}});
}

Deno.serve(async req => {
  if (req.headers.get('x-titok') !== Deno.env.get('ERTESITO_TITOK')) return new Response('tilos', {status: 403});
  const body = await req.json();
  const {tip, jeloles, szerzo} = body;
  if (tip === 'akadaly' && jeloles) return akadaly(jeloles, szerzo);
  if (tip === 'programok') return programok(body.lista || []);
  if (!['hsz', 'marnem'].includes(tip) || !jeloles) return new Response('rossz kérés', {status: 400});
  const {data: j} = await sb.from('jelolesek').select('nev, szerzo, rejtett').eq('id', jeloles).maybeSingle();
  // a saját hozzászólásodról / jelzésedről nem szólunk
  if (!j || j.rejtett) return new Response('nincs teendő');
  // címzettek: a jelölés szerzője, hozzászólásnál a korábbi hozzászólók is (a mostani szerzőt kivéve)
  const cimzett = new Map<string, {f: Fajta}>();
  if (j.szerzo !== szerzo) cimzett.set(j.szerzo, {f: tip});
  if (tip === 'hsz') {
    const {data: korabbi} = await sb.from('hozzaszolasok').select('szerzo').eq('jeloles', jeloles).eq('rejtett', false);
    for (const k of korabbi || []) if (k.szerzo !== szerzo && !cimzett.has(k.szerzo)) cimzett.set(k.szerzo, {f: 'valasz'});
  }
  return kuld(cimzett, j.nev, jeloles);
});

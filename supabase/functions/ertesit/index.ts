// Gördülünk – push-értesítés a jelölés szerzőjének, ha valaki hozzászól, vagy jelzi, hogy „Már nem így van”;
// hozzászóláskor azoknak is, akik korábban hozzászóltak ugyanahhoz a helyhez (válasz).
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

const SZOVEG: Record<string, {hsz: string; marnem: string; valasz: string; cim: string}> = {
  hu: {cim: 'Gördülünk', hsz: 'Új hozzászólás a jelölésednél: {0}', marnem: 'Valaki jelezte, hogy már nem így van: {0}', valasz: 'Új hozzászólás ott, ahová te is írtál: {0}'},
  en: {cim: 'Gördülünk', hsz: 'New comment on your marker: {0}', marnem: 'Someone reported it is no longer like this: {0}', valasz: 'New comment where you also commented: {0}'},
  de: {cim: 'Gördülünk', hsz: 'Neuer Kommentar zu deiner Markierung: {0}', marnem: 'Jemand meldet, dass es nicht mehr so ist: {0}', valasz: 'Neuer Kommentar, wo du auch kommentiert hast: {0}'},
  fr: {cim: 'Gördülünk', hsz: 'Nouveau commentaire sur votre repère : {0}', marnem: 'Quelqu’un signale que ce n’est plus le cas : {0}', valasz: 'Nouveau commentaire là où vous avez commenté : {0}'},
  zh: {cim: 'Gördülünk', hsz: '你的标记有新评论：{0}', marnem: '有人反映情况已经改变：{0}', valasz: '你评论过的地方有新评论：{0}'},
};

Deno.serve(async req => {
  if (req.headers.get('x-titok') !== Deno.env.get('ERTESITO_TITOK')) return new Response('tilos', {status: 403});
  const {tip, jeloles, szerzo} = await req.json();
  if (!['hsz', 'marnem'].includes(tip) || !jeloles) return new Response('rossz kérés', {status: 400});
  const {data: j} = await sb.from('jelolesek').select('nev, szerzo, rejtett').eq('id', jeloles).maybeSingle();
  // a saját hozzászólásodról / jelzésedről nem szólunk
  if (!j || j.rejtett) return new Response('nincs teendő');
  // címzettek: a jelölés szerzője, hozzászólásnál a korábbi hozzászólók is (a mostani szerzőt kivéve)
  const cimzett = new Map<string, 'hsz' | 'marnem' | 'valasz'>();
  if (j.szerzo !== szerzo) cimzett.set(j.szerzo, tip);
  if (tip === 'hsz') {
    const {data: korabbi} = await sb.from('hozzaszolasok').select('szerzo').eq('jeloles', jeloles).eq('rejtett', false);
    for (const k of korabbi || []) if (k.szerzo !== szerzo && !cimzett.has(k.szerzo)) cimzett.set(k.szerzo, 'valasz');
  }
  if (!cimzett.size) return new Response('nincs teendő');
  const {data: subs, error} = await sb.from('push_feliratkozasok').select('id, endpoint, p256dh, auth, nyelv, user_id').in('user_id', [...cimzett.keys()]);
  if (error) return new Response('adatbázis: ' + error.message, {status: 500});
  let kuldve = 0;
  for (const s of subs || []) {
    const sz = SZOVEG[s.nyelv] || SZOVEG.hu;
    const uzenet = JSON.stringify({cim: sz.cim, szoveg: sz[cimzett.get(s.user_id)!].replace('{0}', j.nev), jeloles});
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
});

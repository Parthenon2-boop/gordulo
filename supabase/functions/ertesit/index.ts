// Gördülünk – push-értesítés a jelölés szerzőjének, ha valaki hozzászól, vagy jelzi, hogy „Már nem így van”.
// Az adatbázis triggere hívja (public.push_ertesit, pg_net), az x-titok fejléccel; JWT-ellenőrzés nélkül telepítendő:
//   supabase functions deploy ertesit --no-verify-jwt
// Titkok (supabase secrets set …): VAPID_PUBLIC, VAPID_PRIVATE, ERTESITO_TITOK
import webpush from 'npm:web-push@3.6.7';
import {createClient} from 'npm:@supabase/supabase-js@2.45.4';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails('https://gordulunk.hu', Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!);

const SZOVEG: Record<string, {hsz: string; marnem: string; cim: string}> = {
  hu: {cim: 'Gördülünk', hsz: 'Új hozzászólás a jelölésednél: {0}', marnem: 'Valaki jelezte, hogy már nem így van: {0}'},
  en: {cim: 'Gördülünk', hsz: 'New comment on your marker: {0}', marnem: 'Someone reported it is no longer like this: {0}'},
  de: {cim: 'Gördülünk', hsz: 'Neuer Kommentar zu deiner Markierung: {0}', marnem: 'Jemand meldet, dass es nicht mehr so ist: {0}'},
  fr: {cim: 'Gördülünk', hsz: 'Nouveau commentaire sur votre repère : {0}', marnem: 'Quelqu’un signale que ce n’est plus le cas : {0}'},
  zh: {cim: 'Gördülünk', hsz: '你的标记有新评论：{0}', marnem: '有人反映情况已经改变：{0}'},
};

Deno.serve(async req => {
  if (req.headers.get('x-titok') !== Deno.env.get('ERTESITO_TITOK')) return new Response('tilos', {status: 403});
  const {tip, jeloles, szerzo} = await req.json();
  if (!['hsz', 'marnem'].includes(tip) || !jeloles) return new Response('rossz kérés', {status: 400});
  const {data: j} = await sb.from('jelolesek').select('nev, szerzo, rejtett').eq('id', jeloles).maybeSingle();
  // a saját hozzászólásodról / jelzésedről nem szólunk
  if (!j || j.rejtett || j.szerzo === szerzo) return new Response('nincs teendő');
  const {data: subs} = await sb.from('push_feliratkozasok').select('id, endpoint, p256dh, auth, nyelv').eq('user_id', j.szerzo);
  let kuldve = 0;
  for (const s of subs || []) {
    const sz = SZOVEG[s.nyelv] || SZOVEG.hu;
    const uzenet = JSON.stringify({cim: sz.cim, szoveg: sz[tip as 'hsz' | 'marnem'].replace('{0}', j.nev), jeloles});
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

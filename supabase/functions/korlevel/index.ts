// Gördülünk – push-értesítés (körlevél) mindenkinek, aki a hírekre is feliratkozott. Az admin felület (docs/admin.html) hívja.
// A hívó bejelentkezett felhasználó JWT-jével jön, a függvény maga ellenőrzi (getUser), csak moderátor küldhet. Telepítés:
//   supabase functions deploy korlevel --no-verify-jwt
// Titkok: VAPID_PUBLIC, VAPID_PRIVATE (ugyanazok, mint az ertesit függvénynél)
// Kérés: {cim, szoveg, url, mod: 'szam' | 'proba' | 'mindenki'}, vagy {mod: 'valasz', vj: <visszajelzés id>}: szól a beküldőnek, hogy válaszoltunk
import webpush from 'npm:web-push@3.6.7';
import {createClient} from 'npm:@supabase/supabase-js@2.45.4';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const sb = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails('https://gordulunk.hu', Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!);

const CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-region', 'Access-Control-Allow-Methods': 'POST, OPTIONS'};
const valasz = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {...CORS, 'Content-Type': 'application/json'}});

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: CORS});
  if (req.method !== 'POST') return valasz({hiba: 'csak POST'}, 405);

  // ki hív? csak moderátor küldhet
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const {data: {user}} = await sb.auth.getUser(jwt);
  if (!user) return valasz({hiba: 'Lépj be újra.'}, 401);
  const {data: prof} = await sb.from('profiles').select('moderator').eq('id', user.id).maybeSingle();
  if (!prof?.moderator) return valasz({hiba: 'Ehhez admin jog kell.'}, 403);

  const {cim = '', szoveg = '', url = './', mod = 'szam', vj = null} = await req.json().catch(() => ({}));

  if (mod === 'valasz') {
    const {data: v} = await sb.from('visszajelzesek').select('user_id, valasz, nyelv').eq('id', vj).maybeSingle();
    if (!v?.user_id || !v.valasz) return valasz({osszes: 0, kuldve: 0});
    const {data: vs} = await sb.from('push_feliratkozasok').select('id, endpoint, p256dh, auth, nyelv').eq('user_id', v.user_id);
    const SZ: Record<string, string> = {hu: 'Válaszoltunk a visszajelzésedre.', en: 'We replied to your feedback.', de: 'Wir haben auf dein Feedback geantwortet.', fr: 'Nous avons répondu à votre message.', zh: '我们已回复你的反馈。'};
    let k = 0;
    for (const s of vs || []) {
      try {
        await webpush.sendNotification({endpoint: s.endpoint, keys: {p256dh: s.p256dh, auth: s.auth}},
          JSON.stringify({cim: 'Gördülünk', szoveg: (SZ[s.nyelv] || SZ.hu) + ' ' + String(v.valasz).slice(0, 120), url: './#vj', tag: 'vj-' + vj}), {TTL: 7 * 86400});
        k++;
      } catch (e) {
        const kod = (e as {statusCode?: number}).statusCode;
        if (kod === 404 || kod === 410) await sb.from('push_feliratkozasok').delete().eq('id', s.id);
      }
    }
    return valasz({osszes: (vs || []).length, kuldve: k});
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

  const uzenet = JSON.stringify({cim: c, szoveg: sz, url: u, tag: 'hir-' + Date.now()});
  let kuldve = 0, sikertelen = 0;
  for (let i = 0; i < subs.length; i += 50) {
    await Promise.all(subs.slice(i, i + 50).map(async s => {
      try {
        await webpush.sendNotification({endpoint: s.endpoint, keys: {p256dh: s.p256dh, auth: s.auth}}, uzenet, {TTL: 3 * 86400});
        kuldve++;
      } catch (e) {
        sikertelen++;
        const kod = (e as {statusCode?: number}).statusCode;
        if (kod === 404 || kod === 410) await sb.from('push_feliratkozasok').delete().eq('id', s.id);   // lejárt feliratkozás
      }
    }));
  }
  if (mod === 'mindenki') await sb.from('korlevelek').insert({cim: c, szoveg: sz, url: u, kuldve, sikertelen, kuldo: user.id});
  return valasz({osszes: subs.length, kuldve, sikertelen});
});

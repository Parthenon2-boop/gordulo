/* Gördülünk – partneroldal és partnerfiók (partner.html)
   Táblák/függvények (már élesben): partner_igenyek, partner_kezelok, partner_megtekintes, esemenyek,
   rpc partner_frissit; logó a 'tartalom' tároló partner/<jelölés>/ mappájába. */
const $ = id => document.getElementById(id);
const fiok = $('fiok');
const TIPUS = {jatszoter: 'Játszótér', pelenkazo: 'Pelenkázó', szoptato: 'Szoptatóhely', csaladbarat: 'Családbarát hely'};
const IGENYELHETO = Object.keys(TIPUS);
const OSM_TIP = {j: 'jatszoter', p: 'pelenkazo', s: 'szoptato'};
const VEND = {k: 'Kávézó', e: 'Étterem', c: 'Cukrászda'};
const PROG_KAT = {ringato: ['🎵', 'Ringató, zenés foglalkozás'], babauszas: ['🏊', 'Babaúszás'], foglalkozas: ['🧸', 'Baba-mama foglalkozás'], kozosseg: ['☕', 'Baba-mama klub, találkozó'],
  piac: ['🛍️', 'Bababörze, piac'], eloadas: ['🎤', 'Előadás, tanácsadás'], szabadteri: ['🌳', 'Szabadtéri program'], egyeb: ['📅', 'Egyéb program']};
const PNAPOK = [['Mo', 'Hétfő'], ['Tu', 'Kedd'], ['We', 'Szerda'], ['Th', 'Csütörtök'], ['Fr', 'Péntek'], ['Sa', 'Szombat'], ['Su', 'Vasárnap']];

let user = null, mode = 'be', authUzenet = '';
let helyek = [], igenyek = [], nezes = {}, progok = {}, nyitott = null; // nyitott = {id, mit: 'adatlap'|'programok'|'progUj', ...}
let keres = {q: '', l: [], valasztott: null}, osmLista = null;

const hiba = e => {
  const m = String(e?.message || e || '');
  if (/Invalid login/i.test(m)) return 'Hibás e-mail-cím vagy jelszó.';
  if (/not confirmed/i.test(m)) return 'Még nem erősítetted meg az e-mail-címedet. Nézd meg a postafiókodat.';
  if (/already registered/i.test(m)) return 'Ezzel az e-mail-címmel már van fiók. Lépj be.';
  if (/Password should/i.test(m)) return 'A jelszó legalább 6 karakter legyen.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Nincs internetkapcsolat. Próbáld újra.';
  if (/rate limit/i.test(m)) return 'Túl sok próbálkozás. Várj egy kicsit.';
  return m || 'Valami nem sikerült. Próbáld újra.';
};
const nyitvaBont = s => {
  const o = {};
  for (const r of String(s || '').split(';')) {
    const m = /^\s*(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?\s+(\d\d:\d\d)-(\d\d:\d\d)\s*$/.exec(r); if (!m) continue;
    const a = PNAPOK.findIndex(n => n[0] === m[1]), b = m[2] ? PNAPOK.findIndex(n => n[0] === m[2]) : a;
    for (let i = a; i <= b; i++) o[PNAPOK[i][0]] = [m[3], m[4]];
  }
  return o;
};
const nyitvaOsszerak = o => {
  const r = []; let i = 0;
  while (i < 7) {
    const v = o[PNAPOK[i][0]]; if (!v) { i++; continue; }
    let j = i; while (j + 1 < 7 && o[PNAPOK[j + 1][0]] && o[PNAPOK[j + 1][0]].join() === v.join()) j++;
    r.push(PNAPOK[i][0] + (j > i ? '-' + PNAPOK[j][0] : '') + ' ' + v[0] + '-' + v[1]); i = j + 1;
  }
  return r.join('; ');
};
const progIdo = e => {
  const k = new Date(e.kezd), v = e.vege ? new Date(e.vege) : null;
  return k.toLocaleDateString('hu-HU', {month: 'long', day: 'numeric', weekday: 'short'}) + ' ' + k.toLocaleTimeString('hu-HU', {hour: '2-digit', minute: '2-digit'}) + (v ? '–' + v.toLocaleTimeString('hu-HU', {hour: '2-digit', minute: '2-digit'}) : '');
};
function logoKicsinyit(f, max = 400) {
  return new Promise((ok, rossz) => {
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const sc = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      cv.toBlob(b => b ? ok({blob: b, prev: cv.toDataURL('image/jpeg', .7)}) : rossz(new Error('kép')), 'image/jpeg', .85);
    };
    im.onerror = () => { URL.revokeObjectURL(url); rossz(new Error('kép')); };
    im.src = url;
  });
}

/* ---------- betöltés ---------- */
async function betolt() {
  const [k, ig] = await Promise.all([
    tsb.from('partner_kezelok').select('jeloles').eq('user_id', user.id),
    tsb.from('partner_igenyek').select('*, jelolesek!partner_igenyek_jeloles_fkey(nev)').eq('user_id', user.id).order('letrehozva', {ascending: false})]);
  if (k.error) throw k.error;
  igenyek = ig.data || [];
  const ids = (k.data || []).map(x => x.jeloles);
  helyek = []; nezes = {}; progok = {};
  if (!ids.length) return;
  const tol = new Date(Date.now() - 29 * 86400e3).toISOString().slice(0, 10);
  const [h, n, p] = await Promise.all([
    tsb.from('jelolesek_osszes').select('id, nev, tipus, partner, partner_info, min_lat, min_lng').in('id', ids),
    tsb.from('partner_megtekintes').select('jeloles, nap, db').in('jeloles', ids).gte('nap', tol),
    tsb.from('esemenyek').select('*').in('jeloles', ids).gte('kezd', new Date(Date.now() - 86400e3).toISOString()).order('kezd')]);
  if (h.error) throw h.error;
  helyek = (h.data || []).sort((a, b) => a.nev.localeCompare(b.nev, 'hu'));
  for (const x of n.data || []) (nezes[x.jeloles] ||= {})[x.nap] = x.db;
  for (const x of p.data || []) (progok[x.jeloles] ||= []).push(x);
}

/* ---------- megjelenítés ---------- */
function render() {
  if (!user) return renderAuth();
  fiok.innerHTML = `<div class="pfej"><div><h2>Partnerfiókom</h2><p class="mute">Belépve: <b>${tEsc(user.email)}</b></p></div>
    <button type="button" class="btn kicsi" data-a="ki">Kilépés</button></div>
    ${helyek.length ? helyek.map(helyKartya).join('') : `<div class="pdoboz"><p><b>Még nincs partnerhelyed.</b></p><p class="mute">Keresd meg lent az üzletedet vagy intézményedet, és küldd el az igénylést. Jóváhagyás után itt szerkesztheted az adatlapját.</p></div>`}
    ${igenyLista()}
    <h3 id="igenyles" class="pcim">➕ Új hely igénylése</h3>
    ${igenyUrlap()}`;
}
function sparkline(id) {
  const n = nezes[id] || {}, napok = [];
  for (let i = 29; i >= 0; i--) { const d = new Date(Date.now() - i * 86400e3).toISOString().slice(0, 10); napok.push([d, n[d] || 0]); }
  const max = Math.max(1, ...napok.map(x => x[1])), ossz = napok.reduce((a, x) => a + x[1], 0);
  return `<div class="pstat"><div><b class="pszam">${ossz}</b> <span class="mute">megtekintés az elmúlt 30 napban</span></div>
    <div class="psav" role="img" aria-label="Napi megtekintések az elmúlt 30 napban, legtöbb egy nap alatt: ${max}">${napok.map(([d, v]) => `<i style="height:${Math.max(4, Math.round(v / max * 100))}%" title="${tEsc(new Date(d).toLocaleDateString('hu-HU', {month: 'short', day: 'numeric'}))}: ${v}"${v ? '' : ' class="nulla"'}></i>`).join('')}</div></div>`;
}
function helyKartya(h) {
  const p = h.partner_info || {}, ny = nyitott?.id === h.id ? nyitott : null, pl = progok[h.id] || [];
  return `<section class="phely" id="h-${h.id}">
    <div class="phfej">${p.logo ? `<img src="${tEsc(kepUrl(p.logo))}" alt="" class="plogo">` : '<span class="plogo ures">⭐</span>'}
      <div class="phnev"><h3>${tEsc(h.nev)}</h3><p class="mute">${TIPUS[h.tipus] || 'Hely'} · ${h.partner ? '<span class="cimke arany">⭐ Bababarát partner</span>' : '<span class="cimke">nem partner</span>'}</p></div></div>
    ${sparkline(h.id)}
    <p class="mute pkis">${p.leiras ? tEsc(p.leiras.slice(0, 160)) + (p.leiras.length > 160 ? '…' : '') : 'Még nincs bemutatkozás – töltsd ki az adatlapot, hogy a szülők tudják, mire számíthatnak.'}</p>
    <div class="sor"><button type="button" class="btn${ny?.mit === 'adatlap' ? ' pri' : ''}" data-a="adatlap" data-id="${h.id}">📝 Adatlap</button>
      <button type="button" class="btn${ny?.mit === 'programok' || ny?.mit === 'progUj' ? ' pri' : ''}" data-a="programok" data-id="${h.id}">📅 Programok${pl.length ? ` (${pl.length})` : ''}</button>
      <a class="btn" href="./#j=${h.id}">🗺️ A térképen</a>
      <a class="btn" href="partner-plakat.html" target="_blank">🖨️ Plakát</a></div>
    ${ny?.mit === 'adatlap' ? adatlapUrlap(h) : ny?.mit === 'programok' ? programLista(h) : ny?.mit === 'progUj' ? programUrlap(h) : ''}
  </section>`;
}
function adatlapUrlap(h) {
  const d = nyitott;
  const logo = d.logoPrev || (d.logo ? kepUrl(d.logo) : '');
  return `<form class="purlap" data-f="adatlap">
    <label class="f" for="psLeir">Bemutatkozás</label><textarea id="psLeir" data-p="leiras" maxlength="600" rows="4" placeholder="pl. Pelenkázó, etetőszék, játszósarok; babakocsival a bejárat akadálymentes.">${tEsc(d.leiras)}</textarea>
    <label class="f" for="psKedv">Kedvezmény a Gördülünk-felhasználóknak <span class="mute">(nem kötelező)</span></label><input type="text" id="psKedv" data-p="kedvezmeny" maxlength="200" value="${tEsc(d.kedvezmeny)}" placeholder="pl. 10% kedvezmény a babás menüből">
    <div class="ket"><div><label class="f" for="psLink">Weboldal</label><input type="url" id="psLink" data-p="link" maxlength="300" value="${tEsc(d.link)}" placeholder="https://"></div>
      <div><label class="f" for="psTel">Telefon</label><input type="tel" id="psTel" data-p="telefon" maxlength="40" value="${tEsc(d.telefon)}"></div></div>
    <fieldset class="nyszerk"><legend class="f">Nyitvatartás</legend>${PNAPOK.map(([k, n]) => { const v = d.nyitva[k]; return `<div class="nysor"><label><input type="checkbox" data-nyk="${k}"${v ? ' checked' : ''}> ${n}</label>
      <input type="time" data-nyt="${k}" value="${v ? v[0] : '09:00'}" aria-label="${n} nyitás"${v ? '' : ' disabled'}><span>–</span><input type="time" data-nyi="${k}" value="${v ? v[1] : '18:00'}" aria-label="${n} zárás"${v ? '' : ' disabled'}></div>`; }).join('')}</fieldset>
    <label class="f">Logó</label>
    <div class="sor" style="align-items:center">${logo ? `<img src="${tEsc(logo)}" alt="A jelenlegi logó" class="plogo">` : ''}<label class="btn">🖼️ Logó feltöltése<input type="file" id="psLogo" accept="image/*" hidden></label></div>
    <p class="uzi" id="psMsg" role="status"></p>
    <div class="sor"><button type="submit" class="btn pri">Mentés</button><button type="button" class="btn" data-a="bezar">Mégse</button></div>
  </form>`;
}
function programLista(h) {
  const l = progok[h.id] || [];
  return `<div class="purlap">${l.length ? `<ul class="plista">${l.map(e => `<li><span class="pik">${PROG_KAT[e.kategoria]?.[0] || '📅'}</span><div><b>${tEsc(e.cim)}</b><div class="mute pkis">${tEsc(progIdo(e))} · ${e.allapot === 'jovahagyva' ? '✅ kint van' : e.allapot === 'fuggo' ? '⏳ jóváhagyásra vár' : '✖ elutasítva'}</div></div>
      ${e.szerzo === user.id ? `<span class="sor"><button type="button" class="btn kicsi" data-a="progSzerk" data-id="${h.id}" data-e="${e.id}">Szerkesztés</button><button type="button" class="btn kicsi vesz" data-a="progTorol" data-id="${h.id}" data-e="${e.id}">Törlés</button></span>` : ''}</li>`).join('')}</ul>`
    : '<p class="mute">Nincs közelgő program ezen a helyen.</p>'}
    <p class="mute pkis">A partnerhelyedre beküldött program jóváhagyás nélkül, rögtön megjelenik a térkép Programok részében, és a környéken figyelő szülők értesítést kaphatnak róla.</p>
    <div class="sor"><button type="button" class="btn pri" data-a="progUj" data-id="${h.id}">➕ Új program</button><button type="button" class="btn" data-a="bezar">Bezárás</button></div></div>`;
}
function programUrlap(h) {
  const d = nyitott.prog;
  return `<form class="purlap" data-f="prog">
    <label class="f" for="pgCim">Cím</label><input type="text" id="pgCim" data-m="cim" maxlength="120" required value="${tEsc(d.cim)}" placeholder="pl. Ringató a kávézóban">
    <label class="f" for="pgKat">Fajta</label><select id="pgKat" data-m="kategoria">${Object.entries(PROG_KAT).map(([k, [ik, n]]) => `<option value="${k}"${d.kategoria === k ? ' selected' : ''}>${ik} ${n}</option>`).join('')}</select>
    <div class="ket3"><div><label class="f" for="pgNap">Nap</label><input type="date" id="pgNap" data-m="nap" required value="${d.nap}"></div>
      <div><label class="f" for="pgTol">Kezdés</label><input type="time" id="pgTol" data-m="tol" required value="${d.tol}"></div>
      <div><label class="f" for="pgIg">Vége</label><input type="time" id="pgIg" data-m="ig" value="${d.ig}"></div></div>
    <div class="ket"><div><label class="f" for="pgAr">Ár</label><input type="text" id="pgAr" data-m="ar" maxlength="60" value="${tEsc(d.ar)}" placeholder="pl. ingyenes, 2000 Ft"></div>
      <div><label class="f" for="pgKor">Korosztály</label><input type="text" id="pgKor" data-m="korosztaly" maxlength="60" value="${tEsc(d.korosztaly)}" placeholder="pl. 0–3 év"></div></div>
    <label class="f" for="pgLink">Weboldal, jelentkezés <span class="mute">(nem kötelező)</span></label><input type="url" id="pgLink" data-m="link" maxlength="300" value="${tEsc(d.link)}" placeholder="https://">
    <label class="f" for="pgLeir">Leírás</label><textarea id="pgLeir" data-m="leiras" maxlength="2000" rows="4" placeholder="Mi lesz ott? Kell-e jelentkezni? Babakocsival hogy lehet bejutni?">${tEsc(d.leiras)}</textarea>
    <p class="mute pkis">Helyszín: <b>${tEsc(h.nev)}</b></p>
    <p class="uzi" id="pgMsg" role="status"></p>
    <div class="sor"><button type="submit" class="btn pri">${d.id ? 'Mentés' : 'Közzéteszem'}</button><button type="button" class="btn" data-a="programok" data-id="${h.id}">Mégse</button></div>
  </form>`;
}
function igenyLista() {
  const l = igenyek.filter(i => i.allapot !== 'elfogadva' || !helyek.some(h => h.id === i.jeloles));
  if (!l.length) return '';
  return `<h3 class="pcim">📨 Igényléseim</h3><ul class="plista">${l.map(i => `<li><span class="pik">${i.allapot === 'fuggo' ? '⏳' : i.allapot === 'elfogadva' ? '✅' : '✖'}</span>
    <div><b>${tEsc(i.jelolesek?.nev || i.osm_nev || i.cegnev)}</b><div class="mute pkis">${datum(i.letrehozva)} · ${i.allapot === 'fuggo' ? 'elbírálásra vár – hamarosan jelentkezünk' : i.allapot === 'elfogadva' ? 'elfogadva' : 'most nem fogadtuk el; ha kérdésed van, írj nekünk'}</div></div></li>`).join('')}</ul>`;
}
function igenyUrlap() {
  const v = keres.valasztott;
  if (v) return `<form class="pdoboz" data-f="igeny">
    <p><b>${tEsc(v.nev)}</b> <span class="mute">· ${tEsc(v.fajta)}</span> <button type="button" class="link" data-a="masik">másik hely</button></p>
    <label class="f" for="piCeg">Üzlet, intézmény neve</label><input type="text" id="piCeg" maxlength="120" required minlength="2" value="${tEsc(v.nev)}">
    <label class="f" for="piKap">Elérhetőség (e-mail vagy telefon)</label><input type="text" id="piKap" maxlength="120" required minlength="5" value="${tEsc(user.email || '')}">
    <label class="f" for="piUz">Üzenet <span class="mute">(nem kötelező)</span></label><textarea id="piUz" maxlength="1000" rows="3" placeholder="pl. Mi vagyunk a kávézó tulajdonosai, van pelenkázónk és babasarkunk."></textarea>
    <p class="uzi" id="piMsg" role="status"></p>
    <div class="sor"><button type="submit" class="btn pri">Igénylés elküldése</button></div></form>`;
  return `<div class="pdoboz"><label class="f" for="pKeres" style="margin-top:0">Keresd meg a helyed név szerint</label>
    <input type="search" id="pKeres" value="${tEsc(keres.q)}" placeholder="pl. Mókus Kávézó, Szabó Ervin Könyvtár" autocomplete="off">
    <div id="pTal" aria-live="polite">${talalatok()}</div>
    <p class="mute pkis">Nem találod? Tedd fel a térképre Családbarát helyként (<a href="./?m=uj&t=csaladbarat">új jelölés</a>), aztán igényeld itt.</p></div>`;
}
function talalatok() {
  if (keres.q.trim().length < 3) return '';
  if (!keres.l.length) return '<p class="mute">Nincs találat. Próbáld a név egy részével.</p>';
  return `<ul class="plista">${keres.l.map((x, i) => `<li><span class="pik">${x.partner ? '⭐' : '📍'}</span><div><b>${tEsc(x.nev)}</b><div class="mute pkis">${tEsc(x.fajta)}${x.partner ? ' · már Bababarát partner' : ''}</div></div>
    <span class="sor"><a class="btn kicsi" href="./${x.osm ? '#o=' + x.osm : '#j=' + x.id}" target="_blank">Térkép</a>${x.partner ? '' : `<button type="button" class="btn kicsi pri" data-a="valaszt" data-i="${i}">Ez az enyém</button>`}</span></li>`).join('')}</ul>`;
}
function renderAuth() {
  const reg = mode === 'reg', elf = mode === 'elf';
  fiok.innerHTML = `<div class="pdoboz pbelep"><h2>${reg ? 'Partnerfiók létrehozása' : elf ? 'Elfelejtett jelszó' : 'Belépés a partnerfiókba'}</h2>
    <p class="mute">${reg ? 'Ugyanaz a Gördülünk-fiók, amivel a térképet is használod. A regisztráció után itt igényelheted a helyed.' : 'Ha már van Gördülünk-fiókod, azzal lépj be.'}</p>
    ${authUzenet ? `<p class="box">${tEsc(authUzenet)}</p>` : ''}
    <div class="seg"><button type="button" data-a="mod" data-m="be" aria-pressed="${mode === 'be'}">Belépés</button><button type="button" data-a="mod" data-m="reg" aria-pressed="${reg}">Regisztráció</button></div>
    <form data-f="auth">
      ${reg ? '<label class="f" for="aNev">Megjelenő név</label><input type="text" id="aNev" maxlength="40" autocomplete="organization" required placeholder="pl. Mókus Kávézó">' : ''}
      <label class="f" for="aEmail">E-mail-cím</label><input type="email" id="aEmail" autocomplete="email" required>
      ${elf ? '' : `<label class="f" for="aJel">Jelszó${reg ? ' (legalább 6 karakter)' : ''}</label><input type="password" id="aJel" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="6">`}
      ${reg ? '<label class="sor pkis" style="margin-top:12px;align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" id="aOk" required style="width:20px;height:20px;margin:2px 0 0;flex:none"> <span>Elolvastam és elfogadom az <a href="adatvedelem.html" target="_blank">adatkezelési tájékoztatót</a>.</span></label>' : ''}
      <p class="uzi" id="aMsg" role="status"></p>
      <div class="sor"><button class="btn pri" type="submit">${reg ? 'Regisztrálok' : elf ? 'Link küldése' : 'Belépés'}</button>
      ${mode === 'be' ? '<button type="button" class="link" data-a="mod" data-m="elf">Elfelejtettem a jelszavam</button>' : ''}</div>
    </form></div>`;
}

/* ---------- keresés igényléshez ---------- */
let keresIdo = null, keresSzam = 0;
async function keresFut() {
  const q = keres.q.trim(), sz = ++keresSzam;
  if (q.length < 3) { keres.l = []; $('pTal').innerHTML = ''; return; }
  if (!osmLista) osmLista = Promise.all(['osm/vendeglatas.json', 'osm/helyek.json'].map(u => fetch(u).then(r => r.ok ? r.json() : {h: []}).catch(() => ({h: []}))))
    .then(([v, h]) => [...v.h.map(x => ({osm: x[4], nev: x[3], fajta: VEND[x[0]] || 'Vendéglátóhely', tipus: 'csaladbarat', lat: x[1], lng: x[2]})),
      ...h.h.filter(x => x[3] && OSM_TIP[x[0]]).map(x => ({osm: x[4], nev: x[3], fajta: TIPUS[OSM_TIP[x[0]]], tipus: OSM_TIP[x[0]], lat: x[1], lng: x[2]}))]);
  const minta = '%' + q.replace(/[%_\\]/g, m => '\\' + m) + '%';
  const [{data}, osm] = await Promise.all([
    tsb.from('jelolesek_osszes').select('id, nev, tipus, partner, min_lat, min_lng').ilike('nev', minta).in('tipus', IGENYELHETO).eq('rejtett', false).limit(12),
    osmLista]);
  if (sz !== keresSzam) return;
  const kis = s => s.toLocaleLowerCase('hu').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), kq = kis(q);
  const sajat = (data || []).map(j => ({id: j.id, nev: j.nev, fajta: TIPUS[j.tipus], tipus: j.tipus, partner: j.partner, lat: j.min_lat, lng: j.min_lng}));
  // az OSM-találat kimarad, ha 30 m-en belül van azonos nevű saját jelölés
  const o = osm.filter(x => kis(x.nev).includes(kq) && !sajat.some(s => Math.abs(s.lat - x.lat) < .0003 && Math.abs(s.lng - x.lng) < .0004)).slice(0, 12);
  keres.l = sajat.concat(o).slice(0, 15);
  const d = $('pTal'); if (d) d.innerHTML = talalatok();
}

/* ---------- események ---------- */
fiok.addEventListener('input', e => {
  if (e.target.id === 'pKeres') { keres.q = e.target.value; clearTimeout(keresIdo); keresIdo = setTimeout(() => keresFut().catch(() => {}), 250); return; }
  const p = e.target.dataset.p, m = e.target.dataset.m;
  if (p && nyitott) nyitott[p] = e.target.value;
  if (m && nyitott?.prog) nyitott.prog[m] = e.target.value;
});
fiok.addEventListener('change', async e => {
  const k = e.target.dataset.nyk || e.target.dataset.nyt || e.target.dataset.nyi;
  if (k && nyitott?.nyitva) {
    const f = e.target.closest('form'), be = f.querySelector(`[data-nyk="${k}"]`).checked, tt = f.querySelector(`[data-nyt="${k}"]`), ii = f.querySelector(`[data-nyi="${k}"]`);
    tt.disabled = ii.disabled = !be;
    if (be) nyitott.nyitva[k] = [tt.value || '09:00', ii.value || '18:00']; else delete nyitott.nyitva[k];
  }
  if (e.target.id === 'psLogo') {
    const f = e.target.files[0]; if (!f) return;
    try { const k2 = await logoKicsinyit(f); nyitott.logoBlob = k2.blob; nyitott.logoPrev = k2.prev; render(); }
    catch (x) { $('psMsg').textContent = 'Ezt a képet nem tudom megnyitni. Próbálj JPG-t vagy PNG-t.'; }
  }
});
const dk = n => String(n).padStart(2, '0'), napStr = x => x.getFullYear() + '-' + dk(x.getMonth() + 1) + '-' + dk(x.getDate()), oraStr = x => dk(x.getHours()) + ':' + dk(x.getMinutes());
function nyit(id, mit, extra = {}) {
  const h = helyek.find(x => x.id === id), p = h?.partner_info || {};
  if (mit === 'adatlap') nyitott = {id, mit, leiras: p.leiras || '', kedvezmeny: p.kedvezmeny || '', link: p.link || '', telefon: p.telefon || '', nyitva: nyitvaBont(p.nyitva), logo: p.logo || '', logoBlob: null, logoPrev: ''};
  else nyitott = {id, mit, ...extra};
  render();
  document.getElementById('h-' + id)?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
}
fiok.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.dataset.id;
  if (a === 'mod') { mode = b.dataset.m; authUzenet = ''; renderAuth(); }
  else if (a === 'ki') { await tsb.auth.signOut(); }
  else if (a === 'adatlap') nyitott?.id === id && nyitott.mit === 'adatlap' ? (nyitott = null, render()) : nyit(id, 'adatlap');
  else if (a === 'programok') nyitott?.id === id && nyitott.mit === 'programok' ? (nyitott = null, render()) : nyit(id, 'programok');
  else if (a === 'bezar') { nyitott = null; render(); }
  else if (a === 'progUj' || a === 'progSzerk') {
    const ev = a === 'progSzerk' ? (progok[id] || []).find(x => x.id === +b.dataset.e) : null;
    const k = ev ? new Date(ev.kezd) : new Date(Date.now() + 86400e3), v = ev?.vege ? new Date(ev.vege) : null;
    nyit(id, 'progUj', {prog: {id: ev?.id || null, cim: ev?.cim || '', kategoria: ev?.kategoria || 'foglalkozas', nap: napStr(k), tol: ev ? oraStr(k) : '10:00', ig: v ? oraStr(v) : '',
      leiras: ev?.leiras || '', ar: ev?.ar || '', korosztaly: ev?.korosztaly || '', link: ev?.link || ''}});
  }
  else if (a === 'progTorol') {
    const eid = +b.dataset.e, ev = (progok[id] || []).find(x => x.id === eid); if (!ev) return;
    b.disabled = true;
    const {error} = await tsb.from('esemenyek').delete().eq('id', eid);
    if (error) { b.disabled = false; alertSor(b, hiba(error)); return; }
    progok[id] = progok[id].filter(x => x.id !== eid); render();
    visszavon(`„${ev.cim}” törölve.`, async () => {
      const {id: _, letrehozva, ...rek} = ev;
      const {data, error: h2} = await tsb.from('esemenyek').insert(rek).select().single();
      if (!h2) { (progok[id] ||= []).push(data); progok[id].sort((x, y) => x.kezd.localeCompare(y.kezd)); render(); }
    });
  }
  else if (a === 'valaszt') { keres.valasztott = keres.l[+b.dataset.i]; render(); $('piCeg')?.focus(); }
  else if (a === 'masik') { keres.valasztott = null; render(); $('pKeres')?.focus(); }
});
function alertSor(b, s) { const p = b.closest('li'); if (p) p.insertAdjacentHTML('beforeend', `<p class="uzi">${tEsc(s)}</p>`); }
let vvIdo = null;
function visszavon(szoveg, fv) {
  const t = $('visszavon'); clearTimeout(vvIdo);
  t.innerHTML = `<span>${tEsc(szoveg)}</span><button type="button" class="btn kicsi">Visszavonás</button>`; t.hidden = false;
  t.querySelector('button').onclick = () => { t.hidden = true; clearTimeout(vvIdo); fv(); };
  vvIdo = setTimeout(() => { t.hidden = true; }, 7000);
}
fiok.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, gomb = e.submitter || f.querySelector('[type=submit]');
  const msg = f.querySelector('.uzi'); msg.textContent = ''; msg.classList.remove('jo');
  gomb.disabled = true;
  try {
    if (f.dataset.f === 'auth') {
      const email = $('aEmail').value.trim(), vissza = location.origin + location.pathname + '#fiok';
      if (mode === 'reg') {
        const {data, error} = await tsb.auth.signUp({email, password: $('aJel').value, options: {data: {nev: $('aNev').value.trim(), nyelv: 'hu'}, emailRedirectTo: vissza}});
        if (error) throw error;
        if (data.user?.identities?.length === 0) throw new Error('already registered');
        if (!data.session) { mode = 'be'; authUzenet = `Küldtünk egy megerősítő levelet a(z) ${email} címre. Kattints a benne lévő linkre, utána be tudsz lépni.`; renderAuth(); return; }
      } else if (mode === 'elf') {
        const {error} = await tsb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + '/'});
        if (error) throw error;
        mode = 'be'; authUzenet = 'Ha van ilyen fiók, küldtünk egy linket az új jelszó megadásához.'; renderAuth(); return;
      } else {
        const {error} = await tsb.auth.signInWithPassword({email, password: $('aJel').value});
        if (error) throw error;
      }
    }
    else if (f.dataset.f === 'adatlap') {
      const d = nyitott;
      if (d.link && !/^https?:\/\//.test(d.link.trim())) throw new Error('A weboldal címe https://-sel kezdődjön.');
      msg.textContent = 'Mentés…';
      let logo = d.logo;
      if (d.logoBlob) {
        const ut = `partner/${d.id}/logo-${Date.now().toString(36)}.jpg`;
        const {error} = await tsb.storage.from('tartalom').upload(ut, d.logoBlob, {contentType: 'image/jpeg', cacheControl: '31536000'});
        if (error) throw error;
        logo = ut;
      }
      const info = {leiras: d.leiras, kedvezmeny: d.kedvezmeny, link: d.link.trim(), telefon: d.telefon, nyitva: nyitvaOsszerak(d.nyitva), logo: logo || null};
      const {error} = await tsb.rpc('partner_frissit', {p_jeloles: d.id, p_info: info});
      if (error) throw error;
      const {data} = await tsb.from('jelolesek_osszes').select('id, nev, tipus, partner, partner_info, min_lat, min_lng').eq('id', d.id).maybeSingle();
      if (data) helyek = helyek.map(h => h.id === d.id ? data : h);
      nyitott = null; render(); uzenet('⭐ Az adatlap frissült.');
      return;
    }
    else if (f.dataset.f === 'prog') {
      const h = helyek.find(x => x.id === nyitott.id), d = nyitott.prog;
      if (d.cim.trim().length < 3) throw new Error('Adj címet a programnak (legalább 3 betű).');
      const kezd = new Date(d.nap + 'T' + d.tol), vege = d.ig ? new Date(d.nap + 'T' + d.ig) : null;
      if (isNaN(kezd)) throw new Error('Add meg a napot és a kezdés idejét.');
      if (vege && vege < kezd) throw new Error('A vége nem lehet a kezdés előtt.');
      if (d.link && !/^https?:\/\//.test(d.link.trim())) throw new Error('A weboldal címe https://-sel kezdődjön.');
      const rek = {cim: d.cim.trim(), kategoria: d.kategoria, kezd: kezd.toISOString(), vege: vege ? vege.toISOString() : null, hely_nev: h.nev.slice(0, 120),
        lat: h.min_lat, lng: h.min_lng, jeloles: h.id, ar: d.ar.trim() || null, korosztaly: d.korosztaly.trim() || null, link: d.link.trim() || null, leiras: d.leiras.trim() || null};
      const {data, error} = d.id ? await tsb.from('esemenyek').update(rek).eq('id', d.id).select().single() : await tsb.from('esemenyek').insert(rek).select().single();
      if (error) throw error;
      progok[h.id] = (progok[h.id] || []).filter(x => x.id !== data.id).concat([data]).sort((x, y) => x.kezd.localeCompare(y.kezd));
      nyit(h.id, 'programok');
      uzenet(data.allapot === 'jovahagyva' ? '📅 A program kint van!' : '📅 Köszönjük! Jóváhagyás után jelenik meg.');
      return;
    }
    else if (f.dataset.f === 'igeny') {
      const v = keres.valasztott, ceg = $('piCeg').value.trim(), kap = $('piKap').value.trim();
      if (ceg.length < 2 || kap.length < 5) throw new Error('Add meg a nevet és az elérhetőséget.');
      const alap = {cegnev: ceg, kapcsolat: kap, uzenet: $('piUz').value.trim() || null};
      const {error} = await tsb.from('partner_igenyek').insert(v.osm
        ? {...alap, osm: v.osm, osm_nev: v.nev.slice(0, 120), osm_tipus: v.tipus, lat: v.lat, lng: v.lng}
        : {...alap, jeloles: v.id});
      if (error) throw /duplicate|unique/i.test(error.message) ? new Error('Ezt a helyet már igényelted, hamarosan jelentkezünk.') : error;
      keres = {q: '', l: [], valasztott: null};
      await betolt(); render(); uzenet('⭐ Köszönjük! Hamarosan jelentkezünk.');
      return;
    }
  } catch (x) { msg.textContent = hiba(x); }
  gomb.disabled = false;
});
let uzIdo = null;
function uzenet(s) { const t = $('felugro'); t.textContent = s; t.hidden = false; clearTimeout(uzIdo); uzIdo = setTimeout(() => { t.hidden = true; }, 4000); }

/* ---------- munkamenet ---------- */
let utolso;
tsb.auth.onAuthStateChange((ev, s) => {
  const u = s?.user || null;
  if ((u?.id ?? null) === utolso) return;   // tokenfrissítés, ugyanaz a felhasználó
  utolso = u?.id ?? null; user = u;
  nyitott = null; keres = {q: '', l: [], valasztott: null};
  if (!user) { helyek = []; igenyek = []; return renderAuth(); }
  fiok.innerHTML = '<p class="mute">Betöltés…</p>';
  setTimeout(() => betolt().then(render, x => { fiok.innerHTML = `<p class="ures">Most nem sikerült betölteni: ${tEsc(hiba(x))}</p>`; }), 0);
});
document.querySelectorAll('[href="#fiok"],[href="#igenyles"]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const cel = user && a.getAttribute('href') === '#igenyles' ? $('igenyles') : fiok;
  cel?.scrollIntoView({behavior: 'smooth', block: 'start'});
  if (!user && a.getAttribute('href') === '#igenyles') { mode = 'reg'; authUzenet = 'Az igényléshez először hozz létre egy fiókot (vagy lépj be, ha már van).'; renderAuth(); }
  setTimeout(() => (user ? $('pKeres') : $('aEmail'))?.focus({preventScroll: true}), 400);
}));

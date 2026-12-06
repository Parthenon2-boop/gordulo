/* Gördülünk admin – közösség és moderálás: elemzések, moderátor-napló + szűrőszavak, heti kihívás, dupla jelölések.
   Az admin.html tölti be. Az adatokat a supabase/frissitesek/2026-12-05_kozosseg.sql függvényei adják. */

/* ---------- Elemzések ---------- */
let elNapok = 30;
function leafletBetolt() {
  if (window.L) return Promise.resolve();
  return new Promise((ok, hiba) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'lib/leaflet/leaflet.css'; document.head.append(c);
    const s = document.createElement('script'); s.src = 'lib/leaflet/leaflet.js'; s.onload = ok; s.onerror = hiba; document.head.append(s);
  });
}
async function elemzes() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  const {data: e, error} = await tsb.rpc('admin_elemzes', {p_napok: elNapok});
  if (error) return $t().innerHTML = /admin_elemzes/.test(error.message) ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-05_kozosseg.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const ossz = e.napok.reduce((a, n) => a + n.db, 0), maxF = Math.max(1, ...e.forrasok.map(f => f.db)), maxN = Math.max(1, ...e.napok.map(n => n.db));
  const g = (n, s) => `<button class="btn kicsi" type="button" data-nap="${n}" ${elNapok === n ? 'style="background:var(--acc);color:var(--accink);border-color:var(--acc)"' : ''}>${s}</button>`;
  const doboz = 'border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:14px';
  $t().innerHTML = `<div class="sor"><h1 style="margin:0;flex:1">Elemzések</h1>${g(7, '7 nap')}${g(30, '30 nap')}${g(90, '90 nap')}${g(365, '1 év')}</div>
    <p class="seged">Névtelen adatok: a látogatásnál csak a nap és a hivatkozó oldal (pl. facebook.com), a keresésnél a beírt szöveg és a találatok száma. Felhasználót nem azonosít, sütit nem használ.</p>
    <div class="ket">
      <div style="${doboz}"><b>Honnan jönnek?</b> <span class="mute">${ossz} látogatás</span>
        ${e.forrasok.length ? e.forrasok.map(f => `<div style="margin-top:8px"><div class="sor" style="justify-content:space-between"><span>${tEsc(f.forras)}</span><b>${f.db}</b></div>
          <div style="height:8px;border-radius:4px;background:var(--acc);width:${Math.max(2, f.db / maxF * 100)}%"></div></div>`).join('') : '<p class="mute">Még nincs adat (az elemzés most indult).</p>'}</div>
      <div style="${doboz}"><b>Látogatások naponta</b>
        ${e.napok.length ? `<div style="display:flex;align-items:flex-end;gap:2px;height:140px;margin-top:10px">${e.napok.map(n => `<div title="${tEsc(n.nap)}: ${n.db}" style="flex:1;background:var(--acc);border-radius:3px 3px 0 0;height:${Math.max(2, n.db / maxN * 100)}%"></div>`).join('')}</div>
          <div class="sor seged" style="justify-content:space-between"><span>${tEsc(e.napok[0].nap)}</span><span>${tEsc(e.napok[e.napok.length - 1].nap)}</span></div>` : '<p class="mute">Még nincs adat.</p>'}</div>
    </div>
    <div style="${doboz}"><b>Keresések, amikre nem volt találat</b> <span class="mute">(${e.keresesek} keresés összesen)</span>
      <p class="seged" style="margin:4px 0 8px">Ezeket a helyeket keresték a fejlécben, de a térkép nem talált rájuk címet. Érdemes megnézni, hiányzik-e valami.</p>
      ${e.sikertelen.length ? `<table class="tabla"><thead><tr><th>Keresés</th><th>Hányszor</th><th>Utoljára</th></tr></thead><tbody>${e.sikertelen.map(k => `<tr><td>${tEsc(k.szoveg)}</td><td>${k.db}</td><td class="mute">${datum(k.utoljara)}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">Nincs ilyen. 🎉</p>'}</div>
    <div style="${doboz}"><b>Hol kevés a jelölés?</b>
      <p class="seged" style="margin:4px 0 8px">Kb. 1×1 km-es négyzetek: minél sötétebb, annál több jelölés van benne. Ahol nincs négyzet, ott még senki nem jelölt – ide érdemes felhívást (pl. heti kihívást) tenni.</p>
      <div id="cellaTerkep" style="height:460px;border-radius:12px;overflow:hidden"></div></div>`;
  $t().onclick = ev => { const b = ev.target.closest('[data-nap]'); if (b) { elNapok = +b.dataset.nap; elemzes(); } };
  try {
    await leafletBetolt();
    if (!$('cellaTerkep')) return;
    const m = L.map('cellaTerkep', {scrollWheelZoom: false}).setView([47.497, 19.06], 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 18, attribution: '© OpenStreetMap-közreműködők'}).addTo(m);
    const maxC = Math.max(1, ...e.cellak.map(c => c.db));
    for (const c of e.cellak) {
      const a = Math.min(.85, .15 + c.db / maxC * .7);
      L.rectangle([[c.lat - .0045, c.lng - .0065], [c.lat + .0045, c.lng + .0065]], {color: '#1d2bd8', weight: 1, fillOpacity: a}).bindTooltip(`${c.db} jelölés`).addTo(m);
    }
  } catch (x) { const d = $('cellaTerkep'); if (d) d.innerHTML = '<p class="mute">A térképet nem sikerült betölteni.</p>'; }
}

/* ---------- Moderátor-napló és szűrőszavak ---------- */
const NAPLO_NEV = {jelolesek: '📍 Jelölés', hozzaszolasok: '💬 Hozzászólás', jelentesek: '🚩 Jelentés', bejegyzesek: '📰 Hír', termekek: '🛍️ Termék', rendelesek: '🧾 Rendelés', kihivasok: '🏁 Kihívás', kerdoivek: '📋 Kérdőív', esemenyek: '📅 Program', partner_igenyek: '⭐ Partner-igény', setak: '🚶 Séta', profiles: '👤 Felhasználó'};
const nSzur = {ki: ''};
function naploReszlet(r) {
  if (!r) return '';
  if (r.torolt) return `törölt, összevont jelölés: ${tEsc(r.torolt_nev || r.torolt)}`;
  const kulcsok = Object.keys(r).filter(k => r[k] && typeof r[k] === 'object' && 'uj' in r[k]);
  if (kulcsok.length) return kulcsok.map(k => `<b>${tEsc(k)}</b>: ${tEsc(JSON.stringify(r[k].regi)).slice(0, 80)} → ${tEsc(JSON.stringify(r[k].uj)).slice(0, 80)}`).join('<br>');
  return `<details><summary>törölt adat</summary><code style="white-space:pre-wrap;font-size:12px">${tEsc(JSON.stringify(r, null, 1)).slice(0, 1500)}</code></details>`;
}
async function naplo() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  let q = tsb.from('admin_naplo').select('*, profiles(nev)').order('letrehozva', {ascending: false}).limit(300);
  if (nSzur.ki) q = q.eq('ki', nSzur.ki);
  const [{data, error}, {data: szavak}] = await Promise.all([q, tsb.from('szuro_szavak').select('szo').order('szo')]);
  if (error) return $t().innerHTML = /admin_naplo/.test(error.message) ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-05_kozosseg.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const doboz = 'border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:14px';
  $t().innerHTML = `<div class="sor"><h1 style="margin:0;flex:1">Moderátor-napló</h1>${nSzur.ki ? '<button class="btn kicsi" type="button" data-ki="">✕ Mindenki</button>' : ''}</div>
    <p class="seged">Minden, amit egy admin más tartalmán vagy az admin táblákban (hírek, termékek, rendelések, kihívások, jogok, kitiltás) csinált. A saját jelöléseinek szerkesztése nem kerül ide.</p>
    ${data.length ? `<table class="tabla"><thead><tr><th>Mikor</th><th>Ki</th><th>Mit</th><th>Melyiket</th><th>Részletek</th></tr></thead><tbody>
      ${data.map(n => { const [tabla, mit] = n.muvelet.split(': ');
        return `<tr><td class="mute" style="white-space:nowrap">${new Date(n.letrehozva).toLocaleString('hu-HU', {dateStyle: 'short', timeStyle: 'short'})}</td>
        <td><button class="link" type="button" data-ki="${tEsc(n.ki || '')}" style="padding:0;min-height:0">${tEsc(n.profiles?.nev || '?')}</button></td>
        <td>${NAPLO_NEV[tabla] || tEsc(tabla)} <span class="cimke${mit === 'törlés' ? ' piros' : ''}">${tEsc(mit || '')}</span></td>
        <td>${tEsc(n.cel_nev || '')}${tabla === 'jelolesek' && mit !== 'törlés' && n.cel ? ` <a href="./#j=${tEsc(n.cel)}" target="_blank">↗</a>` : ''}</td>
        <td style="font-size:14px;max-width:420px;word-break:break-word">${naploReszlet(n.reszlet)}</td></tr>`; }).join('')}</tbody></table>`
    : '<p class="ures">Még nincs bejegyzés.</p>'}
    <div style="${doboz}"><b>🤖 Gyanús tartalom szűrője</b>
      <p class="seged" style="margin:4px 0 8px">Ha egy új jelölésben vagy hozzászólásban ezek közül valamelyik szó szerepel, ha egy új felhasználó linket tesz be, ha valaki ugyanazt többször beküldi, vagy ha egy új hely 25 m-en belül ugyanolyan típusú helyhez kerül, a rendszer magától jelentést tesz a Jelölések fülre (🤖 jellel). Semmit nem töröl és nem rejt el, csak szól.</p>
      <div class="sor" style="gap:6px">${(szavak || []).map(s => `<span class="cimke">${tEsc(s.szo)} <button type="button" class="link" data-szotorol="${tEsc(s.szo)}" title="Törlés" style="padding:0 0 0 4px;min-height:0">✕</button></span>`).join('')}</div>
      <form class="sor" id="szoUj" style="margin-top:10px"><input type="text" id="szoUjSz" maxlength="40" placeholder="Új szó (kisbetűvel; a szó eleje is elég)" style="flex:1;min-width:200px"><button class="btn" type="submit">Hozzáadás</button></form></div>`;
  $t().onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.ki !== undefined) { nSzur.ki = b.dataset.ki; return naplo(); }
    if (b.dataset.szotorol) { const {error} = await tsb.from('szuro_szavak').delete().eq('szo', b.dataset.szotorol); error ? uzen(error.message, true) : naplo(); }
  };
  $('szoUj').onsubmit = async ev => {
    ev.preventDefault();
    const sz = $('szoUjSz').value.trim().toLowerCase(); if (sz.length < 2) return;
    const {error} = await tsb.from('szuro_szavak').insert({szo: sz});
    error ? uzen(error.message, true) : (uzen('Hozzáadva.'), naplo());
  };
}

/* ---------- Heti kihívás ---------- */
const K_TIPUS = {'': 'Bármilyen jelölés', jatszoter: '🛝 Játszótér', pelenkazo: '🚼 Pelenkázó', szoptato: '🤱 Szoptatóhely', lift: '🛗 Lift', csaladbarat: '☕ Családbarát hely', akadaly: '⚠️ Ideiglenes akadály', szakasz: '〰️ Útszakasz', pont: '📍 Pont'};
const kHelyek = {'': ['Bárhol', null, null, null], bp: ['Budapest', 47.497, 19.06, 16], ...Object.fromEntries([
  ['I.', 47.4967, 19.0370], ['II.', 47.5390, 18.9862], ['III.', 47.5670, 19.0379], ['IV.', 47.5685, 19.0905], ['V.', 47.4999, 19.0516], ['VI.', 47.5066, 19.0650],
  ['VII.', 47.5005, 19.0730], ['VIII.', 47.4895, 19.0820], ['IX.', 47.4760, 19.0880], ['X.', 47.4818, 19.1580], ['XI.', 47.4600, 19.0300], ['XII.', 47.5000, 18.9850],
  ['XIII.', 47.5300, 19.0700], ['XIV.', 47.5200, 19.1100], ['XV.', 47.5600, 19.1300], ['XVI.', 47.5180, 19.1950], ['XVII.', 47.4800, 19.2600], ['XVIII.', 47.4300, 19.2000],
  ['XIX.', 47.4470, 19.1450], ['XX.', 47.4330, 19.1080], ['XXI.', 47.4250, 19.0700], ['XXII.', 47.4250, 19.0200], ['XXIII.', 47.3950, 19.1150]
].map(([n, la, ln]) => [n, [`Budapest ${n} kerület`, la, ln, 2]]))};
async function kihivasokAdmin() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  const [{data, error}, {data: allas}] = await Promise.all([tsb.from('kihivasok').select('*').order('kezd', {ascending: false}).limit(30), tsb.rpc('kihivas_allas', {p_user: null})]);
  if (error) return $t().innerHTML = /kihivasok/.test(error.message) ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-05_kozosseg.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const ma = new Date().toISOString().slice(0, 10), het = new Date(Date.now() + 6 * 86400e3).toISOString().slice(0, 10);
  const most = allas?.[0];
  $t().innerHTML = `<h1 style="margin:0">Heti kihívás</h1>
    <p class="seged">A térkép listájának tetején látszik. Aki a megadott időszakban a cél számú jelölést beküldi, megkapja a 🏁 Kihívás-bajnok jelvényt. Az „Elemzések” fül térképe megmutatja, hol kevés a jelölés.</p>
    ${most ? `<div style="border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:10px;background:var(--soft)"><b>Most: ${tEsc(most.cim)}</b> · ${most.kezd} – ${most.vege}<br>
      ${most.resztvevok} résztvevő, ${most.teljesitok} teljesítette (cél: ${most.cel_db} jelölés)</div>` : ''}
    <form id="kUj" style="border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:14px">
      <b>Új kihívás</b>
      <label class="f" for="kCim">Cím</label><input type="text" id="kCim" maxlength="100" placeholder="pl. Pelenkázók a VIII. kerületben" required>
      <label class="f" for="kLeiras">Leírás</label><textarea id="kLeiras" rows="2" maxlength="1000" placeholder="pl. Ezen a héten gyűjtsük össze a józsefvárosi pelenkázókat!"></textarea>
      <div class="ket"><div><label class="f" for="kTipus">Milyen jelölés számít?</label><select id="kTipus" class="valaszt">${Object.entries(K_TIPUS).map(([k, s]) => `<option value="${k}">${s}</option>`).join('')}</select></div>
        <div><label class="f" for="kHely">Hol?</label><select id="kHely" class="valaszt">${Object.entries(kHelyek).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></div></div>
      <div class="ket"><div><label class="f" for="kKezd">Kezdete</label><input type="date" id="kKezd" value="${ma}"></div><div><label class="f" for="kVege">Vége</label><input type="date" id="kVege" value="${het}"></div></div>
      <label class="f" for="kCel">Hány jelölés kell a jelvényhez?</label><input type="number" id="kCel" min="1" max="100" value="3">
      <div class="sor" style="margin-top:12px"><button class="btn pri" type="submit">🏁 Kihívás indítása</button></div></form>
    ${data.length ? `<table class="tabla" style="margin-top:14px"><thead><tr><th>Cím</th><th>Mi és hol</th><th>Időszak</th><th></th></tr></thead><tbody>
      ${data.map(k => `<tr data-sor="k-${k.id}"><td><b>${tEsc(k.cim)}</b><div class="seged">${tEsc(k.leiras)}</div></td><td>${K_TIPUS[k.tipus || ''] || k.tipus} · ${tEsc(k.hely_nev || 'Bárhol')} · cél: ${k.cel_db}</td>
        <td class="mute" style="white-space:nowrap">${k.kezd} – ${k.vege}${k.kezd <= ma && k.vege >= ma ? ' <span class="cimke zold">fut</span>' : ''}</td>
        <td><button class="btn kicsi vesz" type="button" data-ktorol="${k.id}">Törlés</button></td></tr>`).join('')}</tbody></table>` : ''}`;
  $('kUj').onsubmit = async ev => {
    ev.preventDefault();
    const h = kHelyek[$('kHely').value];
    const rek = {cim: $('kCim').value.trim(), leiras: $('kLeiras').value.trim(), tipus: $('kTipus').value || null, hely_nev: $('kHely').value ? h[0] : null,
      kozep_lat: h[1], kozep_lng: h[2], sugar_km: h[3], kezd: $('kKezd').value, vege: $('kVege').value, cel_db: +$('kCel').value || 3};
    if (rek.vege < rek.kezd) return uzen('A vége nem lehet a kezdete előtt.', true);
    const {error} = await tsb.from('kihivasok').insert(rek);
    error ? uzen(error.message, true) : (uzen('Kihívás elindítva – a térképen a lista tetején látszik.'), kihivasokAdmin());
  };
  $t().onclick = ev => {
    const b = ev.target.closest('[data-ktorol]'); if (!b) return;
    torolVisszavonhato('k-' + b.dataset.ktorol, 'Kihívás törölve.', () => tsb.from('kihivasok').delete().eq('id', b.dataset.ktorol));
  };
}

/* ---------- Dupla jelölések ---------- */
async function duplak() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Dupla jelölések keresése…</p>';
  const {data, error} = await tsb.rpc('admin_duplak', {p_m: 30});
  if (error) return $t().innerHTML = /admin_duplak/.test(error.message) ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-05_kozosseg.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const egy = (id, nev, le, db) => `<div><b>${tEsc(nev)}</b> <a href="./#j=${id}" target="_blank">↗</a><div class="seged">${datum(le)} · ${db} hozzászólás/értékelés</div></div>`;
  $t().innerHTML = `<div class="sor"><button class="btn" type="button" id="vissza">‹ Jelölések</button><h1 style="margin:0;flex:1">Dupla jelölések</h1></div>
    <p class="seged">Ugyanolyan típusú helyek 30 méteren belül. Összevonáskor a megmaradó jelölés megkapja a másik hozzászólásait, értékeléseit, megerősítéseit, mentéseit, címkéit (és a fotóját, ha neki nincs); a másik törlődik. A napló rögzíti.</p>
    ${data.length ? data.map((p, i) => `<div data-sor="d-${i}" style="border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:12px">
      <div class="sor" style="justify-content:space-between"><span>${J_TIPUS[p.tipus] || p.tipus}</span><span class="cimke">${p.tav_m} m</span></div>
      <div class="ket" style="margin-top:8px">${egy(p.a, p.a_nev, p.a_letrehozva, p.a_db)}${egy(p.b, p.b_nev, p.b_letrehozva, p.b_db)}</div>
      <div class="sor" style="margin-top:10px;gap:6px"><button class="btn kicsi pri" type="button" data-marad="${p.a}" data-torol="${p.b}" data-i="${i}">⬅️ Az első marad</button>
        <button class="btn kicsi pri" type="button" data-marad="${p.b}" data-torol="${p.a}" data-i="${i}">A második marad ➡️</button>
        <button class="btn kicsi" type="button" data-kihagy="${i}">Nem dupla</button></div></div>`).join('')
    : '<p class="ures">Nincs dupla jelölés. 🎉</p>'}`;
  $('vissza').onclick = () => jelolesLista();
  $t().onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.kihagy !== undefined) { b.closest('[data-sor]').hidden = true; return; }
    if (!b.dataset.marad) return;
    b.disabled = true;
    const {error} = await tsb.rpc('admin_osszevon', {p_marad: b.dataset.marad, p_torol: b.dataset.torol});
    if (error) { b.disabled = false; return uzen(error.message, true); }
    uzen('Összevonva.');
    duplak();
  };
}

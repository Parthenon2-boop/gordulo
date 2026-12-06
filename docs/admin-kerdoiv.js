/* Gördülünk admin – Kérdőívek: szabadon összerakható kérdőív, kiküldés push-értesítéssel, eredmények, CSV.
   Táblák: kerdoivek, kerdoiv_valaszok (supabase/frissitesek/2026-12-07_kerdoivek.sql). A térképen: ?m=kerdoiv&k=<id>. */

const KV_TIPUS = {
  egy: ['🔘', 'Egy választás'],
  tobb: ['☑️', 'Több választás'],
  skala: ['⭐', 'Értékelés 1–5'],
  igennem: ['👍', 'Igen / nem'],
  szoveg: ['✏️', 'Szabad szöveg']
};
const KV_ALLAPOT = {vazlat: '<span class="cimke">Vázlat</span>', aktiv: '<span class="cimke zold">Kitölthető</span>', lezart: '<span class="cimke piros">Lezárva</span>'};
const kvUjId = () => 'q' + Math.random().toString(36).slice(2, 8);
const kvLink = id => './?m=kerdoiv&k=' + id;

async function kerdoivekAdmin() {
  $t().onclick = $t().oninput = $t().onchange = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  const [{data, error}, {data: szamok}] = await Promise.all([
    tsb.from('kerdoivek').select('*').order('letrehozva', {ascending: false}).limit(100),
    tsb.rpc('kerdoiv_szamok')]);
  if (error) return $t().innerHTML = /kerdoivek|schema cache|does not exist/i.test(error.message)
    ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-07_kerdoivek.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const db = new Map((szamok || []).map(s => [s.kerdoiv, s.db]));
  $t().innerHTML = `<div class="sor" style="justify-content:space-between"><h1 style="margin:0">Kérdőívek</h1><button class="btn pri" type="button" id="kvUj">＋ Új kérdőív</button></div>
    <p class="seged">Rakd össze tetszőleges kérdésekből, tedd kitölthetővé, aztán küldd ki push-értesítéssel. A térkép listájának tetején is megjelenik mindenkinek, aki még nem töltötte ki.</p>
    ${data.length ? `<table class="tabla"><thead><tr><th>Cím</th><th>Állapot</th><th>Kitöltés</th><th></th></tr></thead><tbody>
      ${data.map(k => `<tr data-sor="kv-${k.id}"><td><b>${tEsc(k.cim)}</b><div class="seged">${k.kerdesek.length} kérdés · ${datum(k.letrehozva)}${k.vege ? ' · határidő: ' + k.vege : ''}${k.csak_belepett ? ' · csak belépve' : ''}</div></td>
        <td>${KV_ALLAPOT[k.allapot]}</td><td><b>${db.get(k.id) || 0}</b></td>
        <td class="gombok"><button class="btn kicsi" type="button" data-kvered="${k.id}">📊 Eredmények</button> <button class="btn kicsi" type="button" data-kvszerk="${k.id}">✏️ Szerkesztés</button> <button class="btn kicsi vesz" type="button" data-kvtorol="${k.id}">Törlés</button></td></tr>`).join('')}</tbody></table>`
      : '<p class="ures">Még nincs kérdőív. Kezdd az „Új kérdőív” gombbal!</p>'}`;
  $('kvUj').onclick = () => kerdoivSzerk(null);
  $t().onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const k = data.find(x => String(x.id) === (b.dataset.kvszerk || b.dataset.kvered || b.dataset.kvtorol));
    if (b.dataset.kvszerk) kerdoivSzerk(k);
    else if (b.dataset.kvered) kerdoivEredmeny(k);
    else if (b.dataset.kvtorol) torolVisszavonhato('kv-' + k.id, `„${k.cim}” törölve${db.get(k.id) ? ` (${db.get(k.id)} kitöltéssel együtt)` : ''}.`, async () => (await tsb.from('kerdoivek').delete().eq('id', k.id)).error);
  };
}

/* ---------- szerkesztő ---------- */
function kerdoivSzerk(k) {
  const d = k ? JSON.parse(JSON.stringify(k)) : {cim: '', leiras: '', kerdesek: [{id: kvUjId(), tipus: 'egy', kerdes: '', opciok: ['', ''], kotelezo: true}], allapot: 'vazlat', csak_belepett: false, vege: null};
  const vanValasz = k && k.allapot !== 'vazlat';
  piszkos = false;
  const kerdesHtml = (q, i) => {
    const opc = q.tipus === 'egy' || q.tipus === 'tobb';
    return `<div class="kvkerdes" data-i="${i}">
      <div class="sor" style="justify-content:space-between"><b>${i + 1}. kérdés</b>
        <span class="sor" style="gap:4px"><button class="btn kicsi" type="button" data-kvfel="${i}" ${i ? '' : 'disabled'} title="Feljebb">↑</button><button class="btn kicsi" type="button" data-kvle="${i}" ${i < d.kerdesek.length - 1 ? '' : 'disabled'} title="Lejjebb">↓</button><button class="btn kicsi" type="button" data-kvmasol="${i}" title="Másolat">⧉</button><button class="btn kicsi vesz" type="button" data-kvki="${i}" ${d.kerdesek.length > 1 ? '' : 'disabled'}>Törlés</button></span></div>
      <input type="text" data-m="kerdes" maxlength="300" value="${tEsc(q.kerdes)}" placeholder="Írd ide a kérdést, pl. Milyen gyakran sétáltok babakocsival?" style="margin-top:8px">
      <div class="kvtipus">${Object.entries(KV_TIPUS).map(([t, [ik, nev]]) => `<button type="button" data-kvtip="${t}" aria-pressed="${q.tipus === t}">${ik} ${nev}</button>`).join('')}</div>
      ${opc ? `<div class="kvopciok">${q.opciok.map((o, j) => `<div class="sor" style="gap:6px;flex-wrap:nowrap"><span class="mute">${q.tipus === 'egy' ? '○' : '☐'}</span><input type="text" data-opc="${j}" maxlength="150" value="${tEsc(o)}" placeholder="${j + 1}. válaszlehetőség"><button class="btn kicsi" type="button" data-kvopcki="${j}" ${q.opciok.length > 2 ? '' : 'disabled'} title="Válasz törlése">✕</button></div>`).join('')}
        <div class="sor" style="margin-top:6px"><button class="btn kicsi" type="button" data-kvopc="1" ${q.opciok.length >= 20 ? 'disabled' : ''}>＋ Válaszlehetőség</button>
        <label class="sor" style="gap:6px;font-size:14px"><input type="checkbox" data-m="egyeb"${q.egyeb ? ' checked' : ''}> „Egyéb” mező is legyen</label></div></div>`
      : q.tipus === 'skala' ? `<p class="seged">A kitöltő 1-től 5 csillagig értékel.</p><div class="ket"><input type="text" data-m="skala1" maxlength="40" value="${tEsc(q.opciok[0] || '')}" placeholder="Az 1-es jelentése, pl. Egyáltalán nem"><input type="text" data-m="skala5" maxlength="40" value="${tEsc(q.opciok[1] || '')}" placeholder="Az 5-ös jelentése, pl. Nagyon"></div>`
      : q.tipus === 'szoveg' ? '<p class="seged">Szabad szöveges válasz (legfeljebb 1000 karakter).</p>' : '<p class="seged">Két gomb: Igen / Nem.</p>'}
      <label class="sor" style="gap:6px;margin-top:8px;font-size:14px"><input type="checkbox" data-m="kotelezo"${q.kotelezo ? ' checked' : ''}> Kötelező</label></div>`;
  };
  const rajz = () => {
    $t().innerHTML = `<p><button class="btn kicsi" type="button" id="kvVissza">‹ Vissza a kérdőívekhez</button></p>
      <h1 style="margin:0 0 4px">${k ? 'Kérdőív szerkesztése' : 'Új kérdőív'} ${KV_ALLAPOT[d.allapot]}</h1>
      ${vanValasz ? '<p class="seged">⚠️ Ez a kérdőív már kint van. Ha kérdést törölsz vagy átírsz, a korábbi válaszok az eredményeknél a régi kérdéshez tartoznak (a kérdések azonosítója megmarad).</p>' : ''}
      <div class="szerk"><div>
        <label class="f" for="kvCim">Cím</label><input type="text" id="kvCim" maxlength="120" value="${tEsc(d.cim)}" placeholder="pl. Mit fejlesszünk a Gördülünkön?">
        <label class="f" for="kvLeiras">Bevezető <span class="mute">(nem kötelező)</span></label><textarea id="kvLeiras" rows="3" maxlength="2000" placeholder="pl. 2 perc az egész, és sokat segít nekünk!">${tEsc(d.leiras || '')}</textarea>
        <div class="ket"><div><label class="f" for="kvVege">Határidő <span class="mute">(nem kötelező)</span></label><input type="date" id="kvVege" value="${d.vege || ''}"></div>
          <div><label class="f">Ki töltheti ki?</label><label class="sor" style="gap:6px;margin-top:10px"><input type="checkbox" id="kvBelep"${d.csak_belepett ? ' checked' : ''}> Csak belépett felhasználó</label></div></div>
        <h3 style="margin:22px 0 6px">Kérdések</h3>
        <div id="kvKerdesek">${d.kerdesek.map(kerdesHtml).join('')}</div>
        <div class="sor" style="margin-top:10px"><button class="btn" type="button" id="kvUjKerdes" ${d.kerdesek.length >= 40 ? 'disabled' : ''}>＋ Új kérdés</button></div>
        <div class="sor" style="margin-top:22px;padding-top:16px;border-top:1px solid var(--line)">
          <button class="btn" type="button" data-kvment="vazlat">💾 Mentés vázlatként</button>
          <button class="btn pri" type="button" data-kvment="aktiv">${d.allapot === 'aktiv' ? '💾 Mentés (kitölthető marad)' : '🚀 Mentés és kitölthetővé teszem'}</button>
          ${d.allapot === 'aktiv' ? '<button class="btn vesz" type="button" data-kvment="lezart">🔒 Lezárás</button>' : ''}</div>
        ${k && d.allapot === 'aktiv' ? `<div class="sor" style="margin-top:10px"><button class="btn" type="button" id="kvKuld">🔔 Kiküldés push-értesítéssel</button><button class="btn" type="button" id="kvLinkMasol">🔗 Link másolása</button></div>` : ''}
      </div>
      <div class="elonezet"><span class="cimke">Így látják a térképen</span><div id="kvElo" class="kvelo"></div></div></div>`;
    elonezet();
  };
  const elonezet = () => {
    const e = $('kvElo'); if (!e) return;
    e.innerHTML = `<b style="font-size:19px">📋 ${tEsc(d.cim || 'Cím')}</b>${d.leiras ? `<p style="margin:6px 0">${tEsc(d.leiras)}</p>` : ''}
      ${d.kerdesek.map((q, i) => `<div style="margin-top:14px"><b>${i + 1}. ${tEsc(q.kerdes || '…')}${q.kotelezo ? ' <span style="color:var(--r)">*</span>' : ''}</b>
        <div class="mute" style="font-size:14px;margin-top:4px">${q.tipus === 'egy' || q.tipus === 'tobb' ? q.opciok.filter(Boolean).map(o => (q.tipus === 'egy' ? '○ ' : '☐ ') + tEsc(o)).join('<br>') + (q.egyeb ? '<br>' + (q.tipus === 'egy' ? '○' : '☐') + ' Egyéb: ____' : '')
          : q.tipus === 'skala' ? '☆☆☆☆☆' + (q.opciok[0] || q.opciok[1] ? ` <span>(1 = ${tEsc(q.opciok[0] || '')}, 5 = ${tEsc(q.opciok[1] || '')})</span>` : '') : q.tipus === 'igennem' ? '[ Igen ] [ Nem ]' : '[ szöveges válasz ]'}</div></div>`).join('')}`;
  };
  rajz();
  const kerdes = el => d.kerdesek[+el.closest('.kvkerdes')?.dataset.i];
  $t().oninput = ev => {
    const el = ev.target; piszkos = true;
    if (el.id === 'kvCim') d.cim = el.value;
    else if (el.id === 'kvLeiras') d.leiras = el.value;
    else if (el.id === 'kvVege') d.vege = el.value || null;
    else if (el.id === 'kvBelep') d.csak_belepett = el.checked;
    else { const q = kerdes(el); if (!q) return;
      if (el.dataset.opc) q.opciok[+el.dataset.opc] = el.value;
      else if (el.dataset.m === 'kerdes') q.kerdes = el.value;
      else if (el.dataset.m === 'kotelezo') q.kotelezo = el.checked;
      else if (el.dataset.m === 'egyeb') q.egyeb = el.checked;
      else if (el.dataset.m === 'skala1') q.opciok[0] = el.value;
      else if (el.dataset.m === 'skala5') q.opciok[1] = el.value; }
    elonezet();
  };
  $t().onchange = $t().oninput;
  $t().onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const ds = b.dataset, q = kerdes(b), L = d.kerdesek;
    if (b.id === 'kvVissza') { if (elvet()) { piszkos = false; kerdoivekAdmin(); } return; }
    if (b.id === 'kvUjKerdes') { L.push({id: kvUjId(), tipus: 'egy', kerdes: '', opciok: ['', ''], kotelezo: true}); piszkos = true; rajz(); $t().querySelector(`.kvkerdes[data-i="${L.length - 1}"] [data-m=kerdes]`)?.focus(); return; }
    if (b.id === 'kvKuld') { ful = 'ertesites'; ertElo = {cim: '📋 ' + d.cim.slice(0, 76), szoveg: (d.leiras || 'Töltsd ki rövid kérdőívünket, sokat segítesz vele!').slice(0, 240), url: kvLink(k.id), urlNev: '📋 Kérdőív: ' + d.cim}; foOldal(); return; }
    if (b.id === 'kvLinkMasol') { const u = 'https://gordulunk.hu/?m=kerdoiv&k=' + k.id; try { await navigator.clipboard.writeText(u); uzen('Link a vágólapon: ' + u); } catch (e) { prompt('A kérdőív linkje:', u); } return; }
    const i = +b.closest('.kvkerdes')?.dataset.i;
    if (ds.kvfel) [L[i - 1], L[i]] = [L[i], L[i - 1]];
    else if (ds.kvle) [L[i + 1], L[i]] = [L[i], L[i + 1]];
    else if (ds.kvmasol) L.splice(i + 1, 0, {...JSON.parse(JSON.stringify(q)), id: kvUjId()});
    else if (ds.kvki) L.splice(i, 1);
    else if (ds.kvtip) { q.tipus = ds.kvtip; if ((q.tipus === 'egy' || q.tipus === 'tobb') && q.opciok.length < 2) q.opciok = ['', '']; if (q.tipus === 'skala') q.opciok = q.opciok.slice(0, 2); }
    else if (ds.kvopc) q.opciok.push('');
    else if (ds.kvopcki) q.opciok.splice(+ds.kvopcki, 1);
    else if (ds.kvment) return mentes(ds.kvment, b);
    else return;
    piszkos = true; rajz();
  };
  const mentes = async (allapot, b) => {
    const cim = d.cim.trim();
    if (cim.length < 2) return uzen('Adj címet a kérdőívnek.', true);
    const kerdesek = d.kerdesek.map(q => ({id: q.id, tipus: q.tipus, kerdes: q.kerdes.trim(), kotelezo: !!q.kotelezo,
      opciok: q.tipus === 'egy' || q.tipus === 'tobb' ? q.opciok.map(o => o.trim()).filter(Boolean) : q.tipus === 'skala' ? q.opciok.slice(0, 2).map(o => (o || '').trim()) : [],
      ...(q.egyeb && (q.tipus === 'egy' || q.tipus === 'tobb') ? {egyeb: true} : {})}));
    if (allapot === 'aktiv') {
      const rossz = kerdesek.findIndex(q => !q.kerdes || ((q.tipus === 'egy' || q.tipus === 'tobb') && q.opciok.length < 2));
      if (rossz >= 0) return uzen(`A(z) ${rossz + 1}. kérdés hiányos: írd be a kérdést${kerdesek[rossz].opciok.length < 2 && (kerdesek[rossz].tipus === 'egy' || kerdesek[rossz].tipus === 'tobb') ? ', és adj meg legalább 2 választ' : ''}.`, true);
      if (kerdesek.some(q => (q.tipus === 'egy' || q.tipus === 'tobb') && new Set(q.opciok).size !== q.opciok.length)) return uzen('Egy kérdésen belül két válaszlehetőség azonos.', true);
    }
    if (allapot === 'lezart' && !confirm('Lezárod? Utána már senki nem töltheti ki (később újra kitölthetővé teheted).')) return;
    const rek = {cim, leiras: (d.leiras || '').trim() || null, kerdesek, allapot, csak_belepett: !!d.csak_belepett, vege: d.vege || null};
    b.disabled = true;
    const {data, error} = k ? await tsb.from('kerdoivek').update(rek).eq('id', k.id).select().single() : await tsb.from('kerdoivek').insert(rek).select().single();
    b.disabled = false;
    if (error) return uzen(error.message, true);
    piszkos = false;
    uzen(allapot === 'aktiv' ? 'Mentve, kitölthető. Most kiküldheted push-értesítéssel.' : allapot === 'lezart' ? 'Lezárva.' : 'Vázlat mentve.');
    kerdoivSzerk(data);
  };
}

/* ---------- eredmények ---------- */
async function kerdoivEredmeny(k) {
  $t().onclick = $t().oninput = $t().onchange = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  let v = [], hiba = null;
  for (let tol = 0; ; tol += 1000) {   // 1000-es lapokban
    const r = await tsb.from('kerdoiv_valaszok').select('valasz, user_id, nyelv, letrehozva').eq('kerdoiv', k.id).order('letrehozva').range(tol, tol + 999);
    if (r.error) { hiba = r.error; break; }
    v = v.concat(r.data); if (r.data.length < 1000) break;
  }
  if (hiba) return $t().innerHTML = `<p class="ures">Hiba: ${tEsc(hiba.message)}</p>`;
  const sav = (n, ossz, cimke) => `<div class="kvsav"><span>${tEsc(cimke)}</span><div><i style="width:${ossz ? Math.round(n / ossz * 100) : 0}%"></i></div><b>${n}</b><small>${ossz ? Math.round(n / ossz * 100) : 0}%</small></div>`;
  const blokk = q => {
    const vs = v.map(x => x.valasz[q.id]).filter(x => x !== undefined && x !== null && x !== '' && !(Array.isArray(x) && !x.length));
    const n = vs.length;
    let tart = '';
    if (q.tipus === 'egy' || q.tipus === 'tobb') {
      const sz = new Map(q.opciok.map(o => [o, 0])), egyeb = [];
      for (const x of vs) for (const o of [].concat(x)) { if (sz.has(o)) sz.set(o, sz.get(o) + 1); else egyeb.push(String(o).replace(/^egyéb:\s*/i, '')); }
      tart = [...sz].map(([o, db]) => sav(db, n, o)).join('') + (egyeb.length ? sav(egyeb.length, n, 'Egyéb') + `<details><summary class="mute">Egyéb válaszok (${egyeb.length})</summary><ul>${egyeb.map(e => `<li>${tEsc(e)}</li>`).join('')}</ul></details>` : '');
      if (q.tipus === 'tobb') tart += '<p class="seged">Több választás: a százalék a kérdésre válaszolók arányában.</p>';
    } else if (q.tipus === 'skala') {
      const atl = n ? vs.reduce((a, x) => a + +x, 0) / n : 0;
      tart = `<p style="margin:4px 0 8px"><b style="font-size:22px">${n ? atl.toFixed(1).replace('.', ',') : '–'}</b> <span class="mute">átlag (${'★'.repeat(Math.round(atl))}${'☆'.repeat(5 - Math.round(atl))})</span></p>` + [5, 4, 3, 2, 1].map(s => sav(vs.filter(x => +x === s).length, n, s + ' ★' + (s === 1 && q.opciok[0] ? ' – ' + q.opciok[0] : s === 5 && q.opciok[1] ? ' – ' + q.opciok[1] : ''))).join('');
    } else if (q.tipus === 'igennem') tart = sav(vs.filter(x => x === 'igen').length, n, 'Igen') + sav(vs.filter(x => x === 'nem').length, n, 'Nem');
    else tart = n ? `<ul class="kvszoveg">${vs.slice().reverse().map(x => `<li>${tEsc(x)}</li>`).join('')}</ul>` : '';
    return `<div class="kvered"><b>${tEsc(q.kerdes)}</b> <span class="mute">· ${KV_TIPUS[q.tipus][1]} · ${n} válasz</span>${tart || '<p class="mute">Még nincs válasz.</p>'}</div>`;
  };
  const belep = v.filter(x => x.user_id).length;
  $t().innerHTML = `<p><button class="btn kicsi" type="button" id="kvVissza">‹ Vissza a kérdőívekhez</button></p>
    <div class="sor" style="justify-content:space-between"><h1 style="margin:0">📊 ${tEsc(k.cim)}</h1><span>${KV_ALLAPOT[k.allapot]}</span></div>
    <p class="mute"><b>${v.length}</b> kitöltés${v.length ? ` (${belep} belépett, ${v.length - belep} névtelen) · utolsó: ${datum(v[v.length - 1].letrehozva)}` : ''}</p>
    <div class="sor"><button class="btn" type="button" id="kvCsv" ${v.length ? '' : 'disabled'}>⬇️ Letöltés táblázatként (CSV)</button><button class="btn" type="button" id="kvSzerk">✏️ Szerkesztés</button></div>
    ${k.kerdesek.map(blokk).join('')}`;
  $('kvVissza').onclick = kerdoivekAdmin;
  $('kvSzerk').onclick = () => kerdoivSzerk(k);
  $('kvCsv').onclick = () => {
    const cel = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
    const sorok = [['Időpont', 'Belépett', 'Nyelv', ...k.kerdesek.map(q => q.kerdes)].map(cel).join(';')]
      .concat(v.map(x => [new Date(x.letrehozva).toLocaleString('hu-HU'), x.user_id ? 'igen' : 'nem', x.nyelv || '', ...k.kerdesek.map(q => [].concat(x.valasz[q.id] ?? '').join(', '))].map(cel).join(';')));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + sorok.join('\r\n')], {type: 'text/csv;charset=utf-8'}));
    a.download = 'kerdoiv-' + k.id + '-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
}

/* Gördülünk admin – jelölések kezelése: keresés, szerkesztés (felülírás), elrejtés, törlés, hozzászólások és jelentések.
   A moderátor jogot az adatbázis (RLS: jel_modosit, jel_torol, hsz_mod, hsz_tor, jel2_mod) ellenőrzi. Az admin.html tölti be. */
const J_ALLAPOT = {g: 'Könnyen járható', y: 'Nehézkes', r: 'Nem járható'};
const J_TIPUS = {pont: '📍 Pont', szakasz: '〰️ Útszakasz', jatszoter: '🛝 Játszótér', pelenkazo: '🚼 Pelenkázó', szoptato: '🤱 Szoptatóhely', lift: '🛗 Lift', csaladbarat: '☕ Családbarát hely', akadaly: '⚠️ Ideiglenes akadály'};
const J_ST = {
  jatszoter: {g: 'Kiváló játszótér', y: 'Megfelelő', r: 'Nem ajánlott'}, pelenkazo: {g: 'Tiszta, jól felszerelt', y: 'Megfelelő', r: 'Nem ajánlott'},
  szoptato: {g: 'Nyugodt, kényelmes', y: 'Megfelelő', r: 'Nem ajánlott'}, lift: {g: 'Működik, kényelmes', y: 'Néha nem működik, szűkös', r: 'Nem működik'},
  csaladbarat: {g: 'Nagyon családbarát', y: 'Megfelelő', r: 'Nem ajánlott'}, akadaly: {g: 'Kis akadály, kikerülhető', y: 'Nehezen járható', r: 'Nem lehet átjutni'}};
const J_CIMKEK = {
  ut: ['széles járda', 'keskeny járda', 'sima burkolat', 'macskakő', 'magas padka', 'süllyesztett padka', 'lépcső', 'rámpa', 'lift', 'autók a járdán', 'építkezés', 'kátyú', 'pelenkázó', 'árnyékos', 'pad'],
  jatszoter: ['babahinta', 'homokozó', 'csúszda', 'kisgyereknek való', 'kerítéses', 'babakocsival bejárható', 'gumiburkolat', 'árnyékos', 'fedett', 'pad', 'ivókút', 'mosdó', 'pelenkázó', 'tiszta', 'zsúfolt'],
  pelenkazo: ['ingyenes', 'fizetős', 'csak vásárlóknak', 'babakocsival bejárható', 'akadálymentes', 'férfimosdóban is', 'külön babaszoba', 'szoptatósarok', 'meleg víz', 'pelenkakuka', 'kézmosó', 'tiszta', 'nyitvatartáshoz kötött'],
  szoptato: ['ingyenes', 'csak vásárlóknak', 'külön szoba', 'zárható', 'paraván, függöny', 'kényelmes ülés', 'csendes', 'fűtött', 'pelenkázó a közelben', 'kézmosó', 'ivóvíz', 'babakocsival bejárható', 'nyitvatartáshoz kötött'],
  lift: ['metró', 'aluljáró', 'vasútállomás', 'villamos-, HÉV-megálló', 'felüljáró', 'bevásárlóközpont', 'tágas, befér a babakocsi', 'szűk', 'gyakran rossz', 'üvegfalú', 'tiszta', 'koszos', 'nyitvatartáshoz kötött'],
  csaladbarat: ['kávézó', 'étterem', 'cukrászda', 'bolt', 'múzeum, kiállítás', 'könyvtár', 'játszóház', 'etetőszék', 'gyerekmenü', 'játszósarok', 'pelenkázó', 'babakocsival bejárható', 'akadálymentes', 'szoptatásbarát', 'bébiétel melegítése', 'terasz', 'fedett'],
  akadaly: ['a lift nem működik', 'építkezés', 'autó a járdán', 'lezárt út', 'kátyú, gödör', 'hó, jég', 'víz, sár', 'kidőlt fa, ág', 'egyéb akadály']};
const jSt = (tipus, a) => (J_ST[tipus] || J_ALLAPOT)[a];
const J_SZIN = {g: 'var(--g)', y: '#e39b0f', r: 'var(--r)'};
const fotoUrlA = p => p ? tsb.storage.from('fotok').getPublicUrl(p).data.publicUrl : '';
const jSzur = {q: '', tipus: '', allapot: '', mod: '', lap: 0};
const J_LAP = 50;

async function nyitottJelentesek() {
  const {data} = await tsb.from('jelentesek').select('id,jeloles,hozzaszolas,ok,letrehozva,hozzaszolasok(jeloles)').eq('lezarva', false);
  return (data || []).map(j => ({...j, jel: j.jeloles || j.hozzaszolasok?.jeloles}));
}

async function jelolesLista() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  const jelentesek = await nyitottJelentesek();
  const jelentettIds = [...new Set(jelentesek.map(j => j.jel).filter(Boolean))];
  let q = tsb.from('jelolesek_osszes').select('id,tipus,nev,allapot,rejtett,szerzo_nev,letrehozva,modositva,hozzaszolas_db,mar_nem_db,foto_ut', {count: 'exact'});
  if (jSzur.q) q = q.ilike('nev', `%${jSzur.q.replace(/[%_,()]/g, ' ')}%`);
  if (jSzur.tipus) q = q.eq('tipus', jSzur.tipus);
  if (jSzur.szerzo) q = q.eq('szerzo', jSzur.szerzo);
  if (jSzur.allapot) q = q.eq('allapot', jSzur.allapot);
  if (jSzur.mod === 'rejtett') q = q.eq('rejtett', true);
  if (jSzur.mod === 'jelentett') q = q.in('id', jelentettIds.length ? jelentettIds : ['00000000-0000-0000-0000-000000000000']);
  if (jSzur.mod === 'marnem') q = q.gt('mar_nem_db', 0);
  if (jSzur.mod === 'regi') q = q.lt('utoljara_megerositve', new Date(Date.now() - 90 * 86400e3).toISOString()).eq('rejtett', false);
  if (jSzur.mod === 'partner') q = q.eq('partner', true);
  const {data, count, error} = await q.order('modositva', {ascending: false}).range(jSzur.lap * J_LAP, jSzur.lap * J_LAP + J_LAP - 1);
  if (error) return $t().innerHTML = `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const opt = (o, v) => Object.entries(o).map(([k, s]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${s}</option>`).join('');
  const lapok = Math.ceil((count || 0) / J_LAP);
  $t().innerHTML = `<div class="sor"><h1 style="margin:0;flex:1">Jelölések <span class="mute" style="font-size:18px;font-weight:600">${count ?? 0} db</span></h1>
      ${jelentettIds.length ? `<button class="btn" type="button" data-gyors="jelentett">🚩 ${jelentettIds.length} jelentett jelölés</button>` : ''}
      <button class="btn" type="button" onclick="duplak()">🔁 Dupla jelölések</button></div>
    <form class="sor" id="jSzuro" style="margin-top:12px">
      <input type="text" id="jQ" placeholder="Keresés névre…" value="${tEsc(jSzur.q)}" style="flex:1;min-width:180px">
      <select id="jTipus" class="valaszt"><option value="">Minden típus</option>${opt(J_TIPUS, jSzur.tipus)}</select>
      <select id="jAllapot" class="valaszt"><option value="">Minden állapot</option>${opt({g: '🟢 Jó', y: '🟡 Közepes', r: '🔴 Rossz'}, jSzur.allapot)}</select>
      <select id="jMod" class="valaszt"><option value="">Mind</option>${opt({jelentett: '🚩 Jelentettek', rejtett: '🙈 Rejtettek', marnem: '⚠️ „Már nem így van” jelzéssel', regi: '🕰️ 90 napja nem megerősített', partner: '⭐ Partnerek'}, jSzur.mod)}</select>
      <button class="btn" type="submit">Szűrés</button></form>
    ${jSzur.szerzo ? `<p class="sor" style="margin:10px 0 0">Csak <b>${tEsc(jSzur.szerzoNev || '')}</b> jelölései <button class="btn kicsi" type="button" data-mindenki="1">✕ Mindenkié</button></p>` : ''}
    <div class="sor" id="tomeges" hidden style="margin-top:12px;padding:8px 12px;border-radius:12px;background:var(--soft)"><b id="tDb"></b>
      <button class="btn kicsi" type="button" data-tomeg="elrejt">🙈 Elrejt</button><button class="btn kicsi" type="button" data-tomeg="megjelenit">👁️ Megjelenít</button>
      <button class="btn kicsi vesz" type="button" data-tomeg="torol">Töröl</button><button class="btn kicsi" type="button" data-tomeg="semmi">Kijelölés megszüntetése</button></div>
    ${data.length ? `<table class="tabla"><thead><tr><th style="width:28px"><input type="checkbox" id="mind" title="Mind kijelölése ezen az oldalon" style="width:18px;height:18px"></th><th></th><th>Név</th><th>Típus / állapot</th><th>Szerző</th><th>Módosítva</th><th></th></tr></thead><tbody>
    ${data.map(j => `<tr data-sor="j-${j.id}"${j.rejtett ? ' style="opacity:.6"' : ''}><td><input type="checkbox" data-jkij="${j.id}" style="width:18px;height:18px"></td><td><div class="bk" style="${j.foto_ut ? `background-image:url('${tEsc(fotoUrlA(j.foto_ut))}')` : ''}"></div></td>
      <td><b>${tEsc(j.nev)}</b><div class="sor" style="gap:4px;margin-top:2px">${j.rejtett ? '<span class="cimke piros">Rejtett</span>' : ''}${j.partner ? '<span class="cimke zold">⭐ Partner</span>' : ''}${jelentettIds.includes(j.id) ? '<span class="cimke piros">🚩 Jelentve</span>' : ''}${j.mar_nem_db ? `<span class="cimke">⚠️ Már nem így van: ${j.mar_nem_db}</span>` : ''}${j.hozzaszolas_db ? `<span class="cimke">💬 ${j.hozzaszolas_db}</span>` : ''}</div></td>
      <td>${J_TIPUS[j.tipus] || j.tipus}<div class="seged"><span style="color:${J_SZIN[j.allapot]}">●</span> ${tEsc(jSt(j.tipus, j.allapot))}</div></td>
      <td>${tEsc(j.szerzo_nev)}</td><td class="mute">${datum(j.modositva)}</td>
      <td class="gombok"><a class="btn kicsi" href="./#j=${j.id}" target="_blank">Térképen</a>
        <button class="btn kicsi" type="button" data-szerk="${j.id}">Szerkeszt</button>
        <button class="btn kicsi" type="button" data-rejt="${j.id}" data-ertek="${!j.rejtett}">${j.rejtett ? 'Megjelenít' : 'Elrejt'}</button>
        <button class="btn kicsi vesz" type="button" data-torol="${j.id}" data-cim="${tEsc(j.nev)}" data-foto="${tEsc(j.foto_ut || '')}">Töröl</button></td></tr>`).join('')}
    </tbody></table>
    ${lapok > 1 ? `<div class="sor" style="justify-content:center;margin-top:16px"><button class="btn kicsi" type="button" data-lap="${jSzur.lap - 1}" ${jSzur.lap ? '' : 'disabled'}>‹ Előző</button>
      <span class="mute">${jSzur.lap + 1}. / ${lapok} oldal</span><button class="btn kicsi" type="button" data-lap="${jSzur.lap + 1}" ${jSzur.lap + 1 < lapok ? '' : 'disabled'}>Következő ›</button></div>` : ''}`
    : '<p class="ures">Nincs a szűrésnek megfelelő jelölés.</p>'}`;
  $('jSzuro').onsubmit = e => {
    e.preventDefault();
    Object.assign(jSzur, {q: $('jQ').value.trim(), tipus: $('jTipus').value, allapot: $('jAllapot').value, mod: $('jMod').value, lap: 0});
    jelolesLista();
  };
  // tömeges műveletek a kijelölt sorokon
  const kijelolt = () => [...$t().querySelectorAll('[data-jkij]:checked')].map(c => c.dataset.jkij);
  const tFrissit = () => { const n = kijelolt().length; $('tomeges').hidden = !n; $('tDb').textContent = `${n} kijelölve:`; };
  $t().onchange = e => {
    if (e.target.id === 'mind') $t().querySelectorAll('[data-jkij]').forEach(c => { if (!c.closest('tr').hidden) c.checked = e.target.checked; });
    if (e.target.id === 'mind' || e.target.dataset.jkij) tFrissit();
  };
  $t().onclick = async e => {
    const g = e.target.closest('button'); if (!g) return;
    const d = g.dataset;
    if (d.tomeg) {
      const ids = kijelolt(); if (!ids.length) return;
      if (d.tomeg === 'semmi') { $t().querySelectorAll('[data-jkij], #mind').forEach(c => c.checked = false); return tFrissit(); }
      if (d.tomeg === 'torol') {
        const fotok = data.filter(x => ids.includes(x.id) && x.foto_ut).map(x => x.foto_ut);
        torolVisszavonhato(ids.map(i => 'j-' + i), `${ids.length} jelölés törölve.`, async () => {
          const {error} = await tsb.from('jelolesek').delete().in('id', ids);
          if (error) return error;
          if (fotok.length) await tsb.storage.from('fotok').remove(fotok);
        });
        $t().querySelectorAll('[data-jkij], #mind').forEach(c => c.checked = false); return tFrissit();
      }
      const rejt = d.tomeg === 'elrejt';
      const {error} = await tsb.from('jelolesek').update({rejtett: rejt}).in('id', ids);
      return error ? uzen(error.message, true) : (uzen(`${ids.length} jelölés ${rejt ? 'elrejtve' : 'újra látható'}.`), jelolesLista());
    }
    if (d.gyors) { Object.assign(jSzur, {q: '', tipus: '', allapot: '', mod: d.gyors, lap: 0}); return jelolesLista(); }
    if (d.lap) { jSzur.lap = +d.lap; return jelolesLista(); }
    if (d.mindenki) { jSzur.szerzo = ''; jSzur.lap = 0; return jelolesLista(); }
    if (d.szerk) return jelolesSzerk(d.szerk);
    if (d.rejt) {
      const {error} = await tsb.from('jelolesek').update({rejtett: d.ertek === 'true'}).eq('id', d.rejt);
      return error ? uzen(error.message, true) : (uzen(d.ertek === 'true' ? 'Elrejtve – csak a szerző és a moderátorok látják.' : 'Újra látható.'), jelolesLista());
    }
    if (d.torol) return jelolesTorol(d.torol, d.cim, d.foto);
  };
}

// kérdés nélkül töröl, 7 mp-ig visszavonható (admin.html: torolVisszavonhato); a hozzászólások, értékelések vele törlődnek
function jelolesTorol(id, nev, foto, utana) {
  torolVisszavonhato('j-' + id, `„${nev}” törölve.`, async () => {
    const {error} = await tsb.from('jelolesek').delete().eq('id', id);
    if (error) return error;
    if (foto) await tsb.storage.from('fotok').remove([foto]);
  });
  utana?.();
}

async function jelolesSzerk(id) {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  const [{data: j, error}, {data: hsz}, jelentesek] = await Promise.all([
    tsb.from('jelolesek_osszes').select('*').eq('id', id).single(),
    tsb.from('hozzaszolasok').select('id,szoveg,rejtett,letrehozva,profiles!hozzaszolasok_szerzo_fkey(nev)').eq('jeloles', id).order('letrehozva'),
    nyitottJelentesek()]);
  if (error) { uzen(error.message, true); return jelolesLista(); }
  const sajatJel = jelentesek.filter(r => r.jel === id);
  const pont = j.geom.type === 'Point';
  const d = {tipus: j.tipus, cimkek: [...j.cimkek], foto_ut: j.foto_ut, ujFoto: null, fotoTorol: false};
  const helyTipusok = pont ? Object.keys(J_TIPUS).filter(k => k !== 'szakasz') : ['szakasz'];

  $t().innerHTML = `<div class="sor" style="margin-bottom:8px"><button class="btn" type="button" id="vissza">‹ Jelölések</button>
      <h1 style="margin:0;flex:1;font-size:26px">Jelölés szerkesztése</h1>
      <a class="btn" href="./#j=${j.id}" target="_blank">🗺️ Térképen</a>
      <button class="btn vesz" type="button" id="torol">Törlés</button>
      <button class="btn pri" type="button" id="ment">💾 Mentés</button></div>
    <p class="mute" style="margin:0 0 8px">Beküldte: <b>${tEsc(j.szerzo_nev)}</b> · ${datum(j.letrehozva)} · utoljára módosítva: ${datum(j.modositva)}
      ${j.ertekeles_db ? ` · ★ ${j.atlag} (${j.ertekeles_db})` : ''} · így van: ${j.igy_van_db}, már nem: ${j.mar_nem_db}</p>
    ${sajatJel.length ? `<div style="border:2px solid var(--r);border-radius:12px;padding:10px 14px;margin:8px 0 4px"><b>🚩 Nyitott jelentések</b>
      ${sajatJel.map(r => `<div class="sor" style="justify-content:space-between;border-top:1px solid var(--line);padding:6px 0;margin-top:6px">
        <span>${r.hozzaszolas ? '<span class="cimke">hozzászólásról</span> ' : ''}${tEsc(r.ok)} <span class="mute">· ${datum(r.letrehozva)}</span></span>
        <button class="btn kicsi" type="button" data-lezar="${r.id}">✓ Lezárás</button></div>`).join('')}</div>` : ''}
    <div class="szerk"><div>
      <label class="f" for="jNev">Név</label><input type="text" id="jNev" maxlength="80" value="${tEsc(j.nev)}">
      <div class="ket"><div><label class="f" for="jTip">Típus</label>
        <select id="jTip" class="valaszt" style="width:100%" ${pont ? '' : 'disabled'}>${helyTipusok.map(k => `<option value="${k}" ${k === j.tipus ? 'selected' : ''}>${J_TIPUS[k]}</option>`).join('')}</select>
        ${pont ? '' : '<div class="seged">Útszakasz típusa nem változtatható.</div>'}</div>
      <div><label class="f" for="jAll">Állapot</label><select id="jAll" class="valaszt" style="width:100%"></select></div></div>
      <label class="f">Címkék</label><div class="sor" id="jCimkek" style="gap:6px"></div>
      <label class="f" for="jLeiras">Leírás</label><textarea id="jLeiras" rows="4" maxlength="1000">${tEsc(j.leiras || '')}</textarea>
      <label class="f">Fotó</label>
      <div class="borito"><div class="bk" id="jFoto" style="aspect-ratio:4/3"></div><div class="sor">
        <button class="btn kicsi" type="button" id="jFotoFel">📷 Csere</button><button class="btn kicsi" type="button" id="jFotoLe">Fotó törlése</button></div></div>
      ${pont ? `<label class="f">Hely (szélesség, hosszúság)</label><div class="ket">
        <input type="number" id="jLat" step="0.000001" value="${j.geom.coordinates[1]}"><input type="number" id="jLng" step="0.000001" value="${j.geom.coordinates[0]}"></div>
        <div class="seged">Pontosabb helyet Google Térképről is másolhatsz (jobb klikk a helyre). <a href="https://www.openstreetmap.org/?mlat=${j.geom.coordinates[1]}&mlon=${j.geom.coordinates[0]}#map=18/${j.geom.coordinates[1]}/${j.geom.coordinates[0]}" target="_blank" rel="noopener">Megnézem OSM-en</a></div>`
        : `<p class="seged">Útszakasz: ${j.geom.coordinates.length} pont. Az útvonal alakját a térképen lehet újrarajzolni.</p>`}
      <label class="csek"><input type="checkbox" id="jRejtett" ${j.rejtett ? 'checked' : ''}> Rejtett (csak a szerző és a moderátorok látják)</label>
      <div style="border:1px solid var(--line);border-radius:14px;padding:4px 14px 14px;margin-top:16px">
        <label class="csek"><input type="checkbox" id="jPartner" ${j.partner ? 'checked' : ''}> ⭐ Bababarát partner</label>
        <div class="seged">A térképen arany kerettel és „Bababarát partner” jelvénnyel látszik, a saját leírásával és linkjével.</div>
        <div id="partnerMezok" ${j.partner ? '' : 'hidden'}>
          <label class="f" for="pLeiras">Partner bemutatkozása</label><textarea id="pLeiras" rows="3" maxlength="500" placeholder="pl. Babakocsival is kényelmes kávézó, pelenkázóval és etetőszékkel.">${tEsc(j.partner_info?.leiras || '')}</textarea>
          <label class="f" for="pKedv">Kedvezmény Gördülünk-felhasználóknak <span class="mute" style="font-weight:400">(nem kötelező)</span></label><input type="text" id="pKedv" maxlength="120" value="${tEsc(j.partner_info?.kedvezmeny || '')}" placeholder="pl. 10% a babaételekre">
          <label class="f" for="pLink">Weboldal</label><input type="text" id="pLink" maxlength="300" value="${tEsc(j.partner_info?.link || '')}" placeholder="https://…">
          <label class="f">Logó</label><div class="borito"><div class="bk" id="pLogo" style="aspect-ratio:1;width:90px;background-size:contain"></div><div class="sor">
            <button class="btn kicsi" type="button" id="pLogoFel">📷 Feltöltés</button><button class="btn kicsi" type="button" id="pLogoLe">Eltávolítás</button></div></div>
        </div></div>
    </div>
    <div><h3 style="margin:16px 0 6px">💬 Hozzászólások (${(hsz || []).length})</h3><div id="jHsz"></div></div></div>`;

  const allapotok = () => { const v = $('jAll').value || j.allapot; $('jAll').innerHTML = ['g', 'y', 'r'].map(a => `<option value="${a}" ${a === v ? 'selected' : ''}>${{g: '🟢', y: '🟡', r: '🔴'}[a]} ${tEsc(jSt(d.tipus, a))}</option>`).join(''); };
  const cimkek = () => {
    const lista = J_CIMKEK[d.tipus] || J_CIMKEK.ut, mind = [...lista, ...d.cimkek.filter(c => !lista.includes(c))];
    $('jCimkek').innerHTML = mind.map(c => `<button type="button" class="btn kicsi" data-cimke="${tEsc(c)}" aria-pressed="${d.cimkek.includes(c)}" style="${d.cimkek.includes(c) ? 'background:var(--acc);color:var(--accink);border-color:var(--acc)' : ''}${lista.includes(c) ? '' : ';text-decoration:line-through'}" title="${lista.includes(c) ? '' : 'Ehhez a típushoz nem tartozik – mentéskor megmarad, ha bekapcsolva hagyod'}">${tEsc(c)}</button>`).join('');
  };
  const foto = () => {
    const u = d.ujFoto ? URL.createObjectURL(d.ujFoto) : !d.fotoTorol && d.foto_ut ? fotoUrlA(d.foto_ut) : '';
    $('jFoto').style.backgroundImage = u ? `url('${u}')` : '';
  };
  const hozzaszolasok = () => {
    $('jHsz').innerHTML = (hsz || []).length ? hsz.map(h => `<div data-sor="h-${h.id}" style="border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-bottom:8px;${h.rejtett ? 'opacity:.6' : ''}">
      <div class="sor" style="justify-content:space-between"><span><b>${tEsc(h.profiles?.nev || '?')}</b> <span class="mute" style="font-size:13px">· ${datum(h.letrehozva)}</span> ${h.rejtett ? '<span class="cimke piros">Rejtett</span>' : ''}</span></div>
      <textarea rows="2" maxlength="1000" data-hszszoveg="${h.id}" style="margin-top:6px">${tEsc(h.szoveg)}</textarea>
      <div class="sor" style="gap:6px;margin-top:6px;justify-content:flex-end">
        <button class="btn kicsi" type="button" data-hszment="${h.id}">Szöveg mentése</button>
        <button class="btn kicsi" type="button" data-hszrejt="${h.id}">${h.rejtett ? 'Megjelenít' : 'Elrejt'}</button>
        <button class="btn kicsi vesz" type="button" data-hsztorol="${h.id}">Töröl</button></div></div>`).join('')
      : '<p class="mute">Nincs hozzászólás.</p>';
  };
  allapotok(); cimkek(); foto(); hozzaszolasok();
  let pLogo = j.partner_info?.logo || null;
  const logo = () => { $('pLogo').style.backgroundImage = pLogo ? `url('${kepUrl(pLogo)}')` : ''; };
  logo();
  $('jPartner').onchange = () => { $('partnerMezok').hidden = !$('jPartner').checked; valt(); };
  ['pLeiras', 'pKedv', 'pLink'].forEach(k => $(k).addEventListener('input', () => valt()));
  $('pLogoFel').onclick = async () => { const [f] = await fajlValaszt(false); if (!f) return; try { pLogo = await feltolt(f, 'partnerek'); logo(); valt(); } catch (e) { uzen(e.message, true); } };
  $('pLogoLe').onclick = () => { pLogo = null; logo(); valt(); };
  const valt = () => { piszkos = true; };
  ['jNev', 'jLeiras', 'jAll', 'jRejtett', 'jLat', 'jLng'].forEach(k => $(k)?.addEventListener('input', valt));
  $('jTip').onchange = () => { d.tipus = $('jTip').value; allapotok(); cimkek(); valt(); };
  $('jCimkek').onclick = e => {
    const c = e.target.closest('[data-cimke]')?.dataset.cimke; if (!c) return;
    d.cimkek = d.cimkek.includes(c) ? d.cimkek.filter(x => x !== c) : [...d.cimkek, c]; cimkek(); valt();
  };
  $('jFotoFel').onclick = async () => { const [f] = await fajlValaszt(false); if (f) { d.ujFoto = f; d.fotoTorol = false; foto(); valt(); } };
  $('jFotoLe').onclick = () => { d.ujFoto = null; d.fotoTorol = true; foto(); valt(); };
  $('vissza').onclick = () => { if (elvet()) { piszkos = false; jelolesLista(); } };
  $('torol').onclick = () => jelolesTorol(j.id, j.nev, j.foto_ut, () => { piszkos = false; jelolesLista(); });

  $('ment').onclick = async () => {
    const adat = {nev: $('jNev').value.trim(), tipus: d.tipus, allapot: $('jAll').value, cimkek: d.cimkek,
      leiras: $('jLeiras').value.trim() || null, rejtett: $('jRejtett').checked};
    if (adat.nev.length < 2) return uzen('A név legalább 2 karakter legyen.', true);
    adat.partner = $('jPartner').checked;
    let pl = $('pLink').value.trim(); if (pl && !/^https?:\/\//.test(pl)) pl = 'https://' + pl;
    adat.partner_info = adat.partner ? {leiras: $('pLeiras').value.trim() || null, kedvezmeny: $('pKedv').value.trim() || null, link: pl || null, logo: pLogo} : null;
    if (pont) {
      const lat = +$('jLat').value, lng = +$('jLng').value;
      if (!(lat > 45.5 && lat < 48.7 && lng > 16 && lng < 23)) return uzen('A hely Magyarországon kívül esik – ellenőrizd a koordinátákat.', true);
      if (lat !== j.geom.coordinates[1] || lng !== j.geom.coordinates[0]) adat.geom = {type: 'Point', coordinates: [lng, lat]};
    }
    $('ment').disabled = true;
    const regiFoto = d.foto_ut;
    try {
      if (d.ujFoto) {
        const b = await kicsinyit(d.ujFoto);
        const ut = `${user.id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const {error: fe} = await tsb.storage.from('fotok').upload(ut, b.type === 'image/jpeg' ? b : await jpegge(b), {contentType: 'image/jpeg'});
        if (fe) throw fe;
        adat.foto_ut = ut;
      } else if (d.fotoTorol) adat.foto_ut = null;
      const {error: me} = await tsb.from('jelolesek').update(adat).eq('id', j.id);
      if (me) throw me;
      if (regiFoto && 'foto_ut' in adat && adat.foto_ut !== regiFoto) await tsb.storage.from('fotok').remove([regiFoto]);
      piszkos = false; uzen('Mentve.'); jelolesSzerk(j.id);
    } catch (e) { uzen(e.message, true); $('ment').disabled = false; }
  };

  $('jHsz').onclick = async e => {
    const g = e.target.closest('button'); if (!g) return;
    const d2 = g.dataset, h = (hsz || []).find(x => x.id === (d2.hszment || d2.hszrejt || d2.hsztorol));
    if (!h) return;
    let error;
    if (d2.hszment) {
      const sz = document.querySelector(`[data-hszszoveg="${h.id}"]`).value.trim();
      if (!sz) return uzen('A hozzászólás nem lehet üres – inkább töröld.', true);
      ({error} = await tsb.from('hozzaszolasok').update({szoveg: sz}).eq('id', h.id)); if (!error) h.szoveg = sz;
    }
    if (d2.hszrejt) { ({error} = await tsb.from('hozzaszolasok').update({rejtett: !h.rejtett}).eq('id', h.id)); if (!error) h.rejtett = !h.rejtett; }
    if (d2.hsztorol) return torolVisszavonhato('h-' + h.id, 'Hozzászólás törölve.', async () => (await tsb.from('hozzaszolasok').delete().eq('id', h.id)).error,
      () => { hsz.splice(hsz.indexOf(h), 1); if ($('jHsz')) hozzaszolasok(); });
    if (error) return uzen(error.message, true);
    uzen('Kész.'); hozzaszolasok();
  };
  $t().onclick = async e => {
    const l = e.target.closest('[data-lezar]'); if (!l) return;
    const {error} = await tsb.from('jelentesek').update({lezarva: true}).eq('id', l.dataset.lezar);
    if (error) return uzen(error.message, true);
    l.closest('.sor').remove(); uzen('Jelentés lezárva.'); fulJelvenyek();
  };
}

// a fotók tárolója csak jpeg/png/webp-t fogad; a gif-et jpeggé alakítjuk
async function jpegge(blob) {
  const img = await createImageBitmap(blob), c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
}

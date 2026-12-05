/* Gördülünk admin – felhasználók: létszám, aktivitás, új jelszó küldése.
   Az adatokat a public.admin_felhasznalok() adatbázis-függvény adja (csak moderátornak).
   Új jelszó: jelszó-visszaállító levél megy a felhasználónak; a jelszót ő adja meg a térképen, az admin nem látja. Az admin.html tölti be. */
const fSzur = {q: '', mod: ''};
const NAP = 86400e3;
const reg = d => d ? Date.now() - new Date(d).getTime() : Infinity;
const mikorRel = d => {
  if (!d) return '<span class="mute">soha</span>';
  const n = Math.floor(reg(d) / NAP);
  return n < 1 ? 'ma' : n === 1 ? 'tegnap' : n < 30 ? `${n} napja` : datum(d);
};

async function felhasznalok() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  const {data, error} = await tsb.rpc('admin_felhasznalok');
  if (error) return $t().innerHTML = /admin_felhasznalok|function/i.test(error.message)
    ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-05_felhasznalok.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const aktiv = (u, nap) => reg(u.utolso_aktivitas) < nap * NAP;
  const stat = {
    osszes: data.length,
    het: data.filter(u => aktiv(u, 7)).length,
    honap: data.filter(u => aktiv(u, 30)).length,
    uj: data.filter(u => reg(u.regisztralt) < 7 * NAP).length,
    hozzajarult: data.filter(u => u.jelolesek > 0 || u.hozzaszolasok > 0).length,
    megerositetlen: data.filter(u => !u.megerositve).length};
  const q = fSzur.q.toLowerCase();
  const lista = data.filter(u => (!q || (u.email || '').toLowerCase().includes(q) || (u.nev || '').toLowerCase().includes(q))
    && (!fSzur.mod || ({aktiv: () => aktiv(u, 30), inaktiv: () => !aktiv(u, 30), uj: () => reg(u.regisztralt) < 7 * NAP,
      hozzajarult: () => u.jelolesek > 0 || u.hozzaszolasok > 0, tiltott: () => u.tiltva, megerositetlen: () => !u.megerositve, moderator: () => u.moderator}[fSzur.mod] || (() => true))()));
  const k = (szam, cim, mod) => `<button type="button" class="stat" data-mod="${mod}" ${fSzur.mod === mod ? 'aria-pressed="true"' : ''}><b>${szam}</b><span>${cim}</span></button>`;
  $t().innerHTML = `<style>.statok{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:14px 0}
    .stat{border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--bg);text-align:left;cursor:pointer;display:flex;flex-direction:column}
    .stat:hover{background:var(--soft)}.stat[aria-pressed=true]{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}
    .stat b{font-size:28px;line-height:1.1}.stat span{color:var(--mute);font-size:14px}
    .pont{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}</style>
    <h1 style="margin:0">Felhasználók</h1>
    <div class="statok">${k(stat.osszes, 'regisztrált', '')}${k(stat.het, 'aktív az elmúlt 7 napban', 'aktiv')}${k(stat.honap, 'aktív az elmúlt 30 napban', 'aktiv')}
      ${k(stat.uj, 'új az elmúlt 7 napban', 'uj')}${k(stat.hozzajarult, 'jelölt vagy hozzászólt', 'hozzajarult')}${k(stat.megerositetlen, 'nem erősítette meg az e-mailt', 'megerositetlen')}</div>
    <form class="sor" id="fSzuro"><input type="text" id="fQ" placeholder="Keresés névre vagy e-mailre…" value="${tEsc(fSzur.q)}" style="flex:1;min-width:200px">
      <select id="fMod" class="valaszt"><option value="">Mindenki</option>${Object.entries({aktiv: 'Aktív (30 nap)', inaktiv: 'Inaktív (30 napja nem)', uj: 'Új (7 nap)', hozzajarult: 'Jelölt / hozzászólt', megerositetlen: 'Megerősítetlen e-mail', moderator: 'Moderátorok', tiltott: '🚫 Kitiltottak'}).map(([v, s]) => `<option value="${v}" ${fSzur.mod === v ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <button class="btn" type="submit">Szűrés</button></form>
    <p class="seged">Aktív = az elmúlt 30 napban belépett, jelölt, hozzászólt, értékelt vagy megerősített valamit. ${lista.length} találat.</p>
    <table class="tabla"><thead><tr><th></th><th>Név / e-mail</th><th>Regisztrált</th><th>Utoljára aktív</th><th>Jelölés / hsz.</th><th></th></tr></thead><tbody>
    ${lista.map(u => `<tr><td>${typeof avKod === 'function' && avKod(u.avatar) ? avatarSvg(u.avatar, 40) : '<div style="width:40px;height:40px;border-radius:50%;background:var(--soft)"></div>'}</td>
      <td><b>${tEsc(u.nev || '–')}</b> ${u.moderator ? '<span class="cimke zold">Moderátor</span>' : ''} ${u.megerositve ? '' : '<span class="cimke piros">Nem megerősített</span>'} ${u.tiltva ? '<span class="cimke piros">🚫 Kitiltva</span>' : ''}
        <div class="seged">${tEsc(u.email || '')}</div></td>
      <td class="mute">${datum(u.regisztralt)}</td>
      <td><span class="pont" style="background:${aktiv(u, 7) ? 'var(--g)' : aktiv(u, 30) ? '#e39b0f' : 'var(--line)'}"></span>${mikorRel(u.utolso_aktivitas)}
        <div class="seged">belépés: ${mikorRel(u.utolso_belepes)}</div></td>
      <td>${u.jelolesek} / ${u.hozzaszolasok}</td>
      <td class="gombok">${u.jelolesek ? `<button class="btn kicsi" type="button" data-jelolesei="${u.id}" data-nev="${tEsc(u.nev || '')}">Jelölései</button>` : ''}
        <button class="btn kicsi" type="button" data-akt="${u.id}" data-nev="${tEsc(u.nev || '')}">📈 Aktivitás</button>
        ${u.id === user.id || u.moderator ? '' : `<button class="btn kicsi${u.tiltva ? '' : ' vesz'}" type="button" data-tilt="${u.id}" data-nev="${tEsc(u.nev || u.email || '')}" data-ertek="${!u.tiltva}">${u.tiltva ? 'Tiltás feloldása' : '🚫 Kitiltás'}</button>`}
        ${u.id === user.id || u.tiltva ? '' : `<button class="btn kicsi" type="button" data-admin="${u.id}" data-nev="${tEsc(u.nev || u.email || '')}" data-ertek="${!u.moderator}">${u.moderator ? 'Admin jog elvétele' : '⭐ Admin jog'}</button>`}
        ${u.email ? `<button class="btn kicsi" type="button" data-jelszo="${tEsc(u.email)}">🔑 Új jelszó</button>` : ''}</td></tr>`).join('')}
    </tbody></table>`;
  $('fSzuro').onsubmit = e => { e.preventDefault(); fSzur.q = $('fQ').value.trim(); fSzur.mod = $('fMod').value; felhasznalok(); };
  $t().onclick = async e => {
    const s = e.target.closest('.stat');
    if (s) { fSzur.mod = s.getAttribute('aria-pressed') ? '' : s.dataset.mod; return felhasznalok(); }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.jelszo) {
      b.disabled = true;
      const {error} = await tsb.auth.resetPasswordForEmail(b.dataset.jelszo, {redirectTo: location.origin + '/'});
      if (error) { b.disabled = false; return uzen(/rate|limit|seconds/i.test(error.message) ? 'Túl sok levél ment ki rövid időn belül – próbáld újra pár perc múlva.' : error.message, true); }
      b.textContent = '✓ Levél elküldve';
      uzen(`Jelszó-visszaállító levél elküldve: ${b.dataset.jelszo}. A linkre kattintva ő maga ad meg új jelszót – te nem látod.`);
    }
    if (b.dataset.akt) { Object.assign(aSzur, {user: b.dataset.akt, userNev: b.dataset.nev || 'Névtelen', tipus: ''}); ful = 'aktivitas'; return foOldal(); }
    if (b.dataset.tilt) return tiltas(b.dataset.tilt, b.dataset.nev, b.dataset.ertek === 'true', b);
    if (b.dataset.admin) return adminJog(b.dataset.admin, b.dataset.nev, b.dataset.ertek === 'true', b);
    if (b.dataset.jelolesei !== undefined) { Object.assign(jSzur, {q: '', tipus: '', allapot: '', mod: '', lap: 0, szerzo: b.dataset.jelolesei, szerzoNev: b.dataset.nev}); ful = 'jelolesek'; foOldal(); }
  };
}

/* ---------- AKTIVITÁS: napi grafikon + eseménynapló (public.admin_aktivitas) ---------- */
const A_TIP = {regisztracio: ['🆕', 'Regisztrált'], belepes: ['🔓', 'Belépett'], jeloles: ['📍', 'Új jelölés'], jeloles_mod: ['✏️', 'Jelölést módosított'],
  hozzaszolas: ['💬', 'Hozzászólt'], ertekeles: ['⭐', 'Értékelt'], igy_van: ['👍', 'Megerősítette: így van'], mar_nem: ['⚠️', 'Jelezte: már nem így van'], visszajelzes: ['✉️', 'Visszajelzést küldött']};
const aSzur = {napok: 30, user: null, userNev: '', tipus: ''};

async function aktivitas() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  const {data, error} = await tsb.rpc('admin_aktivitas', {p_napok: aSzur.napok, p_user: aSzur.user});
  if (error) return $t().innerHTML = /admin_aktivitas|function/i.test(error.message)
    ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-05_felhasznalok.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  // napi bontás: aktív felhasználók (különböző személyek) és események
  const napok = [];
  for (let i = aSzur.napok - 1; i >= 0; i--) { const d = new Date(Date.now() - i * NAP); napok.push({kulcs: d.toLocaleDateString('sv'), d, emberek: new Set(), esemeny: 0, uj: 0}); }
  const nap = Object.fromEntries(napok.map(n => [n.kulcs, n]));
  for (const e of data) {
    const n = nap[new Date(e.ido).toLocaleDateString('sv')]; if (!n) continue;
    if (e.user_id) n.emberek.add(e.user_id);
    if (e.tipus === 'regisztracio') n.uj++; else if (e.tipus !== 'belepes') n.esemeny++;
  }
  const max = Math.max(1, ...napok.map(n => Math.max(n.emberek.size, n.esemeny)));
  const emberek = new Set(data.map(e => e.user_id).filter(Boolean)).size;
  const db = t => data.filter(e => e.tipus === t).length;
  const lista = aSzur.tipus ? data.filter(e => e.tipus === aSzur.tipus) : data;
  $t().innerHTML = `<style>.grafikon{display:flex;align-items:flex-end;gap:3px;height:160px;padding:10px 0 0;border-bottom:1px solid var(--line)}
    .grafikon .o{flex:1;display:flex;align-items:flex-end;gap:1px;height:100%;position:relative}
    .grafikon .o i{flex:1;border-radius:3px 3px 0 0;min-height:1px}
    .grafikon .o:hover{background:var(--soft)}
    .naplo .e{display:grid;grid-template-columns:30px 1fr auto;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);align-items:start}
    .naplo .e .ik{font-size:18px;text-align:center}</style>
    <div class="sor"><h1 style="margin:0;flex:1">Aktivitás${aSzur.user ? `: ${tEsc(aSzur.userNev)}` : ''}</h1>
      ${aSzur.user ? '<button class="btn kicsi" type="button" data-mindenki="1">✕ Mindenki</button>' : ''}
      ${[7, 30, 90].map(n => `<button class="btn kicsi" type="button" data-napok="${n}" ${aSzur.napok === n ? 'style="background:var(--acc);color:var(--accink);border-color:var(--acc)"' : ''}>${n} nap</button>`).join('')}</div>
    <div class="statok" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:14px 0">
      ${[[emberek, 'aktív felhasználó'], [db('regisztracio'), 'új regisztráció'], [db('jeloles'), 'új jelölés'], [db('hozzaszolas'), 'hozzászólás'],
        [db('ertekeles') + db('igy_van') + db('mar_nem'), 'értékelés / megerősítés']].map(([n, s]) => `<div style="border:1px solid var(--line);border-radius:14px;padding:12px 14px"><b style="font-size:26px">${n}</b><div class="mute" style="font-size:14px">${s}</div></div>`).join('')}</div>
    <div class="sor" style="gap:16px;font-size:14px"><span><i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:var(--acc)"></i> aktív felhasználók naponta</span>
      <span><i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:#e39b0f"></i> tevékenységek (jelölés, hozzászólás, értékelés…)</span></div>
    <div class="grafikon">${napok.map(n => `<div class="o" title="${n.d.toLocaleDateString('hu-HU', {month: 'short', day: 'numeric', weekday: 'short'})}: ${n.emberek.size} aktív felhasználó, ${n.esemeny} tevékenység${n.uj ? `, ${n.uj} új regisztráció` : ''}">
      <i style="height:${n.emberek.size / max * 100}%;background:var(--acc)"></i><i style="height:${n.esemeny / max * 100}%;background:#e39b0f"></i></div>`).join('')}</div>
    <div class="sor mute" style="justify-content:space-between;font-size:13px;margin-top:4px"><span>${napok[0].d.toLocaleDateString('hu-HU', {month: 'short', day: 'numeric'})}</span><span>ma</span></div>
    <div class="sor" style="margin:22px 0 4px"><h3 style="margin:0;flex:1">Napló</h3>
      <select id="aTip" class="valaszt"><option value="">Minden esemény (${data.length})</option>${Object.entries(A_TIP).map(([k, [i, s]]) => `<option value="${k}" ${aSzur.tipus === k ? 'selected' : ''}>${i} ${s} (${db(k)})</option>`).join('')}</select></div>
    <div class="naplo">${lista.slice(0, 300).map(e => `<div class="e"><span class="ik">${A_TIP[e.tipus]?.[0] || '•'}</span>
      <div><b>${e.user_id ? `<a href="#" data-user="${e.user_id}" data-nev="${tEsc(e.nev || '')}">${tEsc(e.nev || 'Névtelen')}</a>` : 'Vendég'}</b> ${A_TIP[e.tipus]?.[1].toLowerCase() || e.tipus}
        ${e.szoveg ? `<div class="mute" style="font-size:14px">${e.jeloles ? `<a href="./#j=${e.jeloles}" target="_blank">${tEsc(e.szoveg)}</a>` : tEsc(e.szoveg)}</div>` : ''}</div>
      <span class="mute" style="font-size:13px;white-space:nowrap">${new Date(e.ido).toLocaleString('hu-HU', {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})}</span></div>`).join('')
      || '<p class="ures">Ebben az időszakban nem volt aktivitás.</p>'}
      ${lista.length > 300 ? `<p class="seged">Az első 300 esemény látszik (összesen ${lista.length}).</p>` : ''}</div>`;
  $('aTip').onchange = () => { aSzur.tipus = $('aTip').value; aktivitas(); };
  $t().onclick = e => {
    const u = e.target.closest('[data-user]');
    if (u) { e.preventDefault(); Object.assign(aSzur, {user: u.dataset.user, userNev: u.dataset.nev || 'Névtelen'}); return aktivitas(); }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.napok) { aSzur.napok = +b.dataset.napok; aktivitas(); }
    if (b.dataset.mindenki) { aSzur.user = null; aktivitas(); }
  };
}

/* ---------- admin jog adása / elvétele (public.admin_moderator), azonnal, visszavonható ---------- */
async function adminJog(id, nev, ertek, gomb) {
  gomb.disabled = true;
  const {error} = await tsb.rpc('admin_moderator', {p_id: id, p_ertek: ertek});
  if (error) { gomb.disabled = false; return uzen(/function/i.test(error.message) ? 'Futtasd le a 2026-12-05_felhasznalok.sql fájlt.' : error.message, true); }
  felhasznalok();
  const u = $('uzenet'); u.className = 'uzenet'; u.hidden = false;
  u.innerHTML = `${tEsc(nev)}: ${ertek ? 'admin jogot kapott' : 'admin joga elvéve'}. <button type="button" id="visszavon" style="margin-left:10px;border:0;border-radius:14px;padding:4px 12px;font-weight:800;cursor:pointer;background:var(--bg);color:var(--ink)">↩️ Visszavonás</button>`;
  clearTimeout(uzen.t); uzen.t = setTimeout(() => u.hidden = true, 7000);
  $('visszavon').onclick = async () => {
    const {error: e2} = await tsb.rpc('admin_moderator', {p_id: id, p_ertek: !ertek});
    e2 ? uzen(e2.message, true) : (uzen('Visszavonva.'), felhasznalok());
  };
}

/* ---------- kitiltás (public.admin_tiltas): a kitiltott felhasználó csak olvasni tud – nem jelölhet, nem szólhat hozzá, nem értékelhet ---------- */
async function tiltas(id, nev, ertek, gomb) {
  gomb.disabled = true;
  const {error} = await tsb.rpc('admin_tiltas', {p_id: id, p_ertek: ertek});
  if (error) { gomb.disabled = false; return uzen(/function/i.test(error.message) ? 'Futtasd le a 2026-12-05_fejlesztesek.sql fájlt.' : error.message, true); }
  felhasznalok();
  const u = $('uzenet'); u.className = 'uzenet'; u.hidden = false;
  u.innerHTML = `${tEsc(nev)}: ${ertek ? 'kitiltva – mostantól csak olvasni tud' : 'tiltás feloldva'}. <button type="button" id="visszavon" style="margin-left:10px;border:0;border-radius:14px;padding:4px 12px;font-weight:800;cursor:pointer;background:var(--bg);color:var(--ink)">↩️ Visszavonás</button>`;
  clearTimeout(uzen.t); uzen.t = setTimeout(() => u.hidden = true, 7000);
  $('visszavon').onclick = async () => {
    const {error: e2} = await tsb.rpc('admin_tiltas', {p_id: id, p_ertek: !ertek});
    e2 ? uzen(e2.message, true) : (uzen('Visszavonva.'), felhasznalok());
  };
}

/* Gördülünk admin – Programok (program-naptár jóváhagyása) és Partnerek (partner-igények, kezelők).
   Táblák: esemenyek, partner_igenyek, partner_kezelok (supabase/frissitesek/2026-12-08_lift_csalad_program_partner.sql). */

const PA_KAT = {ringato: '🎵 Ringató', babauszas: '🏊 Babaúszás', foglalkozas: '🧸 Baba-mama foglalkozás', kozosseg: '☕ Klub, találkozó', piac: '🛍️ Börze, piac', eloadas: '🎤 Előadás', szabadteri: '🌳 Szabadtéri', egyeb: '📅 Egyéb'};
const PA_ALL = {fuggo: '<span class="cimke">⏳ Jóváhagyásra vár</span>', jovahagyva: '<span class="cimke zold">Kint van</span>', elutasitva: '<span class="cimke piros">Elutasítva</span>'};
const paIdo = d => new Date(d).toLocaleString('hu-HU', {month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit'});
const paHiany = e => (e.code === 'PGRST205' || e.code === '42P01')
  ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-08_lift_csalad_program_partner.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(e.message)}</p>`;

let paSzuro = 'fuggo';
async function programokAdmin() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  let q = tsb.from('esemenyek').select('*, profiles!esemenyek_szerzo_fkey(nev)').order('kezd', {ascending: paSzuro !== 'mult'}).limit(200);
  if (paSzuro === 'fuggo') q = q.eq('allapot', 'fuggo');
  else if (paSzuro === 'kint') q = q.eq('allapot', 'jovahagyva').gte('kezd', new Date().toISOString());
  else q = q.lt('kezd', new Date().toISOString());
  const {data, error} = await q;
  if (error) return $t().innerHTML = paHiany(error);
  const gomb = (k, s) => `<button class="btn kicsi${paSzuro === k ? ' pri' : ''}" type="button" data-pasz="${k}">${s}</button>`;
  $t().innerHTML = `<h1 style="margin:0">Programok</h1>
    <p class="seged">A szülők és a partnerek által beküldött baba-mama programok. A partnerhely kezelőjének programja rögtön kint van, a többit itt hagyod jóvá. Új programot a térképen a ☰ › Programok › „Program beküldése” gombbal adhatsz hozzá (moderátorként rögtön kint van).</p>
    <div class="sor" style="margin-top:10px">${gomb('fuggo', '⏳ Jóváhagyásra vár')}${gomb('kint', '📅 Közelgő')}${gomb('mult', '🕓 Elmúlt')}</div>
    ${data.length ? `<table class="tabla"><thead><tr><th>Program</th><th>Mikor, hol</th><th>Állapot</th><th></th></tr></thead><tbody>
      ${data.map(e => `<tr data-sor="pa-${e.id}"><td><b>${tEsc(e.cim)}</b><div class="seged">${PA_KAT[e.kategoria] || e.kategoria} · beküldte: ${tEsc(e.profiles?.nev || '?')}${e.ar ? ' · ' + tEsc(e.ar) : ''}${e.korosztaly ? ' · ' + tEsc(e.korosztaly) : ''}</div>
        ${e.leiras ? `<div class="seged" style="max-width:520px">${tEsc(e.leiras.slice(0, 300))}${e.leiras.length > 300 ? '…' : ''}</div>` : ''}${/^https?:/.test(e.link || '') ? `<div class="seged"><a href="${tEsc(e.link)}" target="_blank" rel="noopener">${tEsc(e.link.slice(0, 60))}</a></div>` : ''}</td>
        <td style="white-space:nowrap">${paIdo(e.kezd)}${e.vege ? '–' + new Date(e.vege).toLocaleTimeString('hu-HU', {hour: '2-digit', minute: '2-digit'}) : ''}<div class="seged">${tEsc(e.hely_nev || '')}${e.lat == null ? ' <span class="cimke piros">nincs a térképen</span>' : ''}</div></td>
        <td>${PA_ALL[e.allapot]}</td>
        <td class="gombok">${e.allapot !== 'jovahagyva' ? `<button class="btn kicsi pri" type="button" data-pajo="${e.id}">✅ Jóváhagy</button> ` : ''}${e.allapot !== 'elutasitva' ? `<button class="btn kicsi" type="button" data-panem="${e.id}">Elutasít</button> ` : ''}<a class="btn kicsi" href="./?m=program&p=${e.id}" target="_blank">Megnyit</a> <button class="btn kicsi vesz" type="button" data-patorol="${e.id}">Törlés</button></td></tr>`).join('')}</tbody></table>`
      : `<p class="ures">${paSzuro === 'fuggo' ? 'Nincs jóváhagyásra váró program. 🎉' : 'Nincs ilyen program.'}</p>`}`;
  $t().onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.pasz) { paSzuro = b.dataset.pasz; return programokAdmin(); }
    if (b.dataset.patorol) return torolVisszavonhato('pa-' + b.dataset.patorol, 'Program törölve.', async () => (await tsb.from('esemenyek').delete().eq('id', b.dataset.patorol)).error);
    const id = b.dataset.pajo || b.dataset.panem; if (!id) return;
    b.disabled = true;
    const {error} = await tsb.from('esemenyek').update({allapot: b.dataset.pajo ? 'jovahagyva' : 'elutasitva'}).eq('id', id);
    if (error) { b.disabled = false; return uzen(error.message, true); }
    uzen(b.dataset.pajo ? 'Jóváhagyva, kint van a térképen.' : 'Elutasítva.'); programokAdmin();
  };
}

async function partnerekAdmin() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  const [ig, kez, hely] = await Promise.all([
    tsb.from('partner_igenyek').select('*, profiles!partner_igenyek_user_id_fkey(nev), jelolesek!partner_igenyek_jeloles_fkey(nev, tipus)').order('letrehozva', {ascending: false}).limit(100),
    tsb.from('partner_kezelok').select('*, profiles!partner_kezelok_user_id_fkey(nev)'),
    tsb.from('jelolesek').select('id, nev, tipus, partner_info').eq('partner', true).order('nev')]);
  if (ig.error) return $t().innerHTML = paHiany(ig.error);
  const fuggo = ig.data.filter(x => x.allapot === 'fuggo'), tobbi = ig.data.filter(x => x.allapot !== 'fuggo');
  const kezelok = id => (kez.data || []).filter(k => k.jeloles === id);
  $t().innerHTML = `<h1 style="margin:0">Partnerek</h1>
    <p class="seged">Üzletek, intézmények igénylik a helyüket a térképen. Elfogadás után a hely „⭐ Bababarát partner” lesz, az igénylő pedig maga szerkeszti az adatlapját (leírás, nyitvatartás, kedvezmény, logó) és programokat tehet közzé. Előtte ellenőrizd az elérhetőséget (pl. hívd fel / írj neki).</p>
    <h3 style="margin:18px 0 6px">⏳ Új igények (${fuggo.length})</h3>
    ${fuggo.length ? `<table class="tabla"><thead><tr><th>Hely</th><th>Igénylő</th><th>Üzenet</th><th></th></tr></thead><tbody>
      ${fuggo.map(x => `<tr data-sor="pi-${x.id}"><td><b>${tEsc(x.jelolesek?.nev || x.osm_nev || '?')}</b><div class="seged"><a href="./${x.jeloles ? '#j=' + x.jeloles : '#o=' + tEsc(x.osm || '')}" target="_blank">Megnyit a térképen</a>${x.jeloles ? '' : ' · <span class="cimke">OSM-hely, elfogadáskor felkerül a jelölések közé</span>'}</div></td>
        <td><b>${tEsc(x.cegnev)}</b><div class="seged">${tEsc(x.profiles?.nev || '')} · ${tEsc(x.kapcsolat)} · ${datum(x.letrehozva)}</div></td><td class="seged" style="max-width:320px">${tEsc(x.uzenet || '')}</td>
        <td class="gombok"><button class="btn kicsi pri" type="button" data-pielf="${x.id}">✅ Elfogad</button> <button class="btn kicsi" type="button" data-pielut="${x.id}">Elutasít</button></td></tr>`).join('')}</tbody></table>` : '<p class="mute">Nincs új igény.</p>'}
    <h3 style="margin:22px 0 6px">⭐ Partnerhelyek (${(hely.data || []).length})</h3>
    ${(hely.data || []).length ? `<table class="tabla"><thead><tr><th>Hely</th><th>Kezelők</th><th></th></tr></thead><tbody>
      ${hely.data.map(h => `<tr><td><b>${tEsc(h.nev)}</b><div class="seged">${tEsc((h.partner_info?.leiras || '').slice(0, 120))}</div></td>
        <td>${kezelok(h.id).map(k => `<span class="cimke" data-sor="pk-${h.id}-${k.user_id}">${tEsc(k.profiles?.nev || '?')} <button type="button" data-pkki="${h.id}|${k.user_id}" title="Kezelő eltávolítása" style="border:0;background:none;cursor:pointer;color:var(--r)">✕</button></span>`).join(' ') || '<span class="mute">nincs (csak admin szerkeszti)</span>'}</td>
        <td class="gombok"><a class="btn kicsi" href="./#j=${h.id}" target="_blank">Megnyit</a></td></tr>`).join('')}</tbody></table>` : '<p class="mute">Még nincs partnerhely.</p>'}
    ${tobbi.length ? `<details style="margin-top:16px"><summary class="mute">Korábbi igények (${tobbi.length})</summary><ul>${tobbi.map(x => `<li>${tEsc(x.jelolesek?.nev || x.osm_nev || '?')} – ${tEsc(x.cegnev)} (${x.allapot === 'elfogadva' ? 'elfogadva' : 'elutasítva'}, ${datum(x.letrehozva)})</li>`).join('')}</ul></details>` : ''}`;
  $t().onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.pielf) {
      b.disabled = true;
      const {error} = await tsb.rpc('partner_elfogad', {p_igeny: +b.dataset.pielf});
      if (error) { b.disabled = false; return uzen(error.message, true); }
      uzen('Elfogadva: a hely partner lett, az igénylő szerkesztheti.'); return partnerekAdmin();
    }
    if (b.dataset.pielut) {
      const {error} = await tsb.from('partner_igenyek').update({allapot: 'elutasitva'}).eq('id', +b.dataset.pielut);
      if (error) return uzen(error.message, true);
      uzen('Elutasítva.'); return partnerekAdmin();
    }
    if (b.dataset.pkki) {
      const [j, u] = b.dataset.pkki.split('|');
      torolVisszavonhato('pk-' + j + '-' + u, 'Kezelő eltávolítva.', async () => (await tsb.from('partner_kezelok').delete().eq('jeloles', j).eq('user_id', u)).error);
    }
  };
}

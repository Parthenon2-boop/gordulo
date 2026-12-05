/* Gördülünk admin – visszajelzések: olvasás, válasz, lezárás.
   A válasz az adatbázisba kerül: a belépett beküldő a térkép Visszajelzés oldalán látja, és push-értesítést kap (korlevel, mod 'valasz').
   Akinek csak e-mail-címe van, annak a saját levelezőből megy a válasz (mailto, előre kitöltve). Az admin.html tölti be. */
const VJ_T = {javaslat: '💡 Javaslat', hiba: '🐞 Hiba', egyeb: '💬 Egyéb'};
const vjSzur = {mod: 'nyitott'};

async function visszajelzesek() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  let q = tsb.from('visszajelzesek').select('*').order('letrehozva', {ascending: false}).limit(200);
  if (vjSzur.mod === 'nyitott') q = q.eq('kesz', false);
  if (vjSzur.mod === 'valaszra') q = q.eq('kesz', false).is('valasz', null);
  if (vjSzur.mod === 'kesz') q = q.eq('kesz', true);
  const {data, error} = await q;
  if (error) return $t().innerHTML = `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const vanValasz = data.length ? 'valasz' in data[0] : true;
  const g = (k, s) => `<button class="btn kicsi" type="button" data-szur="${k}" ${vjSzur.mod === k ? 'style="background:var(--acc);color:var(--accink);border-color:var(--acc)"' : ''}>${s}</button>`;
  $t().innerHTML = `<div class="sor"><h1 style="margin:0;flex:1">Visszajelzések</h1>
      ${g('nyitott', 'Nyitottak')}${g('valaszra', 'Válaszra várnak')}${g('kesz', 'Lezártak')}${g('mind', 'Mind')}</div>
    ${vanValasz ? '' : '<p class="ures" style="padding:12px 0">A válaszadáshoz futtasd le a <code>supabase/frissitesek/2026-12-05_visszajelzes_valasz.sql</code> fájlt.</p>'}
    ${data.length ? data.map(v => `<div class="vj" data-id="${v.id}" style="border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:14px;${v.kesz ? 'opacity:.7' : ''}">
      <div class="sor" style="justify-content:space-between"><span><b>${VJ_T[v.tipus] || v.tipus}</b> <span class="mute">· ${new Date(v.letrehozva).toLocaleString('hu-HU', {dateStyle: 'medium', timeStyle: 'short'})} · ${(v.nyelv || 'hu').toUpperCase()}</span>
        ${v.kesz ? '<span class="cimke zold">Lezárva</span>' : ''} ${v.valasz ? `<span class="cimke">Megválaszolva ${datum(v.valasz_ido)}${v.valasz_olvasva ? ' · elolvasta' : ''}</span>` : ''}</span>
        <span class="mute" style="font-size:14px">${v.user_id ? '👤 Belépett felhasználó' : '🕶️ Vendég'}${v.email ? ` · <a href="mailto:${tEsc(v.email)}">${tEsc(v.email)}</a>` : ''}</span></div>
      <p style="white-space:pre-wrap;margin:8px 0">${tEsc(v.uzenet)}</p>
      ${v.oldal ? `<details class="seged"><summary>Eszköz</summary>${tEsc(v.oldal)}</details>` : ''}
      ${vanValasz ? `<label class="f" for="vjV${v.id}" style="margin-top:10px">Válasz</label>
      <textarea id="vjV${v.id}" rows="3" maxlength="3000" placeholder="${v.user_id || v.email ? 'Írd ide a választ…' : 'Vendég, e-mail-cím nélkül – nem kapja meg a választ, csak feljegyzésként marad meg.'}">${tEsc(v.valasz || '')}</textarea>` : ''}
      <div class="sor" style="gap:6px;margin-top:8px;justify-content:flex-end">
        ${vanValasz ? `<button class="btn kicsi pri" type="button" data-valasz="${v.id}">${v.user_id ? '✉️ Válasz küldése' : v.email ? '✉️ Válasz e-mailben' : '💾 Feljegyzés mentése'}</button>` : ''}
        <button class="btn kicsi" type="button" data-kesz="${v.id}" data-ertek="${!v.kesz}">${v.kesz ? '↩️ Újranyitás' : '✓ Lezárás'}</button></div></div>`).join('')
    : '<p class="ures">Nincs ilyen visszajelzés. 🎉</p>'}`;

  $t().onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.szur) { vjSzur.mod = d.szur; return visszajelzesek(); }
    if (d.kesz) {
      const {error} = await tsb.from('visszajelzesek').update({kesz: d.ertek === 'true'}).eq('id', d.kesz);
      return error ? uzen(error.message, true) : (uzen(d.ertek === 'true' ? 'Lezárva.' : 'Újranyitva.'), visszajelzesek(), fulJelvenyek());
    }
    if (d.valasz) {
      const v = data.find(x => String(x.id) === d.valasz), szoveg = $('vjV' + v.id).value.trim();
      if (!szoveg) return uzen('Írj választ.', true);
      b.disabled = true;
      const {error} = await tsb.from('visszajelzesek').update({valasz: szoveg, valasz_ido: new Date().toISOString(), valasz_olvasva: false, kesz: true}).eq('id', v.id);
      if (error) { b.disabled = false; return uzen(error.message, true); }
      let u = 'Válasz mentve, a visszajelzés lezárva.';
      if (v.user_id) {
        try { const r = await korlevelHiv({mod: 'valasz', vj: v.id}); u = r.kuldve ? `Válasz elküldve: az appban látja, és ${r.kuldve} eszközére értesítés ment.` : 'Válasz elküldve: a térkép Visszajelzés oldalán látja (push-értesítést nem kért).'; }
        catch (er) { u = 'Válasz mentve, az appban látja. (Push-értesítés nem ment: ' + er.message + ')'; }
      }
      if (v.email) {
        const targy = encodeURIComponent('Válasz a Gördülünk-visszajelzésedre');
        const torzs = encodeURIComponent(`${szoveg}\n\n— Gördülünk\nhttps://gordulunk.hu\n\n> ${v.uzenet.split('\n').join('\n> ')}`);
        location.href = `mailto:${v.email}?subject=${targy}&body=${torzs}`;
        u += ' A levelet a megnyíló levelezőben küldd el.';
      }
      uzen(u); visszajelzesek(); fulJelvenyek();
    }
  };
}

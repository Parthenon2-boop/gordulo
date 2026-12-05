/* Gördülünk admin – rendelések. A fizetés forintban a Stripe fizetési linkjén történik (régebbi termékeknél Gumroadon);
   a rendeléseket a korlevel szerverfüggvény húzza be (óránként magától, vagy a „Frissítés most” gombra).
   Egy termék akkor online fizetős, ha a „Vásárlás linkje” https://buy.stripe.com/… (vagy gumroad.com/l/…). Az admin.html tölti be. */
const R_ALLAPOT = {uj: ['🆕', 'Új – feladásra vár'], feladva: ['📦', 'Feladva'], kesz: ['✅', 'Kész'], visszaterites: ['↩️', 'Visszatérítve']};
const rSzur = {allapot: 'uj'};
const penz = (o, p) => o == null ? '' : (p === 'huf' || p === 'Ft' ? forint(Math.round(o / 100)) : new Intl.NumberFormat('hu-HU', {style: 'currency', currency: /^[a-z]{3}$/i.test(p || '') ? p.toUpperCase() : 'USD'}).format(o / 100));

async function rendelesek() {
  $t().onclick = null;
  $t().innerHTML = '<p class="mute">Betöltés…</p>';
  let q = tsb.from('rendelesek').select('*').order('letrehozva', {ascending: false}).limit(300);
  if (rSzur.allapot) q = q.eq('allapot', rSzur.allapot);
  const [{data, error}, {data: termekek}] = await Promise.all([q, tsb.from('termekek').select('id,nev,link,gumroad')]);
  if (error) return $t().innerHTML = /rendelesek/i.test(error.message) ? '<p class="ures">Futtasd le a <code>supabase/frissitesek/2026-12-05_fejlesztesek.sql</code> fájlt.</p>' : `<p class="ures">Hiba: ${tEsc(error.message)}</p>`;
  const fizetos = (termekek || []).filter(t => t.gumroad || /gumroad\.com\/l\/|buy\.stripe\.com\//.test(t.link || ''));
  const g = (k, s) => `<button class="btn kicsi" type="button" data-szur="${k}" ${rSzur.allapot === k ? 'style="background:var(--acc);color:var(--accink);border-color:var(--acc)"' : ''}>${s}</button>`;
  $t().innerHTML = `<div class="sor"><h1 style="margin:0;flex:1">Rendelések</h1>
      ${g('uj', '🆕 Feladásra vár')}${g('feladva', '📦 Feladva')}${g('kesz', '✅ Kész')}${g('visszaterites', '↩️ Visszatérítve')}${g('', 'Mind')}
      <button class="btn kicsi pri" type="button" id="szinkron">🔄 Frissítés most</button></div>
    ${fizetos.length ? '' : `<div style="border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:14px;background:var(--soft)">
      <b>Így indul a bolt forintos online fizetéssel (Stripe):</b><ol style="margin:8px 0 0;padding-left:20px">
      <li>A Stripe-ban hozz létre egy fizetési linket (Payment Link) forintban, a szállítási cím bekérésével és a szállítási díjakkal.</li>
      <li>A Termékek fülön a termék „Vásárlás linkje” legyen ez a link (<code>https://buy.stripe.com/…</code>).</li>
      <li>Stripe › Fejlesztők › API-kulcsok: hozz létre egy <b>korlátozott</b> kulcsot csak olvasási joggal (Checkout Sessions, Payment Links, PaymentIntents, Charges).</li>
      <li>A kulcsot add meg a Supabase-ben titokként: <code>npx supabase secrets set STRIPE_KULCS=rk_live_… --project-ref snjrccztjdadjmpodhpc</code></li></ol>
      <p class="seged" style="margin:8px 0 0">Ezután a rendelések óránként maguktól megjelennek itt, és a reggeli összefoglaló is szól róluk.</p></div>`}
    ${data.length ? data.map(r => `<div data-sor="r-${tEsc(r.id)}" style="border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:14px">
      <div class="sor" style="justify-content:space-between"><span><b>${tEsc(r.termek_nev || '?')}</b>${r.mennyiseg > 1 ? ` × ${r.mennyiseg}` : ''} ${r.valtozat ? `<span class="mute">(${tEsc(r.valtozat)})</span>` : ''}
        <span class="mute">· ${new Date(r.letrehozva).toLocaleString('hu-HU', {dateStyle: 'medium', timeStyle: 'short'})}</span></span>
        <b>${penz(r.osszeg, r.penznem)}</b></div>
      <div class="ket" style="margin-top:8px"><div><div class="seged">Vevő</div>${tEsc(r.nev || '')} <a href="mailto:${tEsc(r.email || '')}">${tEsc(r.email || '')}</a></div>
        <div><div class="seged">Szállítási cím</div>${r.cim ? `<span style="white-space:pre-line">${tEsc([r.cim.nev, r.cim.utca, [r.cim.irsz, r.cim.varos].filter(Boolean).join(' '), r.cim.megye, r.cim.orszag].filter(Boolean).join('\n'))}</span>
${r.cim.telefon ? `<br><a href="tel:${tEsc(r.cim.telefon)}">${tEsc(r.cim.telefon)}</a>` : ''}
          <button class="btn kicsi" type="button" data-cimmasol="${tEsc([r.cim.nev, r.cim.utca, [r.cim.irsz, r.cim.varos].filter(Boolean).join(' '), r.cim.orszag, r.cim.telefon].filter(Boolean).join('\n'))}">Másolás</button>` : '<span class="mute">– (digitális termék)</span>'}</div></div>
      <div class="sor" style="margin-top:10px;gap:6px"><select class="valaszt" data-allapot="${tEsc(r.id)}">${Object.entries(R_ALLAPOT).map(([k, [i, s]]) => `<option value="${k}" ${r.allapot === k ? 'selected' : ''}>${i} ${s}</option>`).join('')}</select>
        <input type="text" data-megj="${tEsc(r.id)}" value="${tEsc(r.megjegyzes || '')}" placeholder="Megjegyzés (pl. csomagszám)" style="flex:1;min-width:200px">
        ${r.email && r.allapot === 'feladva' ? `<button class="btn kicsi" type="button" data-level="${tEsc(r.id)}">✉️ Értesítés a vevőnek</button>` : ''}
        <span class="seged">${String(r.id).startsWith('cs_') ? 'Stripe' : 'Gumroad'}-azonosító: ${tEsc(r.id)}</span></div></div>`).join('')
    : `<p class="ures">${rSzur.allapot === 'uj' ? 'Nincs feladásra váró rendelés. 🎉' : 'Nincs ilyen rendelés.'}</p>`}`;

  $('szinkron').onclick = async () => {
    $('szinkron').disabled = true; uzen('Rendelések lekérése…');
    try { const r = await korlevelHiv({mod: 'bolt'}); if (r.hiba) throw new Error(r.hiba); uzen(r.megjegyzes || `Kész: ${r.uj} új rendelés${r.frissitve ? `, ${r.frissitve} visszatérítés` : ''}.`, !!r.megjegyzes); rendelesek(); fulJelvenyek(); }
    catch (e) { uzen(e.message, true); $('szinkron').disabled = false; }
  };
  $t().onchange = async e => {
    const a = e.target.closest('[data-allapot]'), m = e.target.closest('[data-megj]');
    if (a) {
      const {error} = await tsb.from('rendelesek').update({allapot: a.value}).eq('id', a.dataset.allapot);
      if (error) return uzen(error.message, true);
      uzen(`Állapot: ${R_ALLAPOT[a.value][1]}.`); fulJelvenyek();
      const r = data.find(x => String(x.id) === a.dataset.allapot); if (r) r.allapot = a.value;
      if (a.value === 'feladva' && !rSzur.allapot) return rendelesek();
      if (rSzur.allapot && rSzur.allapot !== a.value) a.closest('[data-sor]').hidden = true;
    }
    if (m) { const {error} = await tsb.from('rendelesek').update({megjegyzes: m.value.trim() || null}).eq('id', m.dataset.megj); error ? uzen(error.message, true) : uzen('Megjegyzés mentve.'); }
  };
  $t().onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.szur !== undefined) { rSzur.allapot = b.dataset.szur; return rendelesek(); }
    if (b.dataset.cimmasol) { await navigator.clipboard.writeText(b.dataset.cimmasol); uzen('Cím kimásolva.'); }
    if (b.dataset.level) rendelesLevel(data.find(x => String(x.id) === b.dataset.level), $t().querySelector(`[data-megj="${CSS.escape(b.dataset.level)}"]`)?.value);
  };
}

// feladáskor levél a vevőnek a saját levelezőből (előre kitöltve, a megjegyzésben megadott csomagszámmal)
function rendelesLevel(r, megj) {
  if (!r?.email) return;
  const csomag = (megj ?? r.megjegyzes ?? '').trim();
  const targy = encodeURIComponent('Feladtuk a rendelésed – Gördülünk');
  const torzs = encodeURIComponent(`Kedves ${r.nev || 'Vásárló'}!

Köszönjük a rendelésed (${r.termek_nev || 'termék'}${r.mennyiseg > 1 ? ' × ' + r.mennyiseg : ''}), ma feladtuk.` +
    (csomag ? `
Csomagkövetés / csomagszám: ${csomag}` : '') +
    `

A vásárlással a Gördülünk babakocsis térkép fejlesztését is támogatod – köszönjük!

Üdvözlettel:
Gördülünk
https://gordulunk.hu`);
  location.href = `mailto:${r.email}?subject=${targy}&body=${torzs}`;
  uzen('A levél megnyílt a leveleződben – ott küldd el.');
}

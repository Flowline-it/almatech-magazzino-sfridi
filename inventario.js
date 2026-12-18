/* =====================================================================
 * Inventario — schermate (import, conteggio da telefono, chiusura/export).
 * Lavora con inventario-xlsx.js (file G7) e inventario-store.js (dati).
 * Usa da app.js: S, esc, toast, openModal, closeModal, errMsg, $.
 * ===================================================================== */
(function () {
  'use strict';
  // altezza fissa di una riga in lista (px): serve alla lista "a finestra".
  // Su schermi larghi (iPad orizzontale, PC) la riga è compatta, su telefono è una scheda alta.
  const LARGO = 900, H_LARGO = 108, H_STRETTO = 210;
  let H = innerWidth >= LARGO ? H_LARGO : H_STRETTO;
  const BUFFER = 6;              // righe disegnate in più sopra e sotto lo schermo
  const STATI = {da: 'Da verificare', ok: 'OK', diff: 'Diverso', nt: 'Non trovato'};
  const VUOTO = '__vuoto__';     // valore del filtro per "deposito/tipo vuoto"
  const INTERI = new Set(['PZ', 'NR', 'N']);   // per queste unità di misura niente decimali
  const fq = n => new Intl.NumberFormat('it-IT', {maximumFractionDigits: 3, useGrouping: 'always'}).format(n);
  const fi = n => new Intl.NumberFormat('it-IT', {useGrouping: 'always'}).format(n);
  const fe = n => new Intl.NumberFormat('it-IT', {style: 'currency', currency: 'EUR', useGrouping: 'always'}).format(Math.round(n * 100) / 100 + 0);
  const fd = n => (n > 0.004 ? '+' : '') + fe(n);
  const dataIt = iso => iso ? iso.split('-').reverse().join('/') : '';
  /* costo e valori di una riga. Senza costo il valore è 0. Il valore G7 è quello scritto da G7 nel file,
     finché il costo non viene corretto dal responsabile: così il totale torna al centesimo con G7. */
  const costo = r => r.cc != null ? r.cc : r.cg;
  const valG7 = r => r.cc != null ? r.g7 * r.cc : (r.v || 0);
  const valCont = r => r.st === 'da' ? valG7(r) : (r.cc == null && r.q === r.g7 ? (r.v || 0) : (costo(r) == null ? 0 : r.q * costo(r)));
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
  const quando = iso => iso ? new Date(iso).toLocaleString('it-IT', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '';
  const quandoLungo = iso => iso ? new Date(iso).toLocaleString('it-IT', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '';
  const chi = () => (S.prof && (S.prof.nome || S.prof.email)) || (S.user && S.user.email) || 'Utente';

  // all'apertura si vedono solo gli articoli ancora da verificare: la lista si accorcia man mano che si conta
  const FILTRI_BASE = {dep: '', tp: '', nz: false, st: 'da', neg: false, nc: false, q: ''};
  const I = {
    sync: null, unsub: null, ultimoErr: '',
    store: null, userId: null, sess: [], cur: null, rows: [], byN: new Map(), segn: [], view: [], live: null, liveOk: false, sync: null, unsub: null, ultimoErr: '',
    f: {...FILTRI_BASE}, tot: 0, fatti: 0, raf: 0, ready: false, busy: false, edit: new Set(),
  };
  const root = () => $('p-inv');
  /* posizione e filtri si ricordano per ogni inventario, su questo telefono */
  const chiavePos = () => 'alm-inv-pos-' + (I.cur && I.cur.id);
  function leggiPos() { try { return JSON.parse(localStorage.getItem(chiavePos()) || 'null'); } catch (e) { return null; } }
  let tpos = 0;
  function salvaPos() {
    clearTimeout(tpos);
    tpos = setTimeout(() => {
      if (!I.cur || root().hidden || !I.view.length) return;
      try { localStorage.setItem(chiavePos(), JSON.stringify({f: I.f, i: indicePrimo(), n: I.view[indicePrimo()] && I.view[indicePrimo()].n})); } catch (e) { /* memoria piena o bloccata: non è grave */ }
    }, 400);
  }
  function indicePrimo() {
    const l = $('invList'); if (!l || !I.view.length) return 0;
    return Math.max(0, Math.min(I.view.length - 1, Math.floor((innerHeight * 0.3 - l.getBoundingClientRect().top) / H)));
  }
  function ripristinaPos(pos) {
    if (!pos || !pos.i) return;
    setTimeout(() => {
      const l = $('invList'); if (!l || !I.view.length) return;
      let i = pos.n != null ? I.view.findIndex(r => r.n === pos.n) : -1; if (i < 0) i = Math.min(pos.i, I.view.length - 1);
      scrollTo(0, Math.max(0, l.getBoundingClientRect().top + scrollY + i * H - innerHeight * 0.3)); programma();
    }, 30);
  }
  function aggiornaNav() {
    const pos = $('invPos'), su = $('invUp'); if (!pos) return;
    pos.textContent = I.view.length ? `Articolo ${fi(indicePrimo() + 1)} di ${fi(I.view.length)}` : '';
    su.classList.toggle('vis', scrollY > 400);
  }
  /* indicatore in alto: i conteggi non sono mai persi, ma qui si vede se sono già arrivati al database */
  function mostraSync() {
    const el = $('invSync'); if (!el) return;
    const st = I.sync || {inAttesa: 0, offline: false};
    if (!I.store) { el.hidden = true; return; }
    el.hidden = false;
    const n = st.inAttesa;
    el.className = 'invsync ' + (n ? (st.offline ? 'off' : 'wait') : 'ok');
    el.textContent = n ? `${fi(n)} ${n === 1 ? 'conteggio in attesa' : 'conteggi in attesa'} di invio${st.offline ? ' · senza rete' : ''}` : (st.offline ? 'Tutto salvato · senza rete' : 'Tutto salvato');
    el.title = I.liveOk ? 'Aggiornamento in tempo reale attivo: vedi subito i conteggi degli altri dispositivi.' : 'Aggiornamento in tempo reale non attivo: ricarica la pagina per vedere i conteggi degli altri dispositivi.';
  }
  addEventListener('beforeunload', e => { if (I.store && I.store.inAttesa && I.store.inAttesa() > 0) { e.preventDefault(); e.returnValue = ''; } });

  /* ------------------------------ avvio ------------------------------ */
  function preparaStore() {
    if (!I.store || I.userId !== (S.user && S.user.id)) {
      fermaLive(); Object.assign(I, {cur: null, rows: [], byN: new Map(), view: []});
      I.userId = S.user && S.user.id;
      if (I.unsub) { I.unsub(); I.unsub = null; }
      I.store = window.InvStore.supabase(S.sb);
      I.store.usaCoda(S.user.id);
      I.unsub = I.store.ascolta(st => { I.sync = st; mostraSync(); if (st.errore && st.errore !== I.ultimoErr) { I.ultimoErr = st.errore; toast(st.errore); } });
    }
  }
  async function apri() {
    preparaStore();
    if (I.cur) { disegnaDettaglio(); ripristinaPos(leggiPos()); return; }
    await caricaElenco();
  }
  /* per la home: elenco degli inventari, il più recente per primo */
  async function riassunto() {
    preparaStore();
    const l = await I.store.elenco();
    return [...l].sort((a, b) => String(b.creato_il || '').localeCompare(String(a.creato_il || '')));
  }
  async function caricaElenco() {
    root().innerHTML = '<p class="calc">Carico gli inventari…</p>';
    try { I.sess = await I.store.elenco(); } catch (e) { root().innerHTML = `<div class="notice"><b>Non riesco a leggere gli inventari.</b> ${esc(errMsg(e))}</div>`; return; }
    disegnaElenco();
  }

  /* ------------------------------ elenco ------------------------------ */
  function disegnaElenco() {
    const resp = S.resp;
    const card = s => {
      const c = s.contate || 0, n = s.n_righe || 0, p = n ? Math.round(c / n * 100) : 0, chiuso = s.stato === 'chiuso';
      return `<article class="inv-sess" data-id="${esc(s.id)}">
      <div class="inv-sess-h"><b>${esc(s.nome_file)}</b><span class="tag ${chiuso ? 'ok' : 'warn'}">${chiuso ? 'chiuso' : 'aperto'}</span></div>
      <div class="inv-sess-n"><b>${fi(c)}</b><span>/ ${fi(n)} articoli contati</span></div>
      <div class="inv-bar"><i style="width:${p}%;min-width:${p ? 44 : 0}px">${p}%</i></div>
      <div class="calc">Creato il ${esc(quandoLungo(s.creato_il))} da ${esc(s.creato_da || '—')}${chiuso ? ` · chiuso il ${esc(quandoLungo(s.chiuso_il))}` : ''}</div>
      <div class="inv-sess-act"><button class="btn primary" data-apri="${esc(s.id)}" type="button">${chiuso ? 'Consulta' : 'Continua a contare'}</button>
        ${resp ? `<button class="btn ghost danger" data-del="${esc(s.id)}" type="button">Elimina</button>` : ''}</div></article>`;
    };
    root().innerHTML = `
      <div class="card importbox${resp ? '' : ' respOnly'}">
        <div style="display:grid;gap:4px;min-width:0"><b>Nuovo inventario da un export di G7</b>
          <span class="calc">1. In G7 esporta l'elenco articoli in Excel. 2. Caricalo qui: leggo depositi, costi e articoli e creo l'inventario. 3. Chi conta lo fa da telefono. 4. Alla fine scarichi un Excel con la stessa struttura di quello di G7, con la sola colonna Esistenza corretta.</span></div>
        <div class="topactions"><label class="btn primary" for="invFile">Importa export G7…</label>
          <input id="invFile" type="file" accept=".xlsx" class="visually-hidden"></div>
      </div>
      ${I.sess.length ? `<div class="inv-sesslist">${I.sess.map(card).join('')}</div>`
        : `<div class="notice">Non c'è ancora nessun inventario. ${resp ? 'Importa un export di G7 per iniziare.' : 'Il responsabile deve prima importare l\'export di G7.'}</div>`}`;
  }

  /* ------------------------------ import ------------------------------ */
  async function importa(file) {
    if (!file) return;
    if (typeof JSZip === 'undefined') { toast('Libreria Excel non caricata: ricarica la pagina.'); return; }
    let buf, esito;
    try { buf = await file.arrayBuffer(); esito = await InvXlsx.leggiG7(buf); }
    catch (e) {
      openModal(`<h3>File non valido</h3><p style="margin:0;white-space:pre-line">${esc(e instanceof InvXlsx.ErroreFile ? e.message : 'Non riesco a leggere il file. È un Excel (.xlsx) esportato da G7?')}</p><div class="actions"><button class="btn primary" data-close type="button">Chiudi</button></div>`);
      return;
    }
    const r = esito.riepilogo;
    openModal(`<h3>Controlla i numeri</h3>
      <p class="calc" style="margin:0">File: <b>${esc(file.name)}</b>. Se i numeri tornano con G7, crea l'inventario.</p>
      <div class="inv-sum">
        <div><b>${fi(r.articoli)}</b><small>articoli</small></div><div><b>${fi(r.codiciDistinti)}</b><small>codici diversi</small></div>
        <div><b>${fi(r.depositi)}</b><small>depositi${r.senzaDeposito ? ` (${fi(r.senzaDeposito)} articoli senza deposito)` : ''}</small></div>
        <div><b>${fe(r.valoreG7)}</b><small>valore totale G7</small></div>
        <div><b>${fi(r.conGiacenza)}</b><small>con giacenza diversa da 0</small></div><div><b>${fi(r.negativi)}</b><small>con giacenza negativa</small></div>
        <div><b>${fi(r.senzaCosto)}</b><small>senza costo (valore 0)</small></div></div>
      <details class="calc"><summary>Articoli per deposito</summary>${Object.entries(r.perDeposito).sort((a, b) => a[0].localeCompare(b[0], 'it', {numeric: true})).map(([d, n]) => `<div>Deposito ${esc(d || '(vuoto)')}: <b>${fi(n)}</b></div>`).join('')}</details>
      ${esito.avvisi.length ? `<div class="notice"><b>Attenzione:</b> ${esito.avvisi.length} codici compaiono due volte nello stesso deposito (es. ${esc(esito.avvisi[0])}). Si possono importare lo stesso, ma vengono contati come righe separate.</div>` : ''}
      <div class="actions"><button class="btn ghost" data-close type="button">Annulla</button><button class="btn primary" id="invCrea" type="button">Crea inventario</button></div>`);
    $('invCrea').onclick = async () => {
      const b = $('invCrea'); b.disabled = true; b.textContent = 'Creo l\'inventario…';
      try {
        const id = await I.store.crea({nome_file: file.name, creato_da: chi(), riepilogo: r}, esito.righe, buf, chi(), (fatte, tot) => {
          b.textContent = `Carico le righe… ${fi(fatte)} / ${fi(tot)}`; b.style.setProperty('--p', Math.round(fatte / tot * 100) + '%'); b.classList.add('prog');
        });
        closeModal(); toast('Inventario creato'); await apriSessione(id);
      } catch (e) { b.disabled = false; b.classList.remove('prog'); b.textContent = 'Crea inventario'; toast(errMsg(e)); }
    };
  }

  /* ------------------------------ dettaglio ------------------------------ */
  async function apriSessione(id) {
    root().innerHTML = '<p class="calc">Carico l\'inventario…</p>';
    try {
      const [rows, segn] = await Promise.all([I.store.righe(id), I.store.segnalazioni(id)]);
      I.sess = await I.store.elenco();
      I.cur = I.sess.find(s => s.id === id); if (!I.cur) throw new Error('Inventario non trovato.');
      I.rows = rows.sort((a, b) => a.n - b.n); I.segn = segn;
    } catch (e) { toast(errMsg(e)); await caricaElenco(); return; }
    I.edit.clear(); I.byN = new Map(I.rows.map(r => [r.n, r]));
    // conteggi fatti ma non ancora arrivati al database (telefono senza rete, pagina chiusa): si rimettono sopra
    for (const x of I.store.codaDi(id)) { const r = I.byN.get(x.n); if (r) Object.assign(r, x.patch); } I.rows.forEach(r => { r.k = norm(r.c + r.d + (r.fo || '')); });
    const salvata = leggiPos();
    I.f = {...FILTRI_BASE, ...(salvata && salvata.f)};
    disegnaDettaglio(); avviaLive(); ripristinaPos(salvata);
  }
  function opzioni(valori, vuotoTesto, sel) {
    const v = [...valori].sort((a, b) => a.localeCompare(b, 'it', {numeric: true}));
    return `<option value="">${vuotoTesto}</option>` + v.map(x => `<option value="${x === '' ? VUOTO : esc(x)}"${(x === '' ? VUOTO : x) === sel ? ' selected' : ''}>${x === '' ? '(vuoto)' : esc(x)}</option>`).join('');
  }
  function disegnaDettaglio() {
    const c = I.cur, chiuso = c.stato === 'chiuso';
    const deps = new Set(I.rows.map(r => r.dep)), tipi = new Set(I.rows.map(r => r.tp));
    root().innerHTML = `
      <div class="inv-head">
        <button class="btn small" id="invBack" type="button">← Inventari</button>
        <div class="inv-title"><b>${esc(c.nome_file)}</b><small>${chiuso ? 'Chiuso il ' + esc(quandoLungo(c.chiuso_il)) + ' da ' + esc(c.chiuso_da || '') : 'Creato il ' + esc(quandoLungo(c.creato_il)) + ' da ' + esc(c.creato_da || '')}</small></div>
        <div class="topactions"><button class="btn small" id="invSegn" type="button"${chiuso ? ' disabled' : ''}>+ Articolo non in G7</button>
          <button class="btn primary small" id="invRiep" type="button">${chiuso ? 'Riepilogo ed export' : 'Riepilogo e chiusura'}</button></div>
      </div>
      <div class="invsync ok" id="invSync" role="status" aria-live="polite" hidden></div>
      ${chiuso ? '<div class="notice"><b>Inventario chiuso.</b> Si può consultare e scaricare, ma non modificare.</div>' : ''}
      <div class="inv-prog"><div class="inv-prog-h"><span id="invProgTxt"></span><span class="inv-stats" id="invStats"></span></div><div class="inv-bar"><i id="invBar"></i></div>
        <div class="inv-deps" id="invDeps"></div>
        <div class="inv-vals" id="invVals"></div></div>
      <div class="inv-filters">
        <input class="search" id="invQ" type="search" placeholder="Cerca codice o descrizione…" aria-label="Cerca" value="${esc(I.f.q)}" autocomplete="off">
        <div class="inv-filtbox${I.filtAperti ? ' open' : ''}" id="invFiltBox">
          <select id="invDep" aria-label="Deposito">${opzioni(deps, 'Tutti i depositi', I.f.dep)}</select>
          <select id="invTp" aria-label="Tipo articolo">${opzioni(tipi, 'Tutti i tipi', I.f.tp)}</select>
          <select id="invSt" aria-label="Stato">${['', 'da', 'ok', 'diff', 'nt'].map(k => `<option value="${k}"${I.f.st === k ? ' selected' : ''}>${k ? STATI[k] : 'Tutti gli stati'}</option>`).join('')}</select>
          <div class="chips"><button class="chip" id="invNz" aria-pressed="${I.f.nz}" type="button">Solo giacenza ≠ 0</button>
            <button class="chip" id="invNeg" aria-pressed="${I.f.neg}" type="button">Negativi</button>
            <button class="chip" id="invNc" aria-pressed="${I.f.nc}" type="button">Costo mancante</button></div>
          <button class="btn primary inv-filtok" id="invFiltOk" type="button">Mostra gli articoli</button>
        </div>
      </div>
      <div class="inv-list" id="invList" role="list"></div>
      <div class="foot"><span id="invCount"></span></div>
      <div class="inv-nav" id="invNav">
        <button class="btn inv-filtbtn" id="invFiltBtn" type="button" aria-expanded="${!!I.filtAperti}" aria-controls="invFiltBox">Filtri <span class="count" id="invFiltN"></span></button>
        <span class="inv-pos" id="invPos" aria-live="polite"></span>
        <button class="btn inv-up" id="invUp" type="button" aria-label="Torna in cima"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg><span>In cima</span></button>
      </div>`;
    filtra(); mostraSync();
  }
  const uguale = (filtro, v) => !filtro || (filtro === VUOTO ? v === '' : v === filtro);
  function filtra() {
    const f = I.f, q = norm(f.q);
    I.view = I.rows.filter(r => uguale(f.dep, r.dep) && uguale(f.tp, r.tp) && (!f.nz || r.g7 !== 0) && (!f.neg || r.g7 < 0) && (!f.nc || costo(r) == null)
      && (!f.st || r.st === f.st) && (!q || r.k.includes(q)));
    const nf = [f.dep, f.tp, f.st].filter(Boolean).length + [f.nz, f.neg, f.nc].filter(Boolean).length;
    $('invFiltN').textContent = nf || ''; $('invFiltOk').textContent = I.view.length ? `Mostra ${fi(I.view.length)} articoli` : 'Nessun articolo: cambia i filtri';
    const l = $('invList'); l.style.height = I.view.length * H + 'px';
    aggiornaProgresso(); disegna();
    $('invCount').textContent = I.view.length ? `${fi(I.view.length)} articoli in elenco` : 'Nessun articolo con questi filtri.';
    if (!I.view.length) l.style.height = '60px', l.innerHTML = '<p class="calc" style="padding:16px">Nessun articolo con questi filtri.</p>';
  }
  function aggiornaProgresso() {
    // Almatech: si verificano TUTTI gli articoli, anche con giacenza 0
    let fatti = 0, totG = 0, fattiG = 0; const per = {ok: 0, diff: 0, nt: 0};
    for (const r of I.rows) { if (r.st !== 'da') { fatti++; per[r.st] = (per[r.st] || 0) + 1; } if (r.g7 !== 0) { totG++; if (r.st !== 'da') fattiG++; } }
    const tot = I.rows.length; I.tot = tot; I.fatti = fatti;
    const p = tot ? Math.round(fatti / tot * 100) : 0;
    const bar = $('invBar'); bar.style.width = p + '%'; bar.style.minWidth = p ? '44px' : '0'; bar.textContent = p + '%';
    $('invProgTxt').innerHTML = `<b>${fi(fatti)}</b> / ${fi(tot)} articoli verificati · con giacenza: ${fi(fattiG)} / ${fi(totG)}`;
    $('invStats').innerHTML = `<span class="s-ok">${fi(per.ok)} OK</span><span class="s-diff">${fi(per.diff)} diversi</span><span class="s-nt">${fi(per.nt)} non trovati</span>`;
    // dettaglio per deposito (si tocca per filtrare)
    $('invDeps').innerHTML = totaliDeposito().map(d => { const k = d.dep === '' ? VUOTO : d.dep; return `<button type="button" class="chip" data-dep="${esc(k)}" aria-pressed="${I.f.dep === k}" title="Verificati / totali nel deposito ${esc(d.dep || '(vuoto)')}">${esc(d.dep || '(vuoto)')} <b>${fi(d.fatti)}</b>/${fi(d.n)}</button>`; }).join('');
    // valori: seguono i filtri attivi
    let vg = 0, vc = 0, nc = 0;
    for (const r of I.view) { vg += valG7(r); vc += valCont(r); if (costo(r) == null) nc++; }
    $('invVals').innerHTML = `<div><small>Valore G7</small><b>${fe(vg)}</b></div><div><small>Valore contato</small><b>${fe(vc)}</b></div>
      <div><small>Differenza</small><b class="${vc - vg < -0.004 ? 'neg' : ''}">${fd(vc - vg)}</b></div>
      <p class="calc">${I.view.length === I.rows.length ? 'Tutto l\'inventario' : `Solo i ${fi(I.view.length)} articoli filtrati`}. Gli articoli non ancora verificati valgono come in G7.${nc ? ` ${fi(nc)} senza costo valgono 0.` : ''}</p>`;
  }
  /* totali per deposito (su tutti gli articoli, senza filtri) */
  function totaliDeposito() {
    const m = new Map();
    for (const r of I.rows) {
      let d = m.get(r.dep); if (!d) m.set(r.dep, d = {dep: r.dep, n: 0, fatti: 0, vg: 0, vc: 0});
      d.n++; if (r.st !== 'da') d.fatti++; d.vg += valG7(r); d.vc += valCont(r);
    }
    return [...m.values()].sort((a, b) => a.dep.localeCompare(b.dep, 'it', {numeric: true}));
  }

  /* lista "a finestra": disegna solo le righe che si vedono (12.000 righe tutte insieme bloccherebbero il telefono) */
  function disegna() {
    I.raf = 0; aggiornaNav(); salvaPos();
    const l = $('invList'); if (!l || !I.view.length) return;
    const top = l.getBoundingClientRect().top;
    const da = Math.max(0, Math.floor(-top / H) - BUFFER), a = Math.min(I.view.length, Math.ceil((innerHeight - top) / H) + BUFFER);
    let h = ''; for (let i = da; i < a; i++) h += riga(I.view[i], i);
    l.innerHTML = h;
  }
  const programma = () => { if (!I.raf) I.raf = requestAnimationFrame(disegna); };
  function riga(r, i) {
    const chiuso = I.cur.stato === 'chiuso', d = chiuso ? ' disabled' : '';
    const meta = [r.dep ? 'Dep. ' + r.dep : 'Senza deposito', r.tp, r.ub ? 'Ubic. ' + r.ub : ''].filter(Boolean).join(' · ');
    const neg = r.g7 < 0 && r.st === 'da';
    const val = costo(r) == null ? '<span class="tag bad">costo mancante</span> valore 0 €'
      : `Costo ${fe(costo(r))}${r.cc != null ? ' <span class="tag warn">costo corretto</span>' : ''} · Valore ${fe(valG7(r))}`;
    const acq = [r.da ? 'ultimo acq. ' + dataIt(r.da) : '', r.fo].filter(Boolean).join(' · ');
    const fatto = r.st !== 'da', modifica = I.edit.has(r.n) && !chiuso;
    let cont = '', link = '', azioni;
    if (fatto) cont = `<div class="inv-cnt">Contato da ${esc(r.by)} · ${esc(quando(r.at))}</div>`;
    if (fatto && !modifica) {
      // riga "chiusa": un solo grande riquadro col risultato, niente pulsanti da toccare per sbaglio
      const dif = r.q - r.g7;
      const testo = r.st === 'ok' ? `✓ OK <span>${fq(r.q)} ${esc(r.um)}</span>`
        : r.st === 'nt' ? `✗ NON TROVATO <span>0 ${esc(r.um)}</span>`
        : `≠ DIVERSO <span>${fq(r.q)} ${esc(r.um)} (${dif > 0 ? '+' : ''}${fq(dif)})</span>`;
      azioni = `<div class="inv-done ${r.st}"><div class="inv-done-t">${testo}</div>${chiuso ? '' : '<button class="inv-edit" data-act="edit" type="button">Modifica</button>'}</div>`;
    } else {
      if (modifica) link = '<span><button class="linkbtn" data-act="keep" type="button">Lascia com\'è</button> · <button class="linkbtn" data-act="undo" type="button">Rimetti da verificare</button></span>';
      azioni = `<div class="inv-btns">
        <button class="inv-b ok" data-act="ok" aria-pressed="${r.st === 'ok'}"${d || (r.g7 < 0 ? ' disabled title="Giacenza negativa: scegli Non trovato o inserisci la quantità"' : '')} type="button">OK</button>
        <button class="inv-b diff" data-act="diff" aria-pressed="${r.st === 'diff'}"${d} type="button">Diverso</button>
        <button class="inv-b nt" data-act="nt" aria-pressed="${r.st === 'nt'}"${d} type="button">Non trovato</button></div>`;
    }
    return `<article class="inv-row st-${r.st}${modifica ? ' editing' : ''}${r.g7 < 0 ? ' negativa' : ''}" style="top:${i * H}px;height:${H - 8}px" data-n="${r.n}" role="listitem">
      <div class="inv-r1"><b class="inv-code" title="${esc(r.c)}">${esc(r.c.trim())}</b><span class="tag ${r.st === 'ok' ? 'ok' : r.st === 'da' ? 'acc' : r.st === 'diff' ? 'warn' : 'bad'}">${modifica ? 'In modifica' : STATI[r.st]}</span></div>
      <div class="inv-desc">${esc(r.d)}</div>
      <div class="inv-g7">G7: <b class="${r.g7 < 0 ? 'neg' : ''}">${fq(r.g7)} ${esc(r.um)}</b>${neg ? ' <span class="tag bad">negativa</span>' : ''}</div>
      <div class="inv-val" title="${esc(acq)}">${val}${S.resp && I.cur.stato !== 'chiuso' ? ' <button class="linkbtn" data-act="costo" type="button">Cambia costo</button>' : ''}</div>${cont}
      <div class="inv-meta"><span title="${esc(acq)}">${esc(meta)}${acq ? ' · ' + esc(acq) : ''}</span>${link}</div>
      ${azioni}
    </article>`;
  }

  /* ------------------------------ conteggio ------------------------------ */
  async function conta(n, st, q) {
    if (I.cur.stato === 'chiuso') return;
    const r = I.byN.get(n); if (!r) return;
    if (st === 'ok' && r.g7 < 0) { toast('Giacenza negativa: scegli “Non trovato” oppure inserisci la quantità contata.'); return; }
    I.edit.delete(n);
    const patch = {st, q, by: st === 'da' ? '' : chi(), at: new Date().toISOString()};
    const prima = {st: r.st, q: r.q, by: r.by, at: r.at};
    Object.assign(r, patch);
    aggiornaProgresso(); if (I.f.st && I.f.st !== 'da') filtraMantenendoPosizione(); else disegna();   // con "Da verificare" la riga contata resta al suo posto: niente salti sotto il dito
    try {
      // un'altra persona aveva già contato questo articolo (lo sappiamo grazie all'aggiornamento in tempo reale)
      if (prima.st !== 'da' && prima.by && prima.by !== patch.by) toast(`Attenzione: ${prima.by} aveva già contato questo articolo (${fq(prima.q)} ${r.um}, ${quando(prima.at)}). Vale il tuo conteggio.`);
      await I.store.conta(I.cur.id, n, patch);
    } catch (e) { Object.assign(r, prima); aggiornaProgresso(); disegna(); toast(errMsg(e)); }
  }
  function filtraMantenendoPosizione() { const y = scrollY; filtra(); scrollTo(0, y); }

  function tastierino(r) {
    const interi = INTERI.has(r.um.toUpperCase());
    let v = r.st === 'diff' ? String(r.q).replace('.', ',') : '';
    openModal(`<h3>Quanti ne hai contati?</h3>
      <p class="calc" style="margin:0"><b>${esc(r.c.trim())}</b> · ${esc(r.d)}<br>In G7: <b>${fq(r.g7)} ${esc(r.um)}</b>${interi ? '' : ' · puoi usare i decimali'}</p>
      <div class="inv-disp" id="kDisp" aria-live="polite"></div>
      <div class="inv-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button type="button" data-k="${k}">${k}</button>`).join('')}
        <button type="button" data-k="," ${interi ? 'disabled' : ''}>,</button><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="Cancella">⌫</button></div>
      ${r.um.toUpperCase() === 'KG' ? '<button class="btn" id="kCalc" type="button">Calcola i kg da metri o pezzi…</button>' : ''}
      <div class="actions"><button class="btn ghost" data-close type="button">Annulla</button><button class="btn primary" id="kOk" type="button">Salva</button></div>`);
    const disp = $('kDisp'), ok = $('kOk');
    if ($('kCalc')) $('kCalc').addEventListener('click', () => calcolaModal(r));
    const agg = () => { disp.textContent = v === '' ? '—' : v + ' ' + r.um; ok.disabled = v === '' || v === ','; };
    const tasto = k => {
      if (k === 'del') v = v.slice(0, -1);
      else if (k === ',') { if (!interi && !v.includes(',')) v = (v === '' ? '0' : v) + ','; }
      else if (v.replace(',', '').length < 9 && !(v.includes(',') && v.split(',')[1].length >= 3)) v = (v === '0' ? '' : v) + k;
      agg();
    };
    modal.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => tasto(b.dataset.k)));
    const salva = () => {
      if (ok.disabled) return;
      const q = parseFloat(v.replace(',', '.')); closeModal(); applica(r, q);
    };
    ok.addEventListener('click', salva);
    const ac = new AbortController();
    document.addEventListener('keydown', e => {
      if (ov.hidden) { ac.abort(); return; }
      if (/^\d$/.test(e.key) || e.key === ',' || e.key === '.') { tasto(e.key === '.' ? ',' : e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { tasto('del'); e.preventDefault(); }
      else if (e.key === 'Enter') { e.preventDefault(); salva(); }
    }, {signal: ac.signal});
    agg();
  }

  /* salva un valore contato: uguale a G7 = OK, zero = non trovato, altro = diverso */
  function applica(r, q) { if (q === r.g7) conta(r.n, 'ok', r.g7); else if (q === 0) conta(r.n, 'nt', 0); else conta(r.n, 'diff', q); }

  /* articoli a peso (KG): si contano metri o pezzi e l'app calcola i kg col peso specifico */
  function calcolaModal(r) {
    const mats = (S.mats || []).map(m => ({g: m.g, d: m.d}));
    const a = InvPeso.analizza(r.d), m0 = InvPeso.materiale('', r.d, mats);
    const opz = [];
    mats.filter(m => m.d != null).forEach(m => opz.push({fonte: 'sfridi', nome: m.g, rho: m.d}));
    Object.entries(InvPeso.INDICATIVI).filter(([k]) => !/ACCIAIAL/.test(k)).forEach(([k, v]) => opz.push({fonte: 'indicativo', nome: k, rho: v}));
    const iSel = m0 ? opz.findIndex(o => o.nome === m0.nome && o.fonte === m0.fonte) : -1;
    const fmtV = x => x == null ? '' : String(x).replace('.', ',');
    openModal(`<h3>Calcola i kg</h3>
      <p class="calc" style="margin:0"><b>${esc(r.c.trim())}</b> · ${esc(r.d)}<br>In G7: <b>${fq(r.g7)} ${esc(r.um)}</b></p>
      <div class="field"><label for="pF">Cosa hai contato</label><select id="pF">
        <option value="tondo"${a.forma === 'tondo' ? ' selected' : ''}>Barra tonda — conto i metri</option>
        <option value="tubo"${a.forma === 'tubo' ? ' selected' : ''}>Barra forata o tubo — conto i metri</option>
        <option value="lastra"${a.forma === 'lastra' ? ' selected' : ''}>Lastra o lista — conto i pezzi</option></select></div>
      <div class="field"><label for="pM">Materiale</label><select id="pM"><option value="">Altro: scrivo io il peso specifico</option>
        <optgroup label="Dal magazzino sfridi">${opz.map((o, i) => o.fonte === 'sfridi' ? `<option value="${i}"${i === iSel ? ' selected' : ''}>${esc(o.nome)} (${fmtV(o.rho)})</option>` : '').join('')}</optgroup>
        <optgroup label="Valori indicativi, da confermare">${opz.map((o, i) => o.fonte === 'indicativo' ? `<option value="${i}"${i === iSel ? ' selected' : ''}>${esc(o.nome)} (${fmtV(o.rho)})</option>` : '').join('')}</optgroup></select></div>
      <div class="field"><label for="pR">Peso specifico (g/cm³)</label><input id="pR" inputmode="decimal" autocomplete="off" value="${m0 ? fmtV(m0.rho) : ''}"></div>
      <p class="calc" id="pNota" style="margin:0"></p>
      <div class="fields" id="pDim"></div>
      <div class="inv-calc" id="pRes" aria-live="polite"></div>
      <div class="actions"><button class="btn ghost" id="pBack" type="button">Indietro</button><button class="btn primary" id="pOk" type="button" disabled>Usa questo valore</button></div>`);
    const campi = {
      tondo: [['de', '∅ (mm)', a.de], ['metri', 'Metri totali', null]],
      tubo: [['de', '∅ esterno (mm)', a.de], ['di', '∅ interno (mm)', a.di], ['metri', 'Metri totali', null]],
      lastra: [['sp', 'Spessore (mm)', a.sp], ['la', 'Larghezza (mm)', a.la], ['lu', 'Lunghezza (mm)', a.lu], ['pezzi', 'Numero di pezzi', null]],
    };
    const memo = {}; let q = null;
    const calcola = () => {
      const f = $('pF').value, v = {};
      campi[f].forEach(([k]) => { v[k] = parseNum($('p_' + k).value); memo[k] = $('p_' + k).value; });
      q = InvPeso.calcola(f, v, parseNum($('pR').value));
      $('pRes').innerHTML = q == null ? 'Compila tutti i campi per vedere i kg.' : `= <b>${fq(q)} kg</b> <small>(G7: ${fq(r.g7)} kg, differenza ${q - r.g7 > 0 ? '+' : ''}${fq(Math.round((q - r.g7) * 100) / 100)})</small>`;
      $('pOk').disabled = q == null;
    };
    const dim = () => {
      const f = $('pF').value;
      $('pDim').innerHTML = campi[f].map(([k, lab, pre]) => `<div class="field"><label for="p_${k}">${lab}</label><input id="p_${k}" inputmode="decimal" autocomplete="off" size="8" value="${memo[k] != null ? esc(memo[k]) : fmtV(pre)}"></div>`).join('');
      modal.querySelectorAll('#pDim input').forEach(i => i.addEventListener('input', calcola));
      calcola();
    };
    const nota = () => {
      const i = $('pM').value;
      if (i !== '') { $('pR').value = fmtV(opz[+i].rho); $('pNota').textContent = opz[+i].fonte === 'sfridi' ? 'Peso specifico preso dal magazzino sfridi.' : 'Valore indicativo da manuale: va confermato con Almatech. Puoi correggerlo.'; }
      else $('pNota').textContent = 'Scrivi il peso specifico del materiale.';
      calcola();
    };
    $('pF').addEventListener('change', dim);
    $('pM').addEventListener('change', nota);
    $('pR').addEventListener('input', () => { $('pM').value = ''; $('pNota').textContent = 'Peso specifico scritto a mano.'; calcola(); });
    $('pBack').addEventListener('click', () => tastierino(r));
    $('pOk').addEventListener('click', () => { if (q != null) { closeModal(); applica(r, q); } });
    $('pNota').textContent = m0 ? (m0.fonte === 'sfridi' ? 'Peso specifico preso dal magazzino sfridi.' : 'Valore indicativo da manuale: va confermato con Almatech. Puoi correggerlo.') : 'Materiale non riconosciuto: sceglilo o scrivi il peso specifico.';
    dim();
  }

  /* correzione del costo unitario: solo il responsabile (in Supabase è bloccata anche nel database) */
  function costoModal(r) {
    if (!S.resp) { toast('Solo il responsabile può cambiare il costo.'); return; }
    if (I.cur.stato === 'chiuso') return;
    const fv = x => x == null ? '' : String(x).replace('.', ',');
    openModal(`<h3>Costo unitario</h3>
      <p class="calc" style="margin:0"><b>${esc(r.c.trim())}</b> · ${esc(r.d)}<br>Costo in G7: <b>${r.cg == null ? 'mancante' : fe(r.cg)}</b>${r.cc != null ? ` · corretto da ${esc(r.cc_da || '')}` : ''}</p>
      <div class="field"><label for="ccV">Nuovo costo unitario (€)</label><input id="ccV" inputmode="decimal" autocomplete="off" value="${fv(costo(r))}"></div>
      <div class="notice"><b>Attenzione:</b> il nuovo costo vale solo nell'app. Per cambiarlo in G7 va aggiornato lì: dal riepilogo si scarica il foglio “Costi corretti”.</div>
      <div class="actions" style="flex-wrap:wrap"><button class="btn ghost" data-close type="button">Annulla</button>
        ${r.cc != null ? '<button class="btn" id="ccRip" type="button">Ripristina costo G7</button>' : ''}<button class="btn primary" id="ccOk" type="button">Salva costo</button></div>`);
    const salva = async v => {
      try {
        const patch = await I.store.cambiaCosto(I.cur.id, r.n, v, chi());
        Object.assign(r, patch); closeModal(); toast(v == null ? 'Costo G7 ripristinato' : 'Costo corretto'); aggiornaProgresso(); disegna();
      } catch (e) { toast(errMsg(e)); }
    };
    $('ccOk').onclick = () => {
      const v = parseNum($('ccV').value);
      if (v == null || v < 0) { toast('Scrivi un costo valido (zero o più).'); return; }
      salva(r.cg != null && v === r.cg ? null : v);
    };
    if ($('ccRip')) $('ccRip').onclick = () => salva(null);
  }

  function segnalaModal() {
    openModal(`<h3>Articolo trovato ma non in G7</h3>
      <p class="calc" style="margin:0">È solo una segnalazione: non finisce nel file per G7, perché G7 deve prima accettare l'articolo. Compare nel riepilogo.</p>
      <form id="sgForm" style="display:grid;gap:10px">
        <div class="field"><label for="sgC">Codice (se c'è)</label><input id="sgC" autocomplete="off"></div>
        <div class="field"><label for="sgD">Descrizione *</label><input id="sgD" required autocomplete="off"></div>
        <div class="fields"><div class="field"><label for="sgQ">Quantità</label><input id="sgQ" inputmode="decimal" autocomplete="off"></div>
          <div class="field"><label for="sgU">UM</label><input id="sgU" size="4" autocomplete="off"></div>
          <div class="field"><label for="sgDep">Deposito</label><input id="sgDep" size="6" autocomplete="off"></div></div>
        <div class="field"><label for="sgN">Nota</label><input id="sgN" autocomplete="off"></div>
        <div class="actions"><button class="btn ghost" data-close type="button">Annulla</button><button class="btn primary" type="submit">Salva segnalazione</button></div></form>`);
    $('sgForm').onsubmit = async e => {
      e.preventDefault();
      const s = {c: $('sgC').value.trim(), d: $('sgD').value.trim(), q: parseNum($('sgQ').value), um: $('sgU').value.trim().toUpperCase(), dep: $('sgDep').value.trim(), nota: $('sgN').value.trim(), by: chi()};
      if (!s.d) return;
      try { I.segn.push(await I.store.aggiungiSegn(I.cur.id, s)); closeModal(); toast('Segnalazione salvata'); } catch (er) { toast(errMsg(er)); }
    };
  }

  /* ------------------------------ riepilogo, chiusura, export ------------------------------ */
  const cambia = r => (r.st === 'diff' || r.st === 'nt') && r.q !== r.g7;
  function conteggi() {
    const c = {ok: 0, diff: 0, nt: 0, da: 0, cambiano: []};
    for (const r of I.rows) { c[r.st]++; if (cambia(r)) c.cambiano.push(r); }
    return c;
  }
  function riepilogoModal() {
    const c = conteggi(), chiuso = I.cur.stato === 'chiuso', resp = S.resp, dif = c.cambiano;
    const righe = dif.slice(0, 200).map(r => `<tr><td>${esc(r.dep || '—')}</td><td>${esc(r.c.trim())}</td><td>${esc(r.d)}</td><td class="r">${fq(r.g7)}</td><td class="r">${fq(r.q)}</td><td class="r"><b>${r.q - r.g7 > 0 ? '+' : ''}${fq(r.q - r.g7)}</b></td><td>${esc(r.um)}</td><td class="r">${fd(valCont(r) - valG7(r))}</td></tr>`).join('');
    const pd = totaliDeposito(), tt = pd.reduce((t, d) => ({n: t.n + d.n, fatti: t.fatti + d.fatti, vg: t.vg + d.vg, vc: t.vc + d.vc}), {n: 0, fatti: 0, vg: 0, vc: 0});
    const tabDep = `<div class="diffbox"><table class="diff"><thead><tr><th>Deposito</th><th class="r">Valore G7</th><th class="r">Valore contato</th><th class="r">Differenza</th><th class="r">Verificati</th></tr></thead><tbody>${pd.map(d => `<tr><td>${esc(d.dep || '(vuoto)')}</td><td class="r">${fe(d.vg)}</td><td class="r">${fe(d.vc)}</td><td class="r">${fd(d.vc - d.vg)}</td><td class="r">${fi(d.fatti)} / ${fi(d.n)}</td></tr>`).join('')}
      <tr><td><b>Totale</b></td><td class="r"><b>${fe(tt.vg)}</b></td><td class="r"><b>${fe(tt.vc)}</b></td><td class="r"><b>${fd(tt.vc - tt.vg)}</b></td><td class="r"><b>${fi(tt.fatti)} / ${fi(tt.n)}</b></td></tr></tbody></table></div>`;
    openModal(`<h3>${chiuso ? 'Riepilogo inventario' : 'Riepilogo e chiusura'}</h3>
      <div class="inv-sum">
        <div><b>${fi(c.ok)}</b><small>OK</small></div><div><b>${fi(dif.length)}</b><small>con giacenza da correggere</small></div>
        <div><b>${fi(c.nt - dif.filter(r => r.st === 'nt').length)}</b><small>non trovati già a 0 in G7</small></div><div><b>${fi(c.da)}</b><small>non verificati (restano come in G7)</small></div>
        <div><b>${fi(I.segn.length)}</b><small>segnalazioni (non vanno in G7)</small></div></div>
      <h4 style="margin:4px 0 0">Totali per deposito</h4>${tabDep}
      ${dif.length ? `<h4 style="margin:4px 0 0">Differenze</h4><div class="diffbox"><table class="diff"><thead><tr><th>Dep.</th><th>Codice</th><th>Descrizione</th><th class="r">G7</th><th class="r">Contato</th><th class="r">Diff.</th><th>UM</th><th class="r">Diff. €</th></tr></thead><tbody>${righe}</tbody></table></div>
        ${dif.length > 200 ? `<p class="calc" style="margin:0">Mostro le prime 200 su ${fi(dif.length)}: l'elenco completo è nel foglio Excel delle differenze.</p>` : ''}` : '<p class="calc" style="margin:0">Nessuna differenza rispetto a G7.</p>'}
      <div class="actions" style="flex-wrap:wrap">
        <button class="btn" id="rxDif" type="button">Scarica differenze (Excel)</button>
        ${resp ? '<button class="btn" id="rxCopia" type="button">Scarica copia di sicurezza</button>' : ''}
        ${resp ? `<button class="btn" id="rxG7" type="button">Scarica file per G7${chiuso ? '' : ' (provvisorio)'}</button>` : ''}
        ${resp && !chiuso ? '<button class="btn primary" id="rxChiudi" type="button">Chiudi inventario…</button>' : ''}
        <button class="btn ghost" data-close type="button">Chiudi finestra</button></div>
      ${resp && !chiuso ? '<p class="calc" style="margin:0">Il file per G7 parte dal file originale e cambia solo la colonna Esistenza degli articoli con una giacenza diversa. Prima della chiusura è “provvisorio”: non reimportarlo in G7 finché l\'inventario è aperto. Il piano gratuito di Supabase non fa copie di sicurezza da solo: alla chiusura se ne salva una nell\'archivio, e con “Scarica copia di sicurezza” ne hai una sul tuo computer quando vuoi.</p>' : ''}`);
    $('rxDif').onclick = esportaDifferenze;
    if ($('rxG7')) $('rxG7').onclick = esportaG7;
    if ($('rxCopia')) $('rxCopia').onclick = scaricaCopia;
    if ($('rxChiudi')) $('rxChiudi').onclick = () => chiudiModal(c);
  }
  function chiudiModal(c) {
    openModal(`<h3>Chiudere l'inventario?</h3>
      <p style="margin:0">Dopo la chiusura <b>nessuno potrà più cambiare i conteggi</b>. Si potrà solo consultare e scaricare i file.</p>
      <ul style="margin:0;padding-left:18px"><li>${fi(c.cambiano.length)} articoli avranno la giacenza corretta nel file per G7.</li>
        <li>${fi(c.da)} articoli non verificati restano come in G7.</li>${I.segn.length ? `<li>${fi(I.segn.length)} segnalazioni restano fuori dal file.</li>` : ''}</ul>
      <div class="actions"><button class="btn ghost" data-close type="button">Torna indietro</button><button class="btn primary" id="cfChiudi" type="button">Chiudi inventario</button></div>`);
    $('cfChiudi').onclick = async () => {
      $('cfChiudi').disabled = true;
      try { I.cur = Object.assign(I.cur, await I.store.chiudi(I.cur.id, chi())); fermaLive(); await salvaCopiaInArchivio(); closeModal(); toast('Inventario chiuso'); disegnaDettaglio(); riepilogoModal(); }
      catch (e) { $('cfChiudi').disabled = false; toast(errMsg(e)); }
    };
  }
  function scarica(blob, nome) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const stem = () => I.cur.nome_file.replace(/\.xlsx$/i, '');
  const dataOggi = () => new Date().toISOString().slice(0, 10);
  const e2 = n => Math.round(n * 100) / 100;
  function foglioTotali(wb) {
    const pd = totaliDeposito(), tt = pd.reduce((t, d) => ({n: t.n + d.n, fatti: t.fatti + d.fatti, vg: t.vg + d.vg, vc: t.vc + d.vc}), {n: 0, fatti: 0, vg: 0, vc: 0});
    XLSX.utils.book_append_sheet(wb, sheet([['Deposito', 'Valore G7', 'Valore contato', 'Differenza €', 'Articoli verificati', 'Articoli totali']]
      .concat(pd.map(d => [d.dep || '(vuoto)', e2(d.vg), e2(d.vc), e2(d.vc - d.vg), d.fatti, d.n]))
      .concat([['TOTALE', e2(tt.vg), e2(tt.vc), e2(tt.vc - tt.vg), tt.fatti, tt.n]]), [12, 16, 16, 16, 18, 16]), 'Totali per deposito');
  }
  /* il foglio per chi aggiorna G7: i costi corretti nell'app non arrivano a G7 da soli */
  function foglioCosti(wb) {
    const cor = I.rows.filter(r => r.cc != null);
    if (cor.length) XLSX.utils.book_append_sheet(wb, sheet([['Codice articolo', 'Deposito', 'Costo G7', 'Costo corretto', 'Chi', 'Quando']]
      .concat(cor.map(r => [r.c, r.dep, r.cg == null ? '' : r.cg, r.cc, r.cc_da || '', quandoLungo(r.cc_il)])), [18, 10, 12, 14, 22, 18]), 'Costi corretti');
  }
  /* copia di sicurezza: lo stato attuale di tutta la sessione, per il piano gratuito di Supabase che non ha backup giornalieri */
  function libroCopia() {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet([['Riga file G7', 'Deposito', 'Codice articolo', 'Descrizione', 'UM', 'Esistenza G7', 'Costo un. G7', 'Costo un. in uso', 'Valore G7', 'Tipo articolo', 'Ubicazione', 'Ultima data acq.', 'Ultimo fornitore', 'Stato', 'Contato', 'Contato da', 'Quando', 'Costo corretto da', 'Costo corretto il']]
      .concat(I.rows.map(r => [r.n, r.dep, r.c, r.d, r.um, r.g7, r.cg == null ? '' : r.cg, costo(r) == null ? '' : costo(r), e2(valG7(r)), r.tp, r.ub, dataIt(r.da), r.fo, STATI[r.st], r.q == null ? '' : r.q, r.by, quandoLungo(r.at), r.cc_da || '', quandoLungo(r.cc_il)])),
      [10, 9, 18, 40, 6, 12, 12, 14, 12, 24, 12, 14, 28, 14, 10, 20, 18, 20, 18]), 'Righe');
    foglioTotali(wb); foglioCosti(wb);
    if (I.segn.length) XLSX.utils.book_append_sheet(wb, sheet([['Codice', 'Descrizione', 'Quantità', 'UM', 'Deposito', 'Nota', 'Segnalato da', 'Quando']]
      .concat(I.segn.map(s => [s.c, s.d, s.q, s.um, s.dep, s.nota, s.by, quandoLungo(s.at)])), [18, 40, 10, 6, 10, 30, 22, 18]), 'Segnalazioni');
    return wb;
  }
  function scaricaCopia() {
    if (!xlsxReady()) return;
    XLSX.writeFile(libroCopia(), `${stem()}_COPIA_DI_SICUREZZA_${dataOggi()}.xlsx`);
  }
  async function salvaCopiaInArchivio() {
    if (typeof XLSX === 'undefined') return;
    try {
      const out = XLSX.write(libroCopia(), {type: 'array', bookType: 'xlsx'});
      await I.store.salvaCopia(I.cur.id, new Blob([out], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), 'copia_alla_chiusura.xlsx');
    } catch (e) { toast('Inventario chiuso, ma la copia di sicurezza automatica non è stata salvata: scaricala dal riepilogo. ' + errMsg(e)); }
  }
  function esportaDifferenze() {
    if (!xlsxReady()) return;
    const c = conteggi();
    const wb = XLSX.utils.book_new();
    const aoa = [['Deposito', 'Tipo articolo', 'Codice articolo', 'Descrizione', 'UM', 'Giacenza G7', 'Contato', 'Differenza', 'Costo un.', 'Valore G7', 'Valore contato', 'Differenza €', 'Stato', 'Contato da', 'Quando']]
      .concat(c.cambiano.map(r => [r.dep, r.tp, r.c, r.d, r.um, r.g7, r.q, Math.round((r.q - r.g7) * 1e6) / 1e6, costo(r) == null ? 'costo mancante' : costo(r), e2(valG7(r)), e2(valCont(r)), e2(valCont(r) - valG7(r)), STATI[r.st], r.by, quandoLungo(r.at)]));
    XLSX.utils.book_append_sheet(wb, sheet(aoa, [10, 22, 18, 40, 6, 12, 10, 11, 12, 13, 14, 13, 14, 22, 18]), 'Differenze');
    foglioTotali(wb); foglioCosti(wb);
    if (I.segn.length) XLSX.utils.book_append_sheet(wb, sheet([['Codice', 'Descrizione', 'Quantità', 'UM', 'Deposito', 'Nota', 'Segnalato da', 'Quando']]
      .concat(I.segn.map(s => [s.c, s.d, s.q, s.um, s.dep, s.nota, s.by, quandoLungo(s.at)])), [18, 40, 10, 6, 10, 30, 22, 18]), 'Segnalazioni');
    XLSX.writeFile(wb, `${stem()}_differenze_${dataOggi()}.xlsx`);
  }
  async function esportaG7() {
    const b = $('rxG7'); b.disabled = true; const t = b.textContent; b.textContent = 'Preparo il file…';
    try {
      const buf = await I.store.file(I.cur.id); if (!buf) throw new Error('Non trovo il file originale di questo inventario.');
      const mod = {}; I.rows.forEach(r => { if (cambia(r)) mod[r.n] = r.q; });
      const blob = await InvXlsx.scriviG7(buf, mod);
      scarica(blob, `${stem()}_contato${I.cur.stato === 'chiuso' ? '' : '_PROVVISORIO'}_${dataOggi()}.xlsx`);
      toast(`File pronto: ${fi(Object.keys(mod).length)} giacenze corrette`);
    } catch (e) { toast(e instanceof InvXlsx.ErroreFile ? e.message : errMsg(e)); }
    b.disabled = false; b.textContent = t;
  }

  /* ------------------------------ più dispositivi insieme (tempo reale) ------------------------------ */
  /* Quando un altro dispositivo conta un articolo o corregge un costo, qui la riga cambia da sola.
     Se la rete cade e poi torna, si ricarica tutto dal database per recuperare quello che si è perso. */
  function avviaLive() {
    fermaLive(); if (!I.cur || I.cur.stato === 'chiuso') return;
    const id = I.cur.id; let prima = true; I.liveOk = false;
    I.live = I.store.ascoltaSessione(id, {
      riga: n => {
        if (!I.cur || I.cur.id !== id) return;
        const r = I.byN.get(n.n); if (!r) return;
        if (I.store.codaDi(id).some(x => x.n === n.n)) return;     // un mio conteggio sta ancora partendo: vale quello
        const cambiato = r.st !== n.st || r.q !== n.q || r.cc !== n.cc;
        if (!cambiato) return;                                      // è l'eco di quello che ho appena fatto io
        Object.assign(r, {st: n.st, q: n.q, by: n.by, at: n.at, cc: n.cc, cc_da: n.cc_da, cc_il: n.cc_il});
        if (I.edit.has(r.n)) I.edit.delete(r.n);
        aggiornaProgresso(); if (I.f.st && I.f.st !== 'da') filtraMantenendoPosizione(); else disegna();
      },
      sessione: s => {
        if (!I.cur || I.cur.id !== id || s.stato !== 'chiuso' || I.cur.stato === 'chiuso') return;
        Object.assign(I.cur, {stato: 'chiuso', chiuso_il: s.chiuso_il, chiuso_da: s.chiuso_da_nome});
        fermaLive(); disegnaDettaglio(); toast('Inventario chiuso dal responsabile: ora è solo da consultare.');
      },
      stato: st => {
        const ok = st === 'SUBSCRIBED'; I.liveOk = ok; mostraSync();
        if (ok && !prima) ricaricaDalDatabase();                    // tornata la connessione: recupero ciò che mi sono perso
        if (ok) prima = false;
      },
    });
  }
  function fermaLive() { if (I.live) { I.live(); I.live = null; } I.liveOk = false; }
  async function ricaricaDalDatabase() {
    if (!I.cur) return; const id = I.cur.id;
    try {
      const [fresche, el] = await Promise.all([I.store.righe(id), I.store.elenco()]);
      if (!I.cur || I.cur.id !== id) return;
      const inCoda = new Set(I.store.codaDi(id).map(x => x.n));
      for (const f of fresche) {
        const r = I.byN.get(f.n); if (!r || inCoda.has(f.n)) continue;
        Object.assign(r, {st: f.st, q: f.q, by: f.by, at: f.at, cc: f.cc, cc_da: f.cc_da, cc_il: f.cc_il});
      }
      const s = el.find(x => x.id === id);
      if (s && s.stato === 'chiuso' && I.cur.stato !== 'chiuso') { Object.assign(I.cur, s); fermaLive(); disegnaDettaglio(); return; }
      aggiornaProgresso(); disegna();
    } catch (e) { /* riproverà alla prossima riconnessione */ }
  }

  /* ------------------------------ eventi ------------------------------ */
  let tq = 0;
  root().addEventListener('click', async e => {
    const t = e.target;
    if (t.closest('#invBack')) { fermaLive(); I.cur = null; await caricaElenco(); return; }
    if (t.closest('#invSegn')) return segnalaModal();
    if (t.closest('#invRiep')) return riepilogoModal();
    if (t.closest('#invUp')) { scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); return; }
    if (t.closest('#invFiltOk')) { I.filtAperti = false; $('invFiltBox').classList.remove('open'); $('invFiltBtn').setAttribute('aria-expanded', false); scrollTo(0, 0); return; }
    if (t.closest('#invFiltBtn')) { I.filtAperti = !I.filtAperti; $('invFiltBox').classList.toggle('open', I.filtAperti); $('invFiltBtn').setAttribute('aria-expanded', I.filtAperti); return; }
    if (t.closest('#invNz')) { I.f.nz = !I.f.nz; $('invNz').setAttribute('aria-pressed', I.f.nz); return filtra(); }
    if (t.closest('#invNc')) { I.f.nc = !I.f.nc; $('invNc').setAttribute('aria-pressed', I.f.nc); return filtra(); }
    const cd = t.closest('[data-dep]'); if (cd) { I.f.dep = I.f.dep === cd.dataset.dep ? '' : cd.dataset.dep; $('invDep').value = I.f.dep; return filtra(); }
    if (t.closest('#invNeg')) { I.f.neg = !I.f.neg; $('invNeg').setAttribute('aria-pressed', I.f.neg); return filtra(); }
    const ap = t.closest('[data-apri]'); if (ap) return apriSessione(ap.dataset.apri);
    const del = t.closest('[data-del]');
    if (del) {
      const s = I.sess.find(x => x.id === del.dataset.del);
      openModal(`<h3>Eliminare l'inventario?</h3><p style="margin:0">Cancello <b>${esc(s.nome_file)}</b> con tutti i conteggi. Non si può annullare.</p>
        <div class="actions"><button class="btn ghost" data-close type="button">Annulla</button><button class="btn danger" id="dlOk" type="button">Elimina</button></div>`);
      $('dlOk').onclick = async () => { try { await I.store.elimina(s.id); closeModal(); toast('Inventario eliminato'); await caricaElenco(); } catch (er) { toast(errMsg(er)); } };
      return;
    }
    const a = t.closest('[data-act]'); if (!a) return;
    const art = a.closest('[data-n]'), r = I.byN.get(+art.dataset.n); if (!r) return;
    if (a.dataset.act === 'ok') { if (r.st !== 'ok') conta(r.n, 'ok', r.g7); }
    else if (a.dataset.act === 'nt') { if (r.st !== 'nt') conta(r.n, 'nt', 0); }
    else if (a.dataset.act === 'undo') conta(r.n, 'da', null);
    else if (a.dataset.act === 'edit') { I.edit.add(r.n); disegna(); }
    else if (a.dataset.act === 'keep') { I.edit.delete(r.n); disegna(); }
    else if (a.dataset.act === 'diff') tastierino(r);
    else if (a.dataset.act === 'costo') costoModal(r);
  });
  root().addEventListener('change', e => {
    if (e.target.id === 'invFile') { const f = e.target.files[0]; e.target.value = ''; importa(f); }
    else if (e.target.id === 'invDep') { I.f.dep = e.target.value; filtra(); }
    else if (e.target.id === 'invTp') { I.f.tp = e.target.value; filtra(); }
    else if (e.target.id === 'invSt') { I.f.st = e.target.value; filtra(); }
  });
  root().addEventListener('input', e => {
    if (e.target.id === 'invQ') { clearTimeout(tq); tq = setTimeout(() => { I.f.q = e.target.value; filtra(); }, 120); }
  });
  addEventListener('scroll', () => { if (I.cur && !root().hidden) programma(); }, {passive: true});
  addEventListener('resize', () => {
    const h = innerWidth >= LARGO ? H_LARGO : H_STRETTO;
    if (h !== H) { H = h; if (I.cur && !root().hidden && $('invList')) filtraMantenendoPosizione(); return; }
    if (I.cur && !root().hidden) programma();
  });

  window.Inventario = {apri, riassunto, _stato: I};
})();

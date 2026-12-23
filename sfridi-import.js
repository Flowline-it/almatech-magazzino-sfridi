/* =====================================================================
 * Importa sfridi da Excel (file di Almatech: TIPO, MATERIALE, MISURA, QT, note)
 *
 * Prima parte: lettura dei file (funziona anche con node, per le prove).
 * Seconda parte: la finestra "Importa sfridi" (solo responsabile).
 * ===================================================================== */
(function (root) {
  'use strict';

  const numero = s => Number(String(s).replace(',', '.'));
  const testo = v => String(v ?? '').replace(/\s+/g, ' ').trim();

  function pulisciMateriale(s) {
    return testo(s).toUpperCase().replace(/PFTFE|PFTE/g, 'PTFE').replace(/\s*\+\s*/g, '+')
      .replace('PET NAT.', 'PET NAT').replace(/PVC ANTISTAT(ICO)*\b/, 'PVC ANTISTATICO').replace('ANTISTATICOICO', 'ANTISTATICO');
  }

  /* materiale scritto nel file → grado dell'anagrafica dell'app */
  function gradoDi(m) {
    if (m.startsWith('AISI')) return 'AISI 304';
    if (m.startsWith('AFV')) return 'AFV 300';
    if (m.startsWith('BACHELITE')) return 'BACHELITE';
    if (m.startsWith('PEEK')) return 'PEEK';
    if (m.startsWith('PET')) return m.includes('PTFE') ? 'PET+PTFE' : 'PET';
    if (m.startsWith('PPE')) return 'PPE';
    if (m.startsWith('PP')) return 'PP';
    if (m.startsWith('PE')) return m.includes('500') ? 'PE 500' : 'PE-HD';
    if (m.startsWith('POM')) return /POM[ -]H\b/.test(m) ? 'POM-H' : 'POM-C';
    if (m.startsWith('PA6')) {
      if (/FV|GF/.test(m)) return 'PA66+GF30';
      if (m.includes('COLATO')) return 'PA6 COLATO';
      if (m.includes('OIL')) return 'PA6+OLIO';
      return 'PA6';
    }
    if (m.startsWith('PTFE')) return m.includes('+FV') ? 'PTFE+FV' : m.includes('+CG') ? 'PTFE+CG' : 'PTFE';
    if (m.startsWith('PVDF')) return 'PVDF';
    if (m.startsWith('PVC')) return 'PVC';
    if (m.startsWith('PMMA')) return 'PMMA';
    return m;
  }

  /* "Ø80x60" → [80, 60]; null se non è fatta solo di numeri */
  function misure(v) {
    const s = String(v ?? '').toUpperCase().replace(/[Ø⌀\s]|MM/g, '');
    if (!s) return null;
    const n = s.split(/[X×*]/).filter(Boolean).map(numero);
    return n.length && n.every(x => x > 0) ? n : null;
  }

  /* quantità di tondi e tubi: "L=1000+295", "L=2000(22PZ)", "6mt", "800mm", 2000 */
  function lunghezze(q) {
    const flags = [];
    if (typeof q === 'number') return {lens: q > 0 ? [[q, 1]] : [], flags};
    const s = testo(q).toUpperCase().replace(/L\s*=/g, '').replace(/\s/g, '');
    const parti = s.split('+').filter(Boolean);
    const agg = new Map();
    let conPz = false;
    for (const t of parti) {
      const m = /^(\d+(?:[.,]\d+)?)(MT|MM|M)?(?:\((?:PZ)?(\d+)(?:PZ)?\))?$/.exec(t);
      if (!m) { flags.push(`non ho capito "${t}" (scritto: ${testo(q)})`); continue; }
      let L = numero(m[1]);
      if (m[2] === 'MT' || m[2] === 'M') { L = Math.round(L * 1000); flags.push(`scritto in metri (${testo(q)}): registrata 1 barra da ${L} mm`); }
      if (m[3]) conPz = true;
      agg.set(L, (agg.get(L) || 0) + (m[3] ? Number(m[3]) : 1));
    }
    if (conPz && parti.length > 1) flags.push(`pezzi indicati su una sola parte della somma (${testo(q)}): da confermare`);
    return {lens: [...agg].sort((a, b) => b[0] - a[0]), flags};
  }

  /* righe di un foglio (array di array) → {lotti, scartate}; null se non è un file sfridi */
  function leggiRighe(rows, file) {
    const h = rows.findIndex(r => testo(r && r[0]).toUpperCase() === 'TIPO' && /MATERIALE/i.test(testo(r[1])));
    if (h < 0) return null;
    const lotti = [], scartate = [];
    rows.slice(h + 1).forEach((r, i) => {
      const tipo = testo(r[0]).toUpperCase(), materiale = pulisciMateriale(r[1]), mis = r[2], qt = r[3];
      const note = r.slice(4).map(testo).filter(Boolean).join(' · ');
      if (!materiale && !testo(mis)) return;
      const riga = h + i + 2;
      const scarta = motivo => scartate.push({file, riga, testo: [tipo, materiale, testo(mis), testo(qt), note].filter(Boolean).join(' '), motivo});
      const n = misure(mis);
      if (!materiale) return scarta('manca il materiale');
      if (!n) return scarta('misura non leggibile');
      const lastra = tipo.startsWith('LASTR') || (!tipo && /^LASTR/i.test(file));
      const base = {file, riga, grado: gradoDi(materiale), descrizione: materiale, spessore: null, larghezza: null, diam_est: null, diam_int: null};
      const flags = [];
      const pzNote = /(?:^|\s)(\d+)\s*PZ\b|\bPZ\s*(\d+)/i.exec(note);
      if (note && !(pzNote && note.replace(pzNote[0], '').trim() === '')) flags.push(`nota nel file: ${note}`);
      if (lastra) {
        if (n.length !== 3) return scarta('a una lastra servono spessore × larghezza × lunghezza');
        const m = /^(\d+)\s*(PZ)?$/i.exec(testo(qt));
        if (testo(qt) && !m) flags.push(`quantità non chiara (${testo(qt)}): assunto 1 pezzo`);
        if (!testo(qt)) flags.push('quantità mancante: assunto 1 pezzo');
        lotti.push({...base, forma: 'LASTRA', spessore: n[0], larghezza: n[1], lunghezza: n[2], pezzi: m ? Number(m[1]) : 1, segnalazioni: flags});
        return;
      }
      if (n.length > 2) return scarta('per un tondo o un tubo la misura ha troppi numeri');
      const de = n[0], di = n.length > 1 ? n[1] : null;
      if (di && di >= de) return scarta('il diametro interno deve essere minore di quello esterno');
      if (tipo.startsWith('TONDO') && di) flags.push('scritto TONDO ma ha il diametro interno: caricato come tubo');
      if (tipo.startsWith('TUBO') && !di) flags.push('scritto TUBO senza diametro interno: caricato come tondo');
      const q = lunghezze(qt);
      const k = pzNote ? Number(pzNote[1] || pzNote[2]) : 1;
      if (!q.lens.length) return scarta('manca la lunghezza');
      q.lens.forEach(([L, pz]) => lotti.push({...base, forma: di ? 'TUBO' : 'TONDO', diam_est: de, diam_int: di, lunghezza: L, pezzi: pz * k, segnalazioni: flags.concat(q.flags)}));
    });
    return {lotti, scartate};
  }

  const chiave = l => [l.forma, l.grado, l.descrizione, l.spessore, l.larghezza, l.diam_est, l.diam_int, l.lunghezza].map(x => x ?? '').join('|');

  /* codici da tenere con "tengo quelli dell'inventario": quelli creati dall'inventario e i loro avanzi (e avanzi di avanzi) */
  function daInventario(lots) {
    const tieni = new Set(lots.filter(l => l.da === 'inventario').map(l => l.c));
    for (let prima = -1; prima !== tieni.size;) {
      prima = tieni.size;
      lots.forEach(l => { const m = /^avanzo di (\S+)/.exec(l.o || ''); if (m && tieni.has(m[1])) tieni.add(l.c); });
    }
    return tieni;
  }

  const api = {leggiRighe, lunghezze, gradoDi, pulisciMateriale, chiave, daInventario};
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.SfridiImport = api;

  /* ---------------- finestra "Importa sfridi" ---------------- */
  const excel = n => /\.(xlsx|xlsm|xls)$/i.test(n);
  const nascosto = n => /(^|\/)(~\$|\._|__MACOSX\/)/.test(n);

  /* file scelti (Excel o zip) → elenco {nome, buf} */
  async function apri(files) {
    const out = [];
    for (const f of files) {
      if (/\.zip$/i.test(f.name)) {
        const zip = await JSZip.loadAsync(await f.arrayBuffer());
        for (const e of Object.values(zip.files)) {
          if (e.dir || nascosto(e.name) || !excel(e.name)) continue;
          out.push({nome: e.name.split('/').pop(), buf: await e.async('arraybuffer')});
        }
      } else if (excel(f.name) && !nascosto(f.name)) out.push({nome: f.name, buf: await f.arrayBuffer()});
    }
    return out;
  }

  function leggiFile({nome, buf}) {
    const b = new Uint8Array(buf.slice(0, 4));
    const vero = (b[0] === 0x50 && b[1] === 0x4B) || (b[0] === 0xD0 && b[1] === 0xCF); // xlsx oppure xls
    if (!vero) return null;
    try {
      const wb = XLSX.read(buf, {type: 'array'});
      let tot = null;
      for (const sn of wb.SheetNames) {
        const r = leggiRighe(XLSX.utils.sheet_to_json(wb.Sheets[sn], {header: 1, raw: true, defval: '', blankrows: true, range: 0}), nome);
        if (r) { tot = tot || {lotti: [], scartate: []}; tot.lotti.push(...r.lotti); tot.scartate.push(...r.scartate); }
      }
      return tot;
    } catch (e) { return null; }
  }

  function scegli() {
    openModal(`<h3>Importa sfridi</h3>
      <p class="calc" style="margin:0">Scegli <b>tutti i file Excel insieme</b>, oppure lo <b>zip</b> che li contiene. Prima di salvare vedi l'anteprima.</p>
      <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button><label class="btn primary" for="fileSfridi">Scegli file…</label></div>`);
  }

  async function carica(files) {
    if (!xlsxReady()) return;
    openModal('<h3>Importa sfridi</h3><p class="calc" style="margin:0">Leggo i file…</p>');
    const lotti = [], scartate = [], letti = [], saltati = [];
    try {
      for (const f of await apri(files)) {
        const r = leggiFile(f);
        if (!r) { saltati.push(f.nome); continue; }
        letti.push(f.nome); lotti.push(...r.lotti); scartate.push(...r.scartate);
      }
    } catch (e) { saltati.push('lo zip non si apre'); }
    if (!lotti.length) {
      openModal(`<h3>Nessuno sfrido trovato</h3><p class="calc" style="margin:0">Servono file Excel (o uno zip) con la riga di intestazione TIPO, MATERIALE, MISURA, QT.${saltati.length ? ' Non letti: ' + esc(saltati.join(', ')) + '.' : ''}</p><div class="actions"><button class="btn primary" type="button" data-close>Ho capito</button></div>`);
      return;
    }
    anteprima(lotti, scartate, letti, saltati);
  }

  function anteprima(lotti, scartate, letti, saltati) {
    const noti = new Set(S.mats.map(m => m.g));
    const presenti = new Set(S.lots.map(l => chiave({forma: l.f, grado: l.g, descrizione: l.m, spessore: l.sp, larghezza: l.la, diam_est: l.de, diam_int: l.di, lunghezza: l.lu})));
    const doppi = lotti.filter(l => presenti.has(chiave(l))).length;
    const dubbi = lotti.filter(l => l.segnalazioni.length || !noti.has(l.grado));
    const daInv = daInventario(S.lots).size;
    const mis = l => misura({f: l.forma, sp: l.spessore, la: l.larghezza, de: l.diam_est, di: l.diam_int, lu: l.lunghezza});
    const opzioni = sel => (noti.has(sel) ? '' : `<option value="">Scegli il materiale (${esc(sel)})</option>`) + S.mats.map(m => `<option${m.g === sel ? ' selected' : ''}>${esc(m.g)}</option>`).join('');
    const scheda = l => {
      const i = lotti.indexOf(l);
      return `<div class="imp-row"><label class="imp-tit"><input type="checkbox" data-inc="${i}" checked> <b>${esc(l.descrizione)}</b> <span class="mono">${esc(mis(l))}</span></label>
        <span class="calc">${esc(l.segnalazioni.join(' · ') || 'materiale da scegliere')}</span>
        <div class="fields"><div class="field"><label>Lunghezza mm</label><input type="number" min="1" inputmode="decimal" data-lu="${i}" value="${l.lunghezza}"></div>
        <div class="field"><label>Pezzi</label><input type="number" min="1" inputmode="numeric" data-pz="${i}" value="${l.pezzi}"></div>
        ${noti.has(l.grado) ? '' : `<div class="field"><label>Materiale</label><select data-gr="${i}">${opzioni(l.grado)}</select></div>`}</div></div>`;
    };
    openModal(`<h3>Importa sfridi</h3>
      <p class="calc" style="margin:0">Letti <b>${letti.length} file</b>: <b>${lotti.length} sfridi</b>, ${lotti.reduce((a, l) => a + l.pezzi, 0)} pezzi.${saltati.length ? ' Saltati (non sono file sfridi o sono file temporanei): ' + esc(saltati.join(', ')) + '.' : ''}</p>
      ${scartate.length ? `<div class="notice"><b>Righe che non vengono caricate: ${scartate.length}</b> (se servono, si aggiungono a mano con “Carica sfrido”):<br>${scartate.map(s => `${esc(s.testo)} — ${esc(s.motivo)} <span class="calc">(${esc(s.file)}, riga ${s.riga})</span>`).join('<br>')}</div>` : ''}
      ${dubbi.length ? `<details class="imp-dubbi" open><summary><b>${dubbi.length} sfridi da controllare</b></summary><p class="calc">Puoi correggerli ora. Quelli caricati restano anche nella scheda “Da verificare”.</p>${dubbi.map(scheda).join('')}</details>` : ''}
      <fieldset class="imp-modo"><legend>Cosa faccio con gli sfridi già presenti (${S.lots.length})?</legend>
        <label><input type="radio" name="modo" value="aggiungi" checked> <span><b>Li tengo</b> e aggiungo questi</span></label>
        <label><input type="radio" name="modo" value="vecchi"> <span><b>Cancello i vecchi</b> e carico questi. <b>Tengo quelli creati dall'inventario (${daInv})</b>.</span></label>
        <label><input type="radio" name="modo" value="sostituisci"> <span><b>Cancello tutto</b>, anche quelli creati dall'inventario, e carico solo questi.</span></label>
      </fieldset>
      <label class="imp-check" id="impDoppiBox"${doppi ? '' : ' hidden'}><input type="checkbox" id="impDoppi" checked> <span>Salta gli sfridi identici a quelli già a magazzino (${doppi})</span></label>
      <div class="notice" id="impAvviso" hidden></div>
      <div class="err" id="impErr"></div>
      <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button><button class="btn primary" type="button" id="impOk"></button></div>`);
    const q = s => modal.querySelector(s);
    const modo = () => q('[name=modo]:checked').value;
    const scelti = () => lotti.map((l, i) => {
      const inc = q(`[data-inc="${i}"]`);
      if (inc && !inc.checked) return null;
      const x = {...l};
      if (q(`[data-lu="${i}"]`)) { x.lunghezza = +q(`[data-lu="${i}"]`).value; x.pezzi = parseInt(q(`[data-pz="${i}"]`).value, 10) || 0; }
      if (q(`[data-gr="${i}"]`)) x.grado = q(`[data-gr="${i}"]`).value;
      if (modo() === 'aggiungi' && doppi && q('#impDoppi').checked && presenti.has(chiave(l))) return null;
      return x;
    }).filter(Boolean);
    const ok = q('#impOk');
    const aggiorna = () => {
      const m = modo(), cancella = m !== 'aggiungi';
      q('#impAvviso').hidden = !cancella; q('#impDoppiBox').hidden = cancella || !doppi;
      q('#impAvviso').innerHTML = (m === 'vecchi'
        ? `Si cancellano <b>${S.lots.length - daInv} sfridi</b> con i loro movimenti e <b>ne restano ${daInv}</b> creati dall'inventario (compresi i loro avanzi).`
        : `Si cancellano <b>tutti gli sfridi (${S.lots.length})</b> e tutti i loro movimenti${daInv ? `, compresi <b>quelli creati dall'inventario (${daInv})</b>` : ''}.`)
        + ' L\'inventario non si tocca. Prima scarico da sola una copia in Excel.';
      ok.textContent = ({aggiungi: 'Carica ', vecchi: 'Cancella i vecchi e carica ', sostituisci: 'Cancella tutto e carica '})[m] + scelti().length + ' sfridi';
    };
    modal.addEventListener('change', aggiorna, {signal: modalAC.signal});
    aggiorna();
    const op = crypto.randomUUID ? crypto.randomUUID() : null;
    ok.onclick = async () => {
      const righe = scelti(), err = q('#impErr');
      err.textContent = '';
      const male = righe.find(l => !l.grado || !(l.lunghezza > 0) || !(l.pezzi >= 1));
      if (male) { err.textContent = `Completa materiale, lunghezza e pezzi di ${male.descrizione} ${mis(male)}, oppure togli la spunta.`; return; }
      if (!righe.length) { err.textContent = 'Non c\'è nessuno sfrido da caricare.'; return; }
      const sost = modo() !== 'aggiungi', tieni = modo() === 'vecchi';
      ok.disabled = true; ok.textContent = 'Salvataggio…';
      try {
        if (sost && S.lots.length && !await exportAll()) throw new Error('Non sono riuscito a scaricare la copia in Excel: non ho cancellato niente.');
        const res = await rpc('importa_sfridi', {p_lotti: righe, p_sostituisci: sost, p_op: op, ...(tieni ? {p_tieni_inventario: true} : {})});
        closeModal();
        toast(tieni ? `Vecchi sfridi cancellati, tenuti quelli dell'inventario: ${res.caricati} sfridi caricati` : sost ? `Magazzino ripartito da zero: ${res.caricati} sfridi caricati` : `${res.caricati} sfridi caricati`);
        refresh('lotti', 'movimenti');
      } catch (e) {
        err.textContent = /importa_sfridi|schema cache|Could not find the function/i.test(String(e.message || ''))
          ? `Manca l'aggiornamento ${tieni ? '012' : '011'} del database: va eseguito una volta nel SQL Editor di Supabase (vedi README).` : errMsg(e);
        ok.disabled = false; aggiorna();
      }
    };
  }

  $('btnImportSfridi').onclick = scegli;
  $('fileSfridi').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) carica(f); });
  api.carica = carica;
})(typeof self !== 'undefined' ? self : this);

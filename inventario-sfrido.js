/* =====================================================================
 * Inventario — "Crea sfrido": lettura delle misure dalla descrizione G7 e calcoli.
 *
 * Un semilavorato tagliato (es. lastra PP 10x1000x2000, UM PZ) non esiste più intero: ne resta uno sfrido
 * con misure diverse. Qui si legge la descrizione dell'articolo G7 per precompilare lo sfrido:
 *   - la FORMA (lastra, tondo, tubo) dalle parole della descrizione;
 *   - il MATERIALE (grado del magazzino sfridi), con la stessa logica del calcolo dei kg (inventario-peso.js);
 *   - le MISURE in mm: "10X1000X2000", "Ø60", "D.60", "DIAM.60", "L.1000", "60x40", "SP.10", ecc.
 * Sono solo proposte: se la lettura non riesce i campi restano vuoti e li compila chi conta.
 *
 * Nessun accesso alla pagina: funziona sia nel browser sia in Node (prove in tools/test_inventario_sfrido.js).
 * ===================================================================== */
(function (root) {
  'use strict';

  const NUM = String.raw`(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)`;
  const X = String.raw`\s*[xX*]\s*`;
  const XD = String.raw`\s*[xX*/]\s*`;   // dopo il diametro anche "Ø60/40" (esterno/interno)
  const aNum = s => { s = String(s); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, ''); const n = parseFloat(s.replace(',', '.')); return isFinite(n) ? n : null; };
  const re = (src, flags = 'i') => new RegExp(src, flags);

  /* misura che cambia (da chiedere) per ogni forma: lastra = larghezza e lunghezza, tondo e tubo = lunghezza */
  const CAMBIA = {LASTRA: ['la', 'lu'], TONDO: ['lu'], TUBO: ['lu']};
  const ETICHETTE = {LASTRA: 'Lastra', TONDO: 'Tondo', TUBO: 'Tubo'};

  const PAROLE = {
    TUBO: /\bTUB[OI]\b|BARRA\s+FORATA|\bFORAT[OAEI]\b|\bBOCCOLA\b|\bMANICOTT[OI]\b/,
    LASTRA: /\bLASTR[AE]\b|\bPIASTR[AE]\b|\bLAMIER[AE]\b|\bLIST[AE]\b|\bPANNELL[OI]\b/,
    TONDO: /\bTOND[OAEI]\b|\bBARRA\s+TOND/,
    BARRA: /\bBARR[AE]\b|\bALBER[OI]\b|\bAST[AE]\b|\bBILLETT[AE]\b/,
  };

  /* Legge la descrizione. mats = [{g: 'POM-C', d: 1.41}, ...] (materiali del magazzino sfridi), facoltativo.
     forzata: 'LASTRA' | 'TONDO' | 'TUBO' per rileggere le misure come se fosse quella forma (quando chi conta cambia il tipo).
     Restituisce {forma, grado, sp, la, lu, de, di, resto}: i valori non letti sono null; "resto" è la descrizione senza le misure. */
  function leggi(descrizione, mats, forzata) {
    let t = String(descrizione == null ? '' : descrizione).replace(/×/g, 'x').replace(/[∅⌀]/g, 'Ø');
    // "mm.6x1220x2440", "mm.110X70", "mm.10": il "mm." davanti alle misure è solo un'etichetta. Un solo numero ("mm.10") si ricorda a parte.
    let solo = null; { const ms = re(String.raw`\bMM\.\s*` + NUM + String.raw`(?!\s*[xX*/.,]?\s*\d)`).exec(t); if (ms) solo = aNum(ms[1]); }
    t = t.replace(/\bMM\.\s*(?=\d)/gi, ' ');
    const D = t.toUpperCase();
    const out = {forma: null, grado: '', sp: null, la: null, lu: null, de: null, di: null, resto: ''};

    /* ---- forma, dalle parole ---- */
    let forma = forzata || (PAROLE.TUBO.test(D) ? 'TUBO' : PAROLE.LASTRA.test(D) ? 'LASTRA' : PAROLE.TONDO.test(D) ? 'TONDO' : null);
    const barra = PAROLE.BARRA.test(D);

    /* ---- materiale (stessa lettura dei kg, solo gradi del magazzino sfridi) ---- */
    try {
      const P = root.InvPeso || (typeof require === 'function' ? require('./inventario-peso.js') : null);
      const m = P && mats && mats.length ? P.materiale('', descrizione, mats.map(x => ({g: x.g, d: x.d == null ? 1 : x.d}))) : null;
      if (m && m.fonte === 'sfridi') out.grado = m.nome;
    } catch (e) { /* senza materiale: lo sceglie chi conta */ }

    /* ---- misure con etichetta. Ogni pezzo letto viene tolto dal testo, così non si legge due volte ---- */
    const prendi = regex => {
      const m = regex.exec(t); if (!m) return null;
      const dopo = t.slice(m.index + m[0].length);
      m.mm = /^\s*(?:MT|MTL|ML|M)\b/i.test(dopo) ? 1000 : 1;   // "L.3 MT": metri → mm
      t = t.slice(0, m.index) + ' | ' + dopo;
      return m;
    };
    // spessore e larghezza esplicite
    const msp = prendi(re(String.raw`\bSP(?:ESS(?:ORE)?)?\.?\s*[:=]?\s*` + NUM));
    const mla = prendi(re(String.raw`\bLARG(?:HEZZA)?\.?\s*[:=]?\s*` + NUM));
    // diametro interno e diametro esterno con etichetta (Ø INT 40, DI40, D.INT 40, DE60, Ø EST. 60)
    const mdi = prendi(re(String.raw`(?:\bDIAM(?:ETRO)?\.?\s*INT(?:ERNO)?\.?|\bD\.?\s*INT(?:ERNO)?\.?|Ø\s*INT(?:ERNO)?\.?|\bINT(?:ERNO)?\.?|\bDI(?=[:=.]?\d))\s*[:=]?\s*` + NUM));
    const mde = prendi(re(String.raw`(?:\bDIAM(?:ETRO)?\.?\s*EST(?:ERNO)?\.?|\bD\.?\s*EST(?:ERNO)?\.?|Ø\s*EST(?:ERNO)?\.?|\bEST(?:ERNO)?\.?|\bDE(?=[:=.]?\d))\s*[:=]?\s*` + NUM));
    // lunghezza (L.1000, L=1000, L 1000, LUNG.1000, LUNGHEZZA 1000)
    const mlu = prendi(re(String.raw`(?:\bLUNG(?:HEZZA)?\.?|\bLG\.?|\bL\.?|\bH\.)\s*[:=]?\s*(?=\d)` + NUM));
    // diametro con catena: Ø60, Ø60x1000, Ø60x40x1000, Ø60/40, DIAM.60, D.60, D60, D=60
    const mch = prendi(re(String.raw`(?:Ø|\bDIAM(?:ETRO)?\.?|\bD\.|\bD\s*[:=]|\bD(?=\s*\d))\s*` + NUM + `(?:${XD}${NUM})?(?:${XD}${NUM})?`));
    // misure senza etichetta: 10X1000X2000, 60x40
    const mx = prendi(re(String.raw`(?<![A-Z0-9.,+])` + NUM + `${X}${NUM}(?:${X}${NUM})?`));

    const v = {
      sp: msp && aNum(msp[1]), la: mla && aNum(mla[1]), di: mdi && aNum(mdi[1]), de: mde && aNum(mde[1]),
      lu: mlu ? aNum(mlu[1]) * mlu.mm : null,
    };
    const ch = mch ? mch.slice(1).filter(x => x != null).map(aNum) : [];
    const un = mx ? mx.slice(1).filter(x => x != null).map(aNum) : [];

    /* ---- se le parole non dicono la forma, la dicono le misure ---- */
    if (!forma && !/\bQUADR[AOI]\b/.test(D)) {   // barra quadra: non c'è nel magazzino sfridi, la forma la sceglie chi conta
      if (!v.di && !v.de && !ch.length && !un.length && solo != null && v.sp == null) { /* solo "mm.N": la forma la dicono le parole, altrimenti resta vuota */ }
      else if (v.di != null || v.de != null || ch.length) forma = (v.di != null || /\bTUB|FORAT/.test(D)) ? 'TUBO' : (ch.length >= 3 || (ch.length === 2 && ch[1] < ch[0] && /\bINT/.test(D))) ? 'TUBO' : 'TONDO';
      else if (un.length === 3 || v.sp != null || v.la != null) forma = 'LASTRA';
      else if (barra && un.length === 2) forma = 'TONDO';
    }
    out.forma = forma;

    if (forma === 'LASTRA') {
      out.sp = v.sp; out.la = v.la; out.lu = v.lu;
      if (!un.length && out.sp == null && solo != null) out.sp = solo;   // "LISTA IN OTTONE mm.15": è lo spessore
      if (un.length === 3) { if (out.sp == null) out.sp = un[0]; if (out.la == null) out.la = un[1]; if (out.lu == null) out.lu = un[2]; }
      else if (un.length === 2) {
        if (out.sp != null) { if (out.la == null) out.la = un[0]; if (out.lu == null) out.lu = un[1]; }   // SP.10 1000X2000
        else if (un[0] >= 100 && un[1] >= 100) { if (out.la == null) out.la = un[0]; if (out.lu == null) out.lu = un[1]; }   // 1000X2000 (senza spessore)
        else { out.sp = un[0]; if (out.la == null) out.la = un[1]; }   // 10X1000 (manca la lunghezza)
      }
    } else if (forma === 'TONDO') {
      out.de = v.de != null ? v.de : (ch.length ? ch[0] : (un.length ? un[0] : null));
      out.lu = v.lu != null ? v.lu : (ch.length > 1 ? ch[1] : (!ch.length && un.length > 1 ? un[1] : null));
    } else if (forma === 'TUBO') {
      const a = ch.length ? ch : un;
      out.de = v.de != null ? v.de : (a.length ? a[0] : null);
      if (out.de == null && !a.length && solo != null) out.de = solo;   // "TUBO mm.50 SP.1": 50 è il diametro esterno
      out.di = v.di;
      out.lu = v.lu;
      if (a.length > 1) {
        // seconda misura: più piccola della prima = Ø interno, altrimenti è la lunghezza ("Ø60X1000")
        if (out.di == null && a[1] < a[0]) { out.di = a[1]; if (a.length > 2 && out.lu == null) out.lu = a[2]; }
        else if (out.lu == null) out.lu = a[1];
      }
      if (out.di == null && v.sp != null && out.de != null && out.de > 2 * v.sp) out.di = Math.round((out.de - 2 * v.sp) * 100) / 100;   // parete SP.1 su Ø50 → Ø interno 48
      if (out.di != null && out.de != null && out.di >= out.de) out.di = null;
    }
    // misure che non servono alla forma: restano vuote
    if (forma !== 'LASTRA') { out.sp = null; out.la = null; }
    if (forma !== 'TUBO') out.di = null;
    if (forma === 'LASTRA') { out.de = null; out.di = null; }

    out.resto = t.replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:\-–]+|[\s,;:\-–]+$/g, '').trim();
    return out;
  }

  /* Bozza di sfrido da una descrizione G7: si fissano le misure che non cambiano, quelle che cambiano restano vuote. */
  function bozza(descrizione, mats, ubicazione, forzata) {
    const L = leggi(descrizione, mats, forzata);
    const forma = L.forma || 'LASTRA';
    const b = {forma, formaLetta: !!L.forma, grado: L.grado, nome: L.resto || String(descrizione || '').trim(), sp: L.sp, la: null, lu: null, de: L.de, di: L.di, pz: 1, ub: ubicazione || '',
      origine: {la: L.la, lu: L.lu}};
    if (forma === 'LASTRA') { b.sp = L.sp; b.la = null; b.lu = null; } else { b.sp = null; }
    if (forma !== 'TUBO') b.di = null;
    return b;
  }

  /* misure che chi conta deve scrivere (le altre sono già fissate) */
  const daCambiare = forma => CAMBIA[forma] || [];

  /* Quota del costo G7: costo × misura sfrido / misura articolo (area per le lastre, lunghezza per tondi e tubi), × pezzi.
     Stessa formula della funzione nel database. null se manca il costo o la misura dell'articolo, o se lo sfrido è più grande. */
  function quota(costo, forma, origine, s, pezzi) {
    if (costo == null || !origine) return null;
    const ok = x => typeof x === 'number' && isFinite(x) && x > 0;
    let r;
    if (forma === 'LASTRA') { if (!ok(origine.la) || !ok(origine.lu) || !ok(s.la) || !ok(s.lu)) return null; r = (s.la * s.lu) / (origine.la * origine.lu); }
    else { if (!ok(origine.lu) || !ok(s.lu)) return null; r = s.lu / origine.lu; }
    if (r > 1) return null;
    return Math.round(costo * r * (pezzi || 1) * 1e4) / 1e4;
  }

  /* pezzi interi proposti: esistenza G7 − 1, mai sotto 0 (esistenza negativa → 0) */
  const pezziDefault = g7 => Math.floor(Math.max((Number(g7) || 0) - 1, 0));
  /* massimo di pezzi interi: l'esistenza G7 se positiva */
  const pezziMax = g7 => Math.floor(Math.max(Number(g7) || 0, 0));

  /* L'articolo è un semilavorato a pezzi? Allora il pulsante "Crea sfrido" va messo in evidenza. */
  const inEvidenza = r => /^SEMILAVORATO$/i.test(String(r.tp || '').trim()) && String(r.um || '').trim().toUpperCase() === 'PZ';

  const api = {leggi, bozza, quota, daCambiare, pezziDefault, pezziMax, inEvidenza, ETICHETTE, CAMBIA};
  root.InvSfrido = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* =====================================================================
 * Inventario — dove vengono salvati i dati.
 *
 * I dati stanno in Supabase: tabelle inventari, inventario_righe, inventario_segnalazioni
 * (vedi supabase/migrations/003_inventario.sql) e il file originale nello Storage.
 * I conteggi passano da una coda nel telefono e partono appena c'è rete.
 *
 * Stati di una riga: 'da' (da verificare) · 'ok' · 'diff' (diverso) · 'nt' (non trovato).
 * ===================================================================== */
(function (root) {
  'use strict';
  /* codice univoco (UUID) di un'operazione */
  const nuovoUuid = () => (root.crypto && crypto.randomUUID) ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });

  /* ------------------------------ Supabase ------------------------------ */
  /* Stati nel database: da_verificare / ok / diverso / non_trovato. Nell'app: da / ok / diff / nt. */
  const ST_DB = {da: 'da_verificare', ok: 'ok', diff: 'diverso', nt: 'non_trovato'};
  const ST_APP = {da_verificare: 'da', ok: 'ok', diverso: 'diff', non_trovato: 'nt'};
  /* COLONNE_BASE = quelle di prima della migrazione 009; COLONNE = con motivo_differenza e pezzi_tagliati (009).
     Se la 009 non è ancora stata eseguita nel database l'app lavora come prima (senza "Crea sfrido"). */
  const COLONNE_BASE = 'id, inventario_id, riga_excel, deposito, codice, descrizione, um, esistenza_g7, costo_un_g7, costo_un, valore_g7, ubicazione, tipo_articolo, ultima_data_acq, ultimo_fornitore, quantita_contata, stato, contato_da, contato_il, costo_corretto_da, costo_corretto_il, versione';
  const COLONNE_SFRIDI = COLONNE_BASE + ', motivo_differenza, pezzi_tagliati';
  const COLONNE_UM = COLONNE_SFRIDI + ', um_contata';      // con la migrazione 010 (unità di misura contata)
  const COLONNE_LOTTI = 'codice, forma, grado, descrizione, spessore, larghezza, diam_est, diam_int, lunghezza, pezzi, ubicazione, origine_riga_id, origine_codice, origine_deposito, costo_quota_g7, origine_creato_da, creato_il';
  const num = x => x == null ? null : Number(x);

  function supabaseStore(sb) {
    const BUCKET = 'inventari';
    const PAGINA = 1000;
    const fail = e => { if (e) throw e; };
    const daDb = r => {
      const cg = num(r.costo_un_g7), cu = num(r.costo_un);
      return {n: r.riga_excel, c: r.codice, d: r.descrizione, um: r.um, g7: Number(r.esistenza_g7), cg, v: num(r.valore_g7),
        cc: cu !== cg ? cu : null, cc_da: r.costo_corretto_da || '', cc_il: r.costo_corretto_il || '',
        ub: r.ubicazione, tp: r.tipo_articolo, da: r.ultima_data_acq || '', fo: r.ultimo_fornitore, dep: r.deposito,
        st: ST_APP[r.stato] || 'da', q: num(r.quantita_contata), by: r.contato_da || '', at: r.contato_il || '', ver: r.versione,
        rid: r.id, mt: r.motivo_differenza || '', pt: num(r.pezzi_tagliati), uc: r.um_contata || ''};
    };
    /* uno sfrido creato dall'inventario (riga della tabella lotti) → forma usata dall'app (f, g, sp, la, de, di, lu come nel magazzino sfridi) */
    const sfridoDaDb = r => ({cod: r.codice, f: r.forma, g: r.grado, nome: r.descrizione, sp: num(r.spessore), la: num(r.larghezza), de: num(r.diam_est), di: num(r.diam_int), lu: num(r.lunghezza),
      pz: r.pezzi, ub: r.ubicazione || '', rid: r.origine_riga_id, oc: r.origine_codice || '', od: r.origine_deposito || '', q: num(r.costo_quota_g7), by: r.origine_creato_da || '', at: r.creato_il || ''});
    const aDb = (id, r) => ({inventario_id: id, riga_excel: r.n, deposito: r.dep, codice: r.c, descrizione: r.d, um: r.um, esistenza_g7: r.g7,
      costo_un_g7: r.cg, costo_un: r.cg, valore_g7: r.v, ubicazione: r.ub, tipo_articolo: r.tp, ultima_data_acq: r.da || null, ultimo_fornitore: r.fo});
    const sessione = r => ({id: r.id, nome_file: r.nome_file, creato_da: r.creato_da_nome, creato_il: r.creato_il, stato: r.stato, n_righe: r.n_righe,
      contate: r.contate ?? 0, chiuso_il: r.chiuso_il, chiuso_da: r.chiuso_da_nome, riepilogo: r.riepilogo, file_originale: r.file_originale});

    let conSfridi = true;    // false se nel database manca la migrazione 009
    let conUm = true;        // false se nel database manca la migrazione 010
    async function tutte(id) {
      const out = [];
      for (let from = 0; ; from += PAGINA) {
        let {data, error} = await sb.from('inventario_righe').select(conSfridi ? (conUm ? COLONNE_UM : COLONNE_SFRIDI) : COLONNE_BASE).eq('inventario_id', id).order('riga_excel').range(from, from + PAGINA - 1);
        if (error && /motivo_differenza|pezzi_tagliati|um_contata|does not exist|schema cache/i.test(String(error.message || ''))) {
          // database senza la 010 (e poi senza la 009): si riparte con le colonne di prima
          if (conUm) conUm = false; else if (conSfridi) conSfridi = false; else fail(error);
          out.length = 0; from = -PAGINA; continue;
        }
        fail(error);
        out.push(...data); if (data.length < PAGINA) return out.map(daDb);
      }
    }
    async function sfridiCreati(id) {
      if (!conSfridi) return [];
      const out = [];
      for (let from = 0; ; from += PAGINA) {
        const {data, error} = await sb.from('lotti').select(COLONNE_LOTTI).eq('origine_inventario_id', id).eq('origine_tipo', 'inventario').order('codice').range(from, from + PAGINA - 1);
        if (error) { if (/origine_|does not exist|schema cache/i.test(String(error.message || ''))) { conSfridi = false; return []; } throw error; }
        out.push(...data); if (data.length < PAGINA) return out.map(sfridoDaDb);
      }
    }

    /* ---- coda dei conteggi: ogni conteggio va prima qui (nel telefono) e parte appena c'è rete ---- */
    let uid = null, chiave = null, inVolo = false, timer = 0, ascolti = [], ascoltiOp = [], ultimoErrore = '';
    const leggiCoda = () => { try { return JSON.parse(localStorage.getItem(chiave) || '[]'); } catch (e) { return []; } };
    const scriviCoda = c => { try { localStorage.setItem(chiave, JSON.stringify(c)); } catch (e) { /* memoria piena: resta in RAM nel giro corrente */ } };
    const avvisa = () => { const n = leggiCoda().length; ascolti.forEach(f => f({inAttesa: n, offline: typeof navigator !== 'undefined' && navigator.onLine === false, errore: ultimoErrore})); };
    // errore di rete (nessuna risposta dal server) → si riprova; errore del server (permessi, regole) → si scarta e si segnala
    const erroreDiRete = e => !e || (!e.code && !e.status) || /fetch|network|failed to|load failed/i.test(String(e.message || ''));
    async function svuota() {
      if (inVolo || !chiave) return; inVolo = true;
      try {
        for (;;) {
          const c = leggiCoda(); if (!c.length) break;
          const x = c[0];
          let error;
          if (x.op === 'sfridi') ({error} = await sb.rpc('crea_sfridi_da_inventario', {p_riga_id: x.rid, p_pezzi_interi: x.interi, p_sfridi: x.sfridi, p_op: x.opId}));
          else if (x.op === 'annulla') ({error} = await sb.rpc('annulla_sfridi_da_inventario', {p_riga_id: x.rid, p_op: x.opId}));
          else ({error} = await sb.from('inventario_righe').update(Object.assign({stato: ST_DB[x.patch.st], quantita_contata: x.patch.q, contato_da: x.patch.by, contato_il: x.patch.at || null}, conUm ? {um_contata: x.patch.uc || null} : {}))
            .eq('inventario_id', x.id).eq('riga_excel', x.n));
          if (error && erroreDiRete(error)) break;
          if (error) ultimoErrore = x.op ? `L'operazione sugli sfridi di ${x.cod || 'una riga'} non è stata accettata: ${error.message}` : `Un conteggio non è stato accettato (${x.n}): ${error.message}`;
          else ultimoErrore = '';
          const c2 = leggiCoda(); // se nel frattempo lo stesso articolo è stato ricontato, resta in coda la versione nuova
          scriviCoda(c2.filter(y => !(y.id === x.id && y.n === x.n && y.t === x.t)));
          if (x.op) ascoltiOp.forEach(f => { try { f({id: x.id, n: x.n, op: x.op, errore: error ? String(error.message || 'errore') : ''}); } catch (e) { /* chi ascolta non deve fermare la coda */ } });
        }
      } catch (e) { /* si riprova */ }
      inVolo = false; avvisa();
      clearTimeout(timer); if (leggiCoda().length) timer = setTimeout(svuota, 8000);
    }
    const quandoTornaRete = () => svuota();
    if (typeof addEventListener === 'function') { addEventListener('online', () => { quandoTornaRete(); avvisa(); }); addEventListener('offline', avvisa); }

    return {
      nome: 'supabase',
      /* imposta la coda dell'utente corrente */
      usaCoda(userId) { uid = userId; chiave = 'inventario-coda-' + userId; svuota(); },
      /* chiamata quando un'operazione "sfridi" della coda è arrivata al database (o è stata rifiutata): serve a ricaricare gli sfridi */
      dopoOperazione(f) { ascoltiOp.push(f); return () => { ascoltiOp = ascoltiOp.filter(x => x !== f); }; },
      get conSfridi() { return conSfridi; },
      get conUm() { return conUm && conSfridi; },
      ascolta(f) { ascolti.push(f); f({inAttesa: chiave ? leggiCoda().length : 0, offline: false, errore: ''}); return () => { ascolti = ascolti.filter(x => x !== f); }; },
      inAttesa: () => chiave ? leggiCoda().length : 0,
      /* conteggi non ancora inviati di una sessione (da sovrapporre a quello che arriva dal server) */
      codaDi: id => chiave ? leggiCoda().filter(x => x.id === id) : [],
      svuota,
      async elenco() {
        const {data, error} = await sb.from('inventari_conteggio').select('*').order('creato_il', {ascending: false}); fail(error);
        return data.map(sessione);
      },
      async crea(meta, righe, buf, chi, avanzamento) {
        const nuovoId = (root.crypto && crypto.randomUUID) ? crypto.randomUUID() : null;
        const rec = {nome: meta.nome_file, nome_file: meta.nome_file, creato_da_nome: meta.creato_da, n_righe: righe.length, riepilogo: meta.riepilogo || null};
        if (nuovoId) { rec.id = nuovoId; rec.file_originale = nuovoId + '.xlsx'; }
        const {data, error} = await sb.from('inventari').insert(rec).select().single(); fail(error);
        const sid = data.id;
        try {
          const {error: e3} = await sb.storage.from(BUCKET).upload(sid + '.xlsx', buf, {contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); fail(e3);
          if (!nuovoId) { const {error: e4} = await sb.from('inventari').update({file_originale: sid + '.xlsx'}).eq('id', sid); fail(e4); }
          for (let i = 0; i < righe.length; i += 1000) {
            const {error: e2} = await sb.from('inventario_righe').insert(righe.slice(i, i + 1000).map(r => aDb(sid, r))); fail(e2);
            if (avanzamento) avanzamento(Math.min(i + 1000, righe.length), righe.length);
          }
        } catch (e) { await sb.from('inventari').delete().eq('id', sid); await sb.storage.from(BUCKET).remove([sid + '.xlsx']); throw e; }
        return sid;
      },
      righe: id => tutte(id),
      /* il conteggio entra nella coda e parte subito se c'è rete; non aspetta la risposta del server */
      async conta(id, n, patch) {
        if (!chiave) throw new Error('Accesso non pronto: ricarica la pagina.');
        const t = Date.now() + Math.random();
        const c = leggiCoda().filter(x => !(x.id === id && x.n === n && !x.inVolo)); // l'ultimo conteggio dello stesso articolo vince
        c.push({id, n, patch, t}); scriviCoda(c); avvisa(); svuota();
        return null;
      },
      sfridi: id => sfridiCreati(id),
      /* "Crea sfrido": come un conteggio, passa dalla coda del telefono (parte da sola appena c'è rete) ed è UNA sola voce.
         patch = come cambia la riga (st, q, by, at, mt, pt); sfridi = elenco da creare; cod = codice articolo (per i messaggi).
         opId identifica l'operazione: se parte due volte il database non la rifà. L'ultima operazione sulla stessa riga sostituisce le precedenti. */
      async creaSfridi(id, n, rid, cod, interi, sfridi, patch) {
        if (!chiave) throw new Error('Accesso non pronto: ricarica la pagina.');
        const t = Date.now() + Math.random();
        const c = leggiCoda().filter(x => !(x.id === id && x.n === n));
        c.push({id, n, rid, cod, op: 'sfridi', opId: nuovoUuid(), interi, sfridi, patch, t}); scriviCoda(c); avvisa(); svuota();
      },
      async annullaSfridi(id, n, rid, cod, patch) {
        if (!chiave) throw new Error('Accesso non pronto: ricarica la pagina.');
        const t = Date.now() + Math.random();
        const c = leggiCoda().filter(x => !(x.id === id && x.n === n));
        c.push({id, n, rid, cod, op: 'annulla', opId: nuovoUuid(), patch, t}); scriviCoda(c); avvisa(); svuota();
      },
      /* aggiornamento in tempo reale: le modifiche fatte da altri dispositivi arrivano da sole (serve 006_ping_e_tempo_reale.sql) */
      ascoltaSessione(id, cb) {
        const ch = sb.channel('inventario-' + id)
          .on('postgres_changes', {event: 'UPDATE', schema: 'public', table: 'inventario_righe', filter: 'inventario_id=eq.' + id}, p => cb.riga && cb.riga(daDb(p.new)))
          .on('postgres_changes', {event: 'UPDATE', schema: 'public', table: 'inventari', filter: 'id=eq.' + id}, p => cb.sessione && cb.sessione(p.new))
          .subscribe(stato => cb.stato && cb.stato(stato));
        return () => { try { sb.removeChannel(ch); } catch (e) { /* già chiuso */ } };
      },
      /* correzione costo: solo responsabile, controllata dal database; serve la rete (non va in coda) */
      async cambiaCosto(id, n, cc, chi) {
        const {data, error} = await sb.rpc('cambia_costo', {p_inventario: id, p_riga_excel: n, p_costo: cc}); fail(error);
        const r = daDb(data); return {cc: r.cc, cc_da: r.cc_da, cc_il: r.cc_il};
      },
      async segnalazioni(id) {
        const {data, error} = await sb.from('inventario_segnalazioni').select('*').eq('inventario_id', id).order('creato_il'); fail(error);
        return data.map(r => ({id: r.id, sid: id, c: r.codice, d: r.descrizione, q: r.quantita == null ? null : Number(r.quantita), um: r.um, dep: r.deposito, nota: r.nota, by: r.segnalato_da, at: r.creato_il}));
      },
      async aggiungiSegn(id, s) {
        const {data, error} = await sb.from('inventario_segnalazioni').insert({inventario_id: id, codice: s.c, descrizione: s.d, quantita: s.q, um: s.um, deposito: s.dep, nota: s.nota, segnalato_da: s.by}).select().single(); fail(error);
        return {id: data.id, sid: id, ...s, at: data.creato_il};
      },
      async chiudi(id, chi) {
        await svuota();
        if (leggiCoda().some(x => x.id === id)) throw new Error('Ci sono conteggi non ancora inviati: aspetta che l\'indicatore dica “Tutto salvato” e riprova.');
        const {data, error} = await sb.from('inventari').update({stato: 'chiuso', chiuso_il: new Date().toISOString(), chiuso_da_nome: chi}).eq('id', id).select().single(); fail(error);
        return sessione(data);
      },
      /* copia di sicurezza (xlsx) nell'archivio */
      async salvaCopia(id, blob, nome) {
        const {error} = await sb.storage.from(BUCKET).upload(`${id}_${nome}`, blob, {upsert: true, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); fail(error);
      },
      async file(id) {
        const {data, error} = await sb.storage.from(BUCKET).download(id + '.xlsx'); fail(error);
        return data.arrayBuffer();
      },
      async elimina(id) {
        const {data: l} = await sb.storage.from(BUCKET).list('', {search: id});
        await sb.storage.from(BUCKET).remove((l || []).map(f => f.name).filter(n => n.startsWith(id)).concat([id + '.xlsx']));
        const {error} = await sb.from('inventari').delete().eq('id', id); fail(error);
        if (chiave) scriviCoda(leggiCoda().filter(x => x.id !== id));
      },
    };
  }

  root.InvStore = {supabase: supabaseStore};
})(window);

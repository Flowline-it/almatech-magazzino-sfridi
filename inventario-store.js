/* =====================================================================
 * Inventario — dove vengono salvati i dati.
 *
 * Due versioni con le stesse funzioni, così il resto dell'app non sa quale usa:
 *  - demo:     archivio del browser (IndexedDB), solo su questo dispositivo.
 *              Non usiamo localStorage perché 12.000 righe non ci stanno.
 *  - supabase: database (tabelle inventari, inventario_righe, inventario_segnalazioni,
 *              vedi supabase/migrations/003_inventario.sql) e il file originale nello Storage.
 *              I conteggi passano da una coda nel telefono e partono appena c'è rete.
 *
 * Stati di una riga: 'da' (da verificare) · 'ok' · 'diff' (diverso) · 'nt' (non trovato).
 * ===================================================================== */
(function (root) {
  'use strict';
  const uid = () => (root.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  /* ------------------------------ demo (IndexedDB) ------------------------------ */
  function demoStore() {
    const DBN = 'almatech-inventario-demo-v1';
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((ok, ko) => {
      if (!root.indexedDB) return ko(new Error('Questo browser non permette di salvare i dati dell\'inventario (archivio non disponibile).'));
      const rq = indexedDB.open(DBN, 1);
      rq.onupgradeneeded = () => {
        const d = rq.result;
        d.createObjectStore('sessioni', {keyPath: 'id'});
        d.createObjectStore('righe', {keyPath: ['sid', 'n']}).createIndex('sid', 'sid');
        d.createObjectStore('file');
        d.createObjectStore('segn', {keyPath: 'id'}).createIndex('sid', 'sid');
      };
      rq.onsuccess = () => ok(rq.result); rq.onerror = () => ko(rq.error);
    }));
    const req = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const fine = t => new Promise((ok, ko) => { t.oncomplete = ok; t.onerror = () => ko(t.error); t.onabort = () => ko(t.error); });
    const tx = async (stores, mode = 'readonly') => (await open()).transaction(stores, mode);

    return {
      nome: 'demo',
      async elenco() {
        const t = await tx(['sessioni']); const l = await req(t.objectStore('sessioni').getAll());
        return l.sort((a, b) => b.creato_il.localeCompare(a.creato_il));
      },
      async crea(meta, righe, buf) {
        const id = uid();
        const t = await tx(['sessioni', 'righe', 'file'], 'readwrite');
        t.objectStore('sessioni').put({id, ...meta, stato: 'aperto', creato_il: new Date().toISOString(), n_righe: righe.length, contate: 0});
        const rs = t.objectStore('righe');
        for (const r of righe) rs.put({sid: id, ...r, st: 'da', q: null, by: '', at: ''});
        t.objectStore('file').put(buf, id);
        await fine(t); return id;
      },
      async righe(id) {
        const t = await tx(['righe']); return req(t.objectStore('righe').index('sid').getAll(id));
      },
      /* salva il conteggio di una riga; restituisce com'era prima (per avvisare) */
      async conta(id, n, patch) {
        const t = await tx(['righe', 'sessioni'], 'readwrite');
        const rs = t.objectStore('righe'), ss = t.objectStore('sessioni');
        const s = await req(ss.get(id)); if (!s || s.stato !== 'aperto') { t.abort(); throw new Error('Inventario chiuso: non si può più modificare.'); }
        const prima = await req(rs.get([id, n]));
        const dopo = {...prima, ...patch}; rs.put(dopo);
        s.contate = (s.contate || 0) + ((dopo.st !== 'da' ? 1 : 0) - (prima.st !== 'da' ? 1 : 0)); ss.put(s);
        await fine(t); return prima;
      },
      /* correzione costo (cc = null → torna il costo di G7). Solo responsabile: controllo fatto dall'app */
      async cambiaCosto(id, n, cc, chi) {
        const t = await tx(['righe', 'sessioni'], 'readwrite');
        const s = await req(t.objectStore('sessioni').get(id)); if (!s || s.stato !== 'aperto') { t.abort(); throw new Error('Inventario chiuso: non si può più modificare.'); }
        const rs = t.objectStore('righe'), r = await req(rs.get([id, n]));
        const patch = cc == null ? {cc: null, cc_da: '', cc_il: ''} : {cc, cc_da: chi, cc_il: new Date().toISOString()};
        rs.put({...r, ...patch}); await fine(t); return patch;
      },
      async modificate() { return []; }, // un solo dispositivo: nessuno cambia i dati da fuori
      async segnalazioni(id) { const t = await tx(['segn']); return req(t.objectStore('segn').index('sid').getAll(id)); },
      async aggiungiSegn(id, s) {
        const t = await tx(['segn', 'sessioni'], 'readwrite');
        const x = await req(t.objectStore('sessioni').get(id)); if (!x || x.stato !== 'aperto') { t.abort(); throw new Error('Inventario chiuso: non si può più modificare.'); }
        const r = {id: uid(), sid: id, ...s, at: new Date().toISOString()}; t.objectStore('segn').put(r); await fine(t); return r;
      },
      async chiudi(id, chi) {
        const t = await tx(['sessioni'], 'readwrite'); const st = t.objectStore('sessioni');
        const s = await req(st.get(id)); if (s.stato === 'chiuso') return s;
        s.stato = 'chiuso'; s.chiuso_il = new Date().toISOString(); s.chiuso_da = chi; st.put(s); await fine(t); return s;
      },
      async file(id) { const t = await tx(['file']); return req(t.objectStore('file').get(id)); },
      async elimina(id) {
        const t = await tx(['sessioni', 'righe', 'file', 'segn'], 'readwrite');
        t.objectStore('sessioni').delete(id); t.objectStore('file').delete(id);
        for (const [nome, st] of [['righe', t.objectStore('righe')], ['segn', t.objectStore('segn')]]) {
          const keys = await req(st.index('sid').getAllKeys(id)); keys.forEach(k => st.delete(k));
        }
        await fine(t);
      },
    };
  }

  /* ------------------------------ Supabase ------------------------------ */
  /* Stati nel database: da_verificare / ok / diverso / non_trovato. Nell'app: da / ok / diff / nt. */
  const ST_DB = {da: 'da_verificare', ok: 'ok', diff: 'diverso', nt: 'non_trovato'};
  const ST_APP = {da_verificare: 'da', ok: 'ok', diverso: 'diff', non_trovato: 'nt'};
  const COLONNE = 'id, inventario_id, riga_excel, deposito, codice, descrizione, um, esistenza_g7, costo_un_g7, costo_un, valore_g7, ubicazione, tipo_articolo, ultima_data_acq, ultimo_fornitore, quantita_contata, stato, contato_da, contato_il, costo_corretto_da, costo_corretto_il, versione';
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
        st: ST_APP[r.stato] || 'da', q: num(r.quantita_contata), by: r.contato_da || '', at: r.contato_il || '', ver: r.versione};
    };
    const aDb = (id, r) => ({inventario_id: id, riga_excel: r.n, deposito: r.dep, codice: r.c, descrizione: r.d, um: r.um, esistenza_g7: r.g7,
      costo_un_g7: r.cg, costo_un: r.cg, valore_g7: r.v, ubicazione: r.ub, tipo_articolo: r.tp, ultima_data_acq: r.da || null, ultimo_fornitore: r.fo});
    const sessione = r => ({id: r.id, nome_file: r.nome_file, creato_da: r.creato_da_nome, creato_il: r.creato_il, stato: r.stato, n_righe: r.n_righe,
      contate: r.contate ?? 0, chiuso_il: r.chiuso_il, chiuso_da: r.chiuso_da_nome, riepilogo: r.riepilogo, file_originale: r.file_originale});

    async function tutte(id) {
      const out = [];
      for (let from = 0; ; from += PAGINA) {
        const {data, error} = await sb.from('inventario_righe').select(COLONNE).eq('inventario_id', id).order('riga_excel').range(from, from + PAGINA - 1); fail(error);
        out.push(...data); if (data.length < PAGINA) return out.map(daDb);
      }
    }

    /* ---- coda dei conteggi: ogni conteggio va prima qui (nel telefono) e parte appena c'è rete ---- */
    let uid = null, chiave = null, inVolo = false, timer = 0, ascolti = [], ultimoErrore = '';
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
          const {error} = await sb.from('inventario_righe').update({stato: ST_DB[x.patch.st], quantita_contata: x.patch.q, contato_da: x.patch.by, contato_il: x.patch.at || null})
            .eq('inventario_id', x.id).eq('riga_excel', x.n);
          if (error && erroreDiRete(error)) break;
          if (error) ultimoErrore = `Un conteggio non è stato accettato (${x.n}): ${error.message}`;
          else ultimoErrore = '';
          const c2 = leggiCoda(); // se nel frattempo lo stesso articolo è stato ricontato, resta in coda la versione nuova
          scriviCoda(c2.filter(y => !(y.id === x.id && y.n === x.n && y.t === x.t)));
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
      async modificate() { return []; }, // una persona sola: niente aggiornamenti in tempo reale (la colonna "versione" li renderà possibili)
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

  root.InvStore = {demo: demoStore, supabase: supabaseStore};
})(window);

/* Prova della coda dei conteggi (modalità Supabase) con un "finto" Supabase:
 * rete assente → i conteggi restano in coda; rete di ritorno → partono; errori del server → scartati e segnalati.
 * Uso:  node tools/test_inventario_coda.js */
'use strict';
const assert = require('assert');
global.window = global; global.localStorage = (() => { let m = {}; return {getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }}; })();
Object.defineProperty(global, 'navigator', {value: {onLine: true}, configurable: true}); global.addEventListener = () => {};
require('../inventario-store.js');
let rete = true, rifiuta = false; const inviati = [];
const chiamate = [];   // rpc ricevute dal "finto" database
const sb = {rpc: async (nome, args) => {
  if (!rete) return {error: {message: 'TypeError: Failed to fetch'}};
  if (rifiuta) return {error: {code: 'P0001', message: 'Non posso annullare: uno sfrido è già prelevato'}};
  chiamate.push({nome, args}); return {data: {}, error: null}; },
  from: () => ({update: patch => ({eq: (a, id) => ({eq: async (b, n) => {
  if (!rete) return {error: {message: 'TypeError: Failed to fetch'}};
  if (rifiuta) return {error: {code: '42501', message: 'permesso negato'}};
  inviati.push({id, n, patch}); return {error: null}; }})})})};
(async () => {
  const st = window.InvStore.supabase(sb); const stati = [];
  st.usaCoda('u1'); st.ascolta(x => stati.push(x));
  const patch = (q, st2 = 'diff') => ({st: st2, q, by: 'Mario', at: '2026-12-22T08:00:00Z'});
  rete = false; global.navigator.onLine = false;
  await st.conta('S1', 3, patch(5)); await st.conta('S1', 4, patch(0, 'nt')); await st.conta('S1', 3, patch(6)); // lo stesso articolo ricontato: vale l'ultimo
  await new Promise(r => setTimeout(r, 50));
  assert.strictEqual(st.inAttesa(), 2, 'senza rete restano 2 conteggi in coda'); assert.strictEqual(inviati.length, 0);
  assert.strictEqual(st.codaDi('S1').find(x => x.n === 3).patch.q, 6);
  // "chiudo la pagina e la riapro": una nuova istanza ritrova la coda
  const st2 = window.InvStore.supabase(sb); rete = true; global.navigator.onLine = true; st2.usaCoda('u1');
  await new Promise(r => setTimeout(r, 100));
  assert.strictEqual(st2.inAttesa(), 0, 'tornata la rete la coda si svuota'); assert.strictEqual(inviati.length, 2);
  assert.deepStrictEqual(inviati.map(x => [x.n, x.patch.stato, x.patch.quantita_contata]).sort((a, b) => a[0] - b[0]), [[3, 'diverso', 6], [4, 'non_trovato', 0]]);
  // errore del server: si scarta e si segnala, non blocca la coda
  rifiuta = true; let err = ''; st2.ascolta(x => { if (x.errore) err = x.errore; });
  await st2.conta('S1', 9, patch(1)); await new Promise(r => setTimeout(r, 50));
  assert.strictEqual(st2.inAttesa(), 0); assert.ok(/non è stato accettato/.test(err), err);
  // chiusura con conteggi in attesa: rifiutata
  rifiuta = false; rete = false; await st2.conta('S1', 10, patch(2));
  await assert.rejects(st2.chiudi('S1', 'Resp'), /non ancora inviati/);
  console.log('OK: coda dei conteggi verificata');

  // ---- "Crea sfrido" in coda: UNA voce, conta nell'indicatore, parte al ritorno della rete, senza doppioni ----
  const st3 = window.InvStore.supabase(sb); st3.usaCoda('u3'); rifiuta = false; rete = false; global.navigator.onLine = false; chiamate.length = 0;
  const fatte = []; st3.dopoOperazione(x => fatte.push(x));
  await st3.conta('S2', 1, patch(5));                                                    // un conteggio normale
  await st3.creaSfridi('S2', 7, 700, 'LAST1', 0, [{forma: 'LASTRA', grado: 'PP', spessore: 10, larghezza: 500, lunghezza: 1000}], {st: 'nt', q: 0, by: 'Mario', at: '2026-12-22T08:00:00Z', mt: 'sfrido', pt: 1});
  await new Promise(r => setTimeout(r, 50));
  assert.strictEqual(st3.inAttesa(), 2, 'senza rete: il conteggio e "Crea sfrido" sono 2 voci in coda (uno sfrido = una sola voce)');
  assert.strictEqual(chiamate.length, 0, 'senza rete non parte niente');
  const voce = st3.codaDi('S2').find(x => x.op === 'sfridi');
  assert.strictEqual(voce.patch.mt, 'sfrido'); assert.strictEqual(voce.rid, 700); assert.ok(/^[0-9a-f-]{36}$/.test(voce.opId), 'ha un codice operazione');
  // ricarico la pagina (nuova istanza) e torna la rete: parte UNA volta sola
  const st4 = window.InvStore.supabase(sb); rete = true; global.navigator.onLine = true; st4.usaCoda('u3'); st4.usaCoda('u3');   // anche se "ritorna la rete" due volte
  await new Promise(r => setTimeout(r, 150));
  assert.strictEqual(st4.inAttesa(), 0, 'tornata la rete la coda si svuota');
  assert.strictEqual(chiamate.filter(c => c.nome === 'crea_sfridi_da_inventario').length, 1, 'nessun doppione');
  const c1 = chiamate.find(c => c.nome === 'crea_sfridi_da_inventario');
  assert.deepStrictEqual([c1.args.p_riga_id, c1.args.p_pezzi_interi, c1.args.p_op], [700, 0, voce.opId]); assert.strictEqual(c1.args.p_sfridi.length, 1);
  // la rete cade A META': la voce resta, e quando riparte ha lo STESSO codice operazione (il database non la rifà)
  chiamate.length = 0; rete = false; global.navigator.onLine = false;
  await st4.creaSfridi('S2', 8, 800, 'LAST2', 1, [], {st: 'diff', q: 1, by: 'Mario', at: '', mt: 'sfrido', pt: 1}); await new Promise(r => setTimeout(r, 50));
  const op8 = st4.codaDi('S2')[0].opId; rete = true; global.navigator.onLine = true; await st4.svuota(); await new Promise(r => setTimeout(r, 50));
  assert.deepStrictEqual(chiamate.map(c => [c.nome, c.args.p_riga_id, c.args.p_op]), [['crea_sfridi_da_inventario', 800, op8]]);
  // una nuova operazione sulla stessa riga sostituisce quella ancora in coda (vale l'ultima)
  chiamate.length = 0; rete = false; global.navigator.onLine = false;
  await st4.creaSfridi('S2', 9, 900, 'A', 0, [], {st: 'nt', q: 0, by: 'M', at: '', mt: 'sfrido', pt: 1}); await st4.annullaSfridi('S2', 9, 900, 'A', {st: 'da', q: null, by: '', at: '', mt: '', pt: null});
  assert.strictEqual(st4.inAttesa(), 1); assert.strictEqual(st4.codaDi('S2')[0].op, 'annulla');
  rete = true; global.navigator.onLine = true; await st4.svuota(); await new Promise(r => setTimeout(r, 50));
  assert.deepStrictEqual(chiamate.map(c => c.nome), ['annulla_sfridi_da_inventario']);
  // rifiutata dal database (es. sfrido già prelevato): si scarta, si segnala a chi ascolta e non blocca la coda
  rifiuta = true; fatte.length = 0; st4.dopoOperazione(x => fatte.push(x)); let msg = ''; st4.ascolta(x => { if (x.errore) msg = x.errore; });
  await st4.annullaSfridi('S2', 10, 1000, 'LAST9', {st: 'da', q: null, by: '', at: '', mt: '', pt: null}); await new Promise(r => setTimeout(r, 80));
  assert.strictEqual(st4.inAttesa(), 0); assert.ok(/LAST9.*non è stata accettata.*già prelevato/.test(msg), msg);
  assert.ok(fatte.some(x => x.n === 10 && x.errore), 'chi ascolta viene avvisato del rifiuto, per rimettere a posto la riga');
  console.log('OK: "Crea sfrido" in coda (una voce, nessun doppione, riparte con lo stesso codice)');
  process.exit(0);
})().catch(e => { console.error('ERRORE', e); process.exit(1); });

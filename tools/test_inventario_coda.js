/* Prova della coda dei conteggi (modalità Supabase) con un "finto" Supabase:
 * rete assente → i conteggi restano in coda; rete di ritorno → partono; errori del server → scartati e segnalati.
 * Uso:  node tools/test_inventario_coda.js */
'use strict';
const assert = require('assert');
global.window = global; global.localStorage = (() => { let m = {}; return {getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }}; })();
Object.defineProperty(global, 'navigator', {value: {onLine: true}, configurable: true}); global.addEventListener = () => {};
require('../inventario-store.js');
let rete = true, rifiuta = false; const inviati = [];
const sb = {from: () => ({update: patch => ({eq: (a, id) => ({eq: async (b, n) => {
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
  process.exit(0);
})().catch(e => { console.error('ERRORE', e); process.exit(1); });

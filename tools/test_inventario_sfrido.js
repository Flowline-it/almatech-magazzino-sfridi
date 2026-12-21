/* Prova automatica del lettore di misure per "Crea sfrido" (inventario-sfrido.js).
 * Uso:  node tools/test_inventario_sfrido.js
 *
 * Le descrizioni qui sotto sono di due tipi: costruite sui formati che Almatech usa ("10X1000X2000", "Ø60", "D.60",
 * "DIAM.15", "L.1000", "60x40"...) con materiali e misure di fantasia, e (nel gruppo "dal file G7 del 18/12/2026") descrizioni
 * di articoli SEMILAVORATI prese dal file vero, senza codici, prezzi, giacenze né fornitori (il file sta solo in dati-locali/). Quando c'è il file vero in dati-locali/ si può controllare con:
 *   node tools/test_inventario_sfrido.js dati-locali/elenco_codici_18_12_2026.xlsx   (serve jszip, come le altre prove)
 */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const S = require(path.join(__dirname, '..', 'inventario-sfrido.js'));
const mats = JSON.parse(fs.readFileSync(path.join(__dirname, 'dati', 'materiali.json'), 'utf8')).map(m => ({g: m[0], d: m[2]}));

// [descrizione, atteso]  (campi non indicati = null/non controllati)
const casi = [
  // dal file G7 del 18/12/2026 (solo la descrizione dell'articolo)
  ['LASTRA IN GM 203-1 (GPO3) BIANCO mm.6x1220x2440', {forma: 'LASTRA', sp: 6, la: 1220, lu: 2440}],
  ['LISTA IN OTTONE mm.15',                         {forma: 'LASTRA', sp: 15, la: null, lu: null}],
  ['BARRA TONDA IN PE NERO DIAM.80mm',              {forma: 'TONDO', de: 80, lu: null}],
  ['DISCO IN POM NERO DIAM.200 mm. L.40 mm. (TOLL. -0)', {forma: 'TONDO', grado: 'POM-C', de: 200, lu: 40}],
  ['Barra tonda ∅25 - PVC Rosso',                   {forma: 'TONDO', de: 25, lu: null}],
  ['BARRA FORATA IN PEEK mm.132x105 L.150',         {forma: 'TUBO', de: 132, di: 105, lu: 150}],
  ['BARRA FORATA IN PEEK mm.50x30',                 {forma: 'TUBO', de: 50, di: 30, lu: null}],
  ['MANICOTTO IN PTFE+CG (25%) mm.132x110x150',     {forma: 'TUBO', de: 132, di: 110, lu: 150}],
  ['MANICOTTI IN PTFE+5%VETRO+5%MOS2 mm.120x80 H.150', {forma: 'TUBO', de: 120, di: 80, lu: 150}],
  ['TUBO mm.50 SP.1 L.204 mm. - CARBONIO',          {forma: 'TUBO', de: 50, di: 48, lu: 204}],
  ['BOCCOLA DIAM.48x40 L.29,5 mm. - ALLUMINIO + ANODIZZAZIONE', {forma: 'TUBO', de: 48, di: 40, lu: 29.5}],
  ['BARRA QUADRA IN ALLUMINIO mm.50x50',            {forma: null}],   // la quadra non c'è nel magazzino sfridi: la forma la sceglie chi conta
  // lastre
  ['LASTRA PP 10X1000X2000',                       {forma: 'LASTRA', grado: 'PP', sp: 10, la: 1000, lu: 2000, resto: 'LASTRA PP'}],
  ['LASTRA IN POM-C NERO 20 x 500 x 1000 MM',      {forma: 'LASTRA', grado: 'POM-C', sp: 20, la: 500, lu: 1000}],
  ['PIASTRA PA6 0,5X1000X2000',                    {forma: 'LASTRA', grado: 'PA6', sp: 0.5, la: 1000, lu: 2000}],
  ['LASTRA PE 500 SP.15 1000X2000',                {forma: 'LASTRA', grado: 'PE 500', sp: 15, la: 1000, lu: 2000}],
  ['LASTRA PTFE SPESSORE 5 1000X1000',             {forma: 'LASTRA', grado: 'PTFE', sp: 5, la: 1000, lu: 1000}],
  ['LASTRA PVC 10X1220',                           {forma: 'LASTRA', grado: 'PVC', sp: 10, la: 1220, lu: null}],
  ['LASTRA PMMA 8×610×1220',                       {forma: 'LASTRA', grado: 'PMMA', sp: 8, la: 610, lu: 1220}],
  ['LASTRA PP 10X1.000X2.000',                     {forma: 'LASTRA', sp: 10, la: 1000, lu: 2000}],
  ['LASTRA PET 15*1000*2000',                      {forma: 'LASTRA', grado: 'PET', sp: 15, la: 1000, lu: 2000}],
  ['LASTRA POM-H SP.12 LARG.300 L.600',            {forma: 'LASTRA', grado: 'POM-H', sp: 12, la: 300, lu: 600}],
  ['10X1000X2000 PEEK',                            {forma: 'LASTRA', grado: 'PEEK', sp: 10, la: 1000, lu: 2000}],   // senza la parola "lastra": la dicono le tre misure
  // tondi
  ['BARRA TONDA IN PA66+GF30 DIAM.15',             {forma: 'TONDO', grado: 'PA66+GF30', de: 15, lu: null, resto: 'BARRA TONDA IN PA66+GF30'}],
  ['TONDO POM-C Ø60 L.1000',                       {forma: 'TONDO', grado: 'POM-C', de: 60, lu: 1000}],
  ['TONDO PTFE D.60',                              {forma: 'TONDO', grado: 'PTFE', de: 60, lu: null}],
  ['BARRA TONDA PE 500 D60 L=500',                 {forma: 'TONDO', grado: 'PE 500', de: 60, lu: 500}],
  ['TONDO PA6 Ø 25 x 1000',                        {forma: 'TONDO', grado: 'PA6', de: 25, lu: 1000}],
  ['ALBERO PEEK Ø25X1000',                         {forma: 'TONDO', grado: 'PEEK', de: 25, lu: 1000}],
  ['TONDO PP DIAMETRO 80,5 LUNG.1500',             {forma: 'TONDO', grado: 'PP', de: 80.5, lu: 1500}],
  ['TONDO PP D.60 L.3 MT',                         {forma: 'TONDO', de: 60, lu: 3000}],
  ['BARRA TONDA PVDF D=40 L 750',                  {forma: 'TONDO', grado: 'PVDF', de: 40, lu: 750}],
  // tubi
  ['TUBO PA6 60x40',                               {forma: 'TUBO', grado: 'PA6', de: 60, di: 40, lu: null}],
  ['TUBO PA6 Ø60X40X1000',                         {forma: 'TUBO', de: 60, di: 40, lu: 1000}],
  ['BARRA FORATA POM-C Ø80/50 L.500',              {forma: 'TUBO', grado: 'POM-C', de: 80, di: 50, lu: 500}],
  ['TUBO PE DE63 DI50 L.2000',                     {forma: 'TUBO', de: 63, di: 50, lu: 2000}],
  ['TUBO PVC Ø60 INT.50',                          {forma: 'TUBO', grado: 'PVC', de: 60, di: 50}],
  ['TUBO PTFE Ø EST. 100 Ø INT. 80 L.300',         {forma: 'TUBO', de: 100, di: 80, lu: 300}],
  ['TUBO PP Ø60X1000',                             {forma: 'TUBO', de: 60, di: null, lu: 1000}],   // la seconda misura è più grande: è la lunghezza
  // non leggibili: campi vuoti, li compila chi conta
  ['PEZZO STRANO XYZ',                             {forma: null, grado: '', sp: null, la: null, lu: null, de: null, di: null}],
  ['VITE M8X20 INOX',                              {forma: null}],
  ['',                                             {forma: null}],
  [null,                                           {forma: null}],
];
let n = 0;
for (const [d, atteso] of casi) {
  const r = S.leggi(d, mats);
  for (const [k, v] of Object.entries(atteso)) assert.deepStrictEqual(r[k], v, `"${d}" → ${k}: ricevuto ${JSON.stringify(r[k])}, atteso ${JSON.stringify(v)}  (tutto: ${JSON.stringify(r)})`);
  n++;
}
console.log(`OK: ${n} descrizioni lette come previsto`);

// bozza: si fissano le misure che non cambiano, si lasciano vuote quelle da scrivere
let b = S.bozza('LASTRA PP 10X1000X2000', mats, 'A1');
assert.deepStrictEqual([b.forma, b.grado, b.sp, b.la, b.lu, b.pz, b.ub, b.nome], ['LASTRA', 'PP', 10, null, null, 1, 'A1', 'LASTRA PP']);
assert.deepStrictEqual(b.origine, {la: 1000, lu: 2000});
b = S.bozza('TONDO POM-C Ø60 L.1000', mats, '');
assert.deepStrictEqual([b.forma, b.de, b.lu, b.sp, b.la], ['TONDO', 60, null, null, null]); assert.deepStrictEqual(b.origine, {la: null, lu: 1000});
b = S.bozza('TUBO PA6 Ø60X40X1000', mats, '');
assert.deepStrictEqual([b.forma, b.de, b.di, b.lu], ['TUBO', 60, 40, null]); assert.deepStrictEqual(b.origine, {la: null, lu: 1000});
b = S.bozza('PEZZO STRANO XYZ', mats, '');
assert.deepStrictEqual([b.formaLetta, b.grado, b.sp, b.de, b.nome], [false, '', null, null, 'PEZZO STRANO XYZ']);
// chi conta cambia il tipo: si rileggono le misure come quella forma
b = S.bozza('TUBO PA6 60x40', mats, '', 'TONDO'); assert.deepStrictEqual([b.forma, b.de], ['TONDO', 60]);
console.log('OK: bozze degli sfridi');

// misure che cambiano
assert.deepStrictEqual(S.daCambiare('LASTRA'), ['la', 'lu']); assert.deepStrictEqual(S.daCambiare('TONDO'), ['lu']); assert.deepStrictEqual(S.daCambiare('TUBO'), ['lu']);

// quota del costo G7 (stessi numeri delle prove sul database: tools/db-test/prove_009.sql)
assert.strictEqual(S.quota(40, 'LASTRA', {la: 1000, lu: 2000}, {la: 500, lu: 1000}, 1), 10);        // area 1/4
assert.strictEqual(S.quota(30, 'LASTRA', {la: 500, lu: 1000}, {la: 500, lu: 400}, 1), 12);
assert.strictEqual(S.quota(90, 'TONDO', {lu: 3000}, {lu: 750}, 1), 22.5);                             // lunghezza 1/4
assert.strictEqual(S.quota(90, 'TONDO', {lu: 3000}, {lu: 750}, 2), 45);                               // × pezzi
assert.strictEqual(S.quota(90, 'TUBO', {lu: 3000}, {lu: 1500}, 1), 45);
assert.strictEqual(S.quota(null, 'TONDO', {lu: 3000}, {lu: 750}, 1), null);                            // senza costo
assert.strictEqual(S.quota(90, 'TONDO', {lu: null}, {lu: 750}, 1), null);                              // misura articolo non letta
assert.strictEqual(S.quota(90, 'TONDO', {lu: 500}, {lu: 750}, 1), null);                               // sfrido più grande dell'articolo
console.log('OK: quota del costo G7');

// pezzi interi proposti
assert.deepStrictEqual([3, 1, 0, -2, 0.5, 2.5].map(S.pezziDefault), [2, 0, 0, 0, 0, 1]);
assert.deepStrictEqual([3, 1, 0, -2, 2.5].map(S.pezziMax), [3, 1, 0, 0, 2]);
// pulsante in evidenza
assert.strictEqual(S.inEvidenza({tp: 'SEMILAVORATO', um: 'PZ'}), true);
assert.strictEqual(S.inEvidenza({tp: 'SEMILAVORATO', um: 'KG'}), false);
assert.strictEqual(S.inEvidenza({tp: 'PRODOTTO FINITO', um: 'PZ'}), false);
console.log('OK: pezzi proposti e pulsante in evidenza');

// con il file vero (facoltativo): statistica su tutti i SEMILAVORATI
if (process.argv[2]) (async () => {
  const X = require(path.join(__dirname, '..', 'inventario-xlsx.js'));
  const {righe} = await X.leggiG7(fs.readFileSync(process.argv[2]));
  const semi = righe.filter(r => /^SEMILAVORATO$/i.test(r.tp) && r.um.toUpperCase() === 'PZ');
  const st = {tot: semi.length, forma: {}, materiale: 0, completa: 0, nonLetti: []};
  for (const r of semi) {
    const l = S.leggi(r.d, mats); st.forma[l.forma || 'non letta'] = (st.forma[l.forma || 'non letta'] || 0) + 1; if (l.grado) st.materiale++;
    const ok = l.forma === 'LASTRA' ? l.sp && l.la && l.lu : l.forma === 'TONDO' ? l.de && l.lu : l.forma === 'TUBO' ? l.de && l.di && l.lu : false;
    if (ok) st.completa++; else if (st.nonLetti.length < 25) st.nonLetti.push(r.d);
  }
  console.log('SEMILAVORATI a pezzi nel file:', JSON.stringify(st, null, 1));
})();

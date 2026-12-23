// node tools/test_sfridi_import.js
const assert = require('assert');
const S = require('../sfridi-import.js');
const t = q => S.lunghezze(q).lens;
assert.deepStrictEqual(t('L=390+570+280+570'), [[570, 2], [390, 1], [280, 1]]);
assert.deepStrictEqual(t('L=2000(22PZ)'), [[2000, 22]]);
assert.deepStrictEqual(t('L=1150 (PZ23)'), [[1150, 23]]);
assert.deepStrictEqual(t('L=1000+1000+200+ 1000(20PZ) '), [[1000, 22], [200, 1]]);
assert.deepStrictEqual(t('L=560+6MT'), [[6000, 1], [560, 1]]);
assert.deepStrictEqual(t('800mm'), [[800, 1]]);
assert.deepStrictEqual(t(2000), [[2000, 1]]);
assert.deepStrictEqual(t('4PZ'), []);
const r = S.leggiRighe([[], ['', 'PA6'], ['TIPO', 'MATERIALE', 'MISURA', 'QT'],
  ['TONDO', 'PA6 NAT', 'Ø110x60', 'L=660'], ['TONDO', 'PA6 NERO COLATO', 'Ø650', 'L=45', '4pz'],
  ['TUBO', 'PP GRIGIO', 'SERBATOI X MAS', '4PZ'], ['LASTRA', 'POM NERO', '30x30x200', 2]], 'x.xlsx');
assert.deepStrictEqual(r.lotti.map(l => [l.forma, l.grado, l.pezzi]), [['TUBO', 'PA6', 1], ['TONDO', 'PA6 COLATO', 4], ['LASTRA', 'POM-C', 2]]);
assert.strictEqual(r.scartate.length, 1);
assert.strictEqual(S.leggiRighe([['Grado', '€/kg']], 'l.xlsx'), null);
assert.deepStrictEqual([...S.daInventario([{c: 'A', da: 'inventario'}, {c: 'C', da: 'avanzo', o: 'avanzo di B (x)'}, {c: 'B', da: 'avanzo', o: 'avanzo di A (x)'}, {c: 'D', da: 'manuale', o: 'caricato a mano'}])].sort(), ['A', 'B', 'C']);
console.log('OK lettura file sfridi');

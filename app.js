/* =====================================================================
 * Magazzino sfridi Almatech — web app (Supabase)
 *
 * Tutti i dati stanno nel database Supabase. Le operazioni che cambiano
 * i pezzi (prelievo, carico, rettifica) passano dalle funzioni del database
 * (vedi supabase/migrations/001_schema.sql), così due persone che lavorano
 * insieme non si sovrascrivono.
 * ===================================================================== */
'use strict';

const nf0 = new Intl.NumberFormat('it-IT', {maximumFractionDigits: 0});
const nf1 = new Intl.NumberFormat('it-IT', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const nf2 = new Intl.NumberFormat('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const PREF = {LASTRA: 'LA', TONDO: 'TO', TUBO: 'TU'};
const COLORS = [['AZZURRO', '#6db3e6'], ['BIANCO', '#f6f6f2'], ['NERO', '#23272b'], ['BLU', '#2a5db0'], ['GRIGIO', '#8a9399'], ['VERDE', '#3d8b4f'], ['GIALLO', '#e3c23a'], ['ROSSO', '#c23b2e'], ['NAT', '#e6dcc2'], ['MEDICAL GREY', '#9aa3a8']];
const $ = id => document.getElementById(id);

const S = {
  sb: null, user: null, prof: null, resp: false,
  lots: [], mats: [], movs: [], users: [],
  loaded: false, channel: null, poll: null,
  udraft: {}, // scelte non ancora salvate per chi è in attesa: {id: {nome, ruolo}}
};

/* ---------------- conversione dati database → app ---------------- */
const num = v => (v === null || v === undefined || v === '') ? null : Number(v);
const mapLot = r => ({
  c: r.codice, f: r.forma, g: r.grado, m: r.descrizione,
  sp: num(r.spessore), la: num(r.larghezza), de: num(r.diam_est), di: num(r.diam_int), lu: num(r.lunghezza),
  pz: r.pezzi, ub: r.ubicazione || '', da: r.origine_tipo || '', fl: r.segnalazioni || [], ok: !!r.verificato, o: r.origine || '',
});
const mapMat = r => ({g: r.grado, fam: r.famiglia, d: num(r.peso_specifico), p: num(r.prezzo_kg), esempio: !!r.prezzo_esempio, note: r.note || '', ord: r.ordine || 0});
const mapMov = r => ({
  ts: r.creato_il, d: new Date(r.creato_il).toLocaleString('it-IT', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}),
  t: r.tipo, c: r.codice, m: r.descrizione, mis: r.misura, n: r.pezzi, com: r.commessa, op: r.operatore, note: r.note,
});

/* ---------------- calcoli ---------------- */
const matOf = g => S.mats.find(m => m.g === g) || {};
function vol(l) { if (l.f === 'LASTRA') return (l.sp || 0) * (l.la || 0) * (l.lu || 0); return Math.PI / 4 * ((l.de || 0) ** 2 - (l.di || 0) ** 2) * (l.lu || 0); }
function w1(l) { const d = matOf(l.g).d; return d == null ? null : vol(l) / 1e6 * d; }
function wTot(l) { const w = w1(l); return w == null ? null : w * (l.pz || 0); }
function price(l) { const p = matOf(l.g).p; return p == null ? null : p; }
function val(l) { const w = wTot(l), p = price(l); return (w == null || p == null) ? null : w * p; }
const fmtN = n => n == null ? '–' : (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ','));
function misura(l) {
  if (l.f === 'LASTRA') return `${fmtN(l.sp)} × ${fmtN(l.la)} × ${fmtN(l.lu)}`;
  return `Ø${fmtN(l.de)}${l.di ? '/' + fmtN(l.di) : ''} · L ${fmtN(l.lu)}`;
}
function colorOf(desc) { const d = (desc || '').toUpperCase(); for (const [k, c] of COLORS) if (d.includes(k)) return c; return null; }
function shapeSvg(l) {
  if (l.f === 'LASTRA') return `<svg class="shape" viewBox="0 0 26 18" aria-hidden="true"><path d="M3 7 L17 3 L23 7 L9 11 Z" fill="currentColor" opacity=".35"/><path d="M3 7 L9 11 L9 14 L3 10 Z M9 11 L23 7 L23 10 L9 14 Z" fill="currentColor" opacity=".7"/></svg>`;
  if (l.f === 'TUBO') return `<svg class="shape" viewBox="0 0 26 18" aria-hidden="true"><circle cx="13" cy="9" r="7" fill="none" stroke="currentColor" stroke-width="3.2" opacity=".7"/></svg>`;
  return `<svg class="shape" viewBox="0 0 26 18" aria-hidden="true"><circle cx="13" cy="9" r="7.5" fill="currentColor" opacity=".6"/></svg>`;
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
/* solo anteprima: il codice vero lo assegna il database */
function nextCode(f, g) {
  const fam = (matOf(g).fam || g.split(/[\s+-]/)[0] || 'ALTRO').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  const pre = `${PREF[f]}-${fam}-`;
  let max = 0;
  S.lots.forEach(l => { if (l.c.startsWith(pre)) { const n = parseInt(l.c.slice(pre.length), 10); if (n > max) max = n; } });
  return pre + String(max + 1).padStart(3, '0');
}
function parseNum(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v).replace(/[€\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = parseFloat(s); return isFinite(n) ? n : null;
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------------- stato schermata ---------------- */
function sync(state, text) { $('syncDot').className = 'pulse ' + state; $('syncText').textContent = text; }
function show(view) {
  $('login').hidden = view !== 'login';
  $('gate').hidden = view !== 'gate';
  $('app').hidden = view !== 'app';
  $('topActions').hidden = view !== 'app';
  if (view !== 'app') { $('tabs').hidden = true; $('secPill').hidden = true; document.body.dataset.sec = 'home'; }
}
function gate(title, text, actions) {
  $('gate').innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p>${actions || ''}`;
  show('gate');
}
function errMsg(e) {
  const m = (e && (e.message || e.error_description)) || '';
  if (/Invalid login credentials/i.test(m)) return 'Email o password non corretti.';
  if (/Email not confirmed/i.test(m)) return 'Email non ancora confermata: apri il link che hai ricevuto.';
  if (/Signups not allowed|User not found|otp_disabled/i.test(m)) return 'Questa email non è registrata. Chiedi al responsabile di invitarti.';
  if (/rate limit|too many/i.test(m)) return 'Troppi tentativi ravvicinati: aspetta qualche minuto e riprova.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Connessione assente o instabile. Controlla la rete e riprova.';
  if (/Could not find the function|crea_utente|cambia_email_utente|cambia_password_utente|elimina_utente/i.test(m) && /function|find/i.test(m)) return 'Manca l\'aggiornamento del database 008 (gestione utenti dall\'app): va eseguito una volta nel SQL Editor di Supabase, vedi README.';
  if (/column .*bloccato|bloccato.* does not exist|schema cache/i.test(m)) return 'Manca l\'aggiornamento del database 007 (approvazione utenti): va eseguito nel SQL Editor di Supabase, vedi README.';
  if (/permission denied|row-level security|JWT/i.test(m)) return 'Il tuo utente non ha il permesso per questa operazione.';
  return m || 'Operazione non riuscita. Riprova.';
}

/* ---------------- caricamento dati ---------------- */
async function fetchAll(table, order, asc = true) {
  const out = []; const page = 1000;
  for (let from = 0; ; from += page) {
    const {data, error} = await S.sb.from(table).select('*').order(order, {ascending: asc}).range(from, from + page - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < page) return out;
  }
}
async function loadLots() { S.lots = (await fetchAll('lotti', 'codice')).map(mapLot); }
async function loadMats() { S.mats = (await fetchAll('materiali', 'ordine')).map(mapMat); }
async function loadMovs() {
  const {data, error} = await S.sb.from('movimenti').select('*').order('creato_il', {ascending: false}).limit(500);
  if (error) throw error; S.movs = data.map(mapMov);
}
const inAttesa = u => !u.attivo && !u.bloccato;
async function loadUsers() {
  if (!S.resp) { S.users = []; return; }
  const {data, error} = await S.sb.from('profili').select('*').order('creato_il');
  if (error) throw error;
  const prima = new Set(S.users.filter(inAttesa).map(u => u.id));
  const nuovi = S.loaded ? data.filter(u => inAttesa(u) && !prima.has(u.id)) : [];
  S.users = data; S.nuoviVisti = nuovi.length;
  if (nuovi.length) toast(nuovi.length === 1 ? `Nuova persona in attesa di approvazione: ${nuovi[0].email}` : `${nuovi.length} persone nuove in attesa di approvazione`);
}
const loaders = {lotti: loadLots, materiali: loadMats, movimenti: loadMovs, profili: loadUsers};
const pending = new Map();
function refresh(...tables) {
  return Promise.all(tables.map(t => {
    if (pending.has(t)) return pending.get(t);
    const p = new Promise(r => setTimeout(r, 150)).then(loaders[t]).catch(e => { console.error(e); sync('off', 'Errore nel leggere i dati: ricarica la pagina'); })
      .finally(() => { pending.delete(t); renderAll(); });
    pending.set(t, p); return p;
  }));
}

/* ---------------- render ---------------- */
const ICO = {
  lot: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M9 4v16"/></svg>',
  pz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/></svg>',
  kg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l2 12H4z"/><circle cx="12" cy="5" r="2"/></svg>',
  eur: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15 8.5a4 4 0 1 0 0 7M7 11h6M7 13.5h6"/></svg>',
};
/* barra a segmenti: parts = [[quota 0..1, classe], ...] */
function segbar(parts, n = 18) {
  let h = '', fatti = 0, acc = 0;
  parts.forEach(([q, cls]) => { acc += q; const fino = Math.round(acc * n); for (; fatti < fino; fatti++) h += `<i class="${cls}"></i>`; });
  for (; fatti < n; fatti++) h += '<i></i>';
  return `<div class="segbar" aria-hidden="true">${h}</div>`;
}
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
function renderKPI() {
  const act = S.lots.filter(l => l.pz > 0);
  let kg = 0, eur = 0, nd = 0; act.forEach(l => { const w = wTot(l), v = val(l); if (w == null) nd++; else kg += w; if (v != null) eur += v; });
  const pz = act.reduce((a, l) => a + l.pz, 0);
  const pzF = f => act.filter(l => l.f === f).reduce((a, l) => a + l.pz, 0);
  const [pL, pT, pU] = ['LASTRA', 'TONDO', 'TUBO'].map(pzF);
  const aperti = l => l.fl.length && !l.ok;
  const puliti = act.filter(l => !aperti(l)).length;
  const conPeso = act.length - nd;
  const veri = S.mats.filter(m => m.p != null && !m.esempio).length, nMat = S.mats.length;
  const example = S.mats.some(m => m.esempio);
  const pv = pct(veri, nMat);
  $('kpis').innerHTML = `
    <div class="kpi"><div class="kpi-h"><span>${ICO.lot}Lotti a magazzino</span></div>
      <div class="kpi-v"><b>${nf0.format(act.length)}</b><span class="pillstat">${S.lots.length - act.length} esauriti</span></div>
      <div class="kpi-f"><span>Senza segnalazioni</span><span><b>${nf0.format(puliti)}</b> / ${pct(puliti, act.length)}%</span></div>
      ${segbar([[act.length ? puliti / act.length : 0, 'on']])}</div>
    <div class="kpi"><div class="kpi-h"><span>${ICO.pz}Pezzi</span></div>
      <div class="kpi-v"><b>${nf0.format(pz)}</b></div>
      <div class="legend"><span><i></i>Lastre ${nf0.format(pL)}</span><span><i class="on2"></i>Tondi ${nf0.format(pT)}</span><span><i class="on3"></i>Tubi ${nf0.format(pU)}</span></div>
      ${segbar(pz ? [[pL / pz, 'on'], [pT / pz, 'on2'], [pU / pz, 'on3']] : [])}</div>
    <div class="kpi"><div class="kpi-h"><span>${ICO.kg}Peso</span></div>
      <div class="kpi-v"><b>${nf0.format(kg)}<small>kg</small></b>${nd ? `<span class="pillstat warn">${nd} senza peso</span>` : '<span class="pillstat ok">completo</span>'}</div>
      <div class="kpi-f"><span>Lotti con peso calcolato</span><span><b>${nf0.format(conPeso)}</b> / ${pct(conPeso, act.length)}%</span></div>
      ${segbar([[act.length ? conPeso / act.length : 0, 'on']])}</div>
    <div class="kpi"><div class="kpi-h"><span>${ICO.eur}Valore di magazzino</span>${example ? '<span class="tag warn">prezzi di esempio</span>' : ''}</div>
      <div class="kpi-v"><b>${nf0.format(eur)}<small>€</small></b></div>
      <div class="target"><div class="target-bar"><span style="width:${pv}%">${pv}%</span></div>
        <div class="kpi-f"><span>Prezzi reali inseriti</span><span><b>${veri}</b> / ${nMat} materiali</span></div></div></div>`;
  const open = S.lots.filter(aperti).length;
  $('chkCount').textContent = open || '';
  const waiting = S.users.filter(inAttesa).length;
  $('usrCount').textContent = waiting || '';
  renderHomeA(act.length, kg, open, waiting);
}

let F = {forma: '', q: '', fit: null};
function fits(l, r) {
  if (l.pz <= 0 || l.f !== r.forma) return false;
  if (r.grado && l.g !== r.grado) return false;
  if (l.f === 'LASTRA') { if (r.sp && l.sp < r.sp) return false; const a = r.la || 0, b = r.lu || 0; return (l.la >= a && l.lu >= b) || (l.la >= b && l.lu >= a); }
  if (r.de && l.de < r.de) return false;
  if (l.f === 'TUBO' && r.di && (l.di || 0) > r.di) return false;
  return !r.lu || l.lu >= r.lu;
}
function visibleLots() {
  let list = S.lots;
  if (F.fit) { const r = F.fit, gap = l => l.f === 'LASTRA' ? (l.sp - (r.sp || 0)) : (l.de - (r.de || 0)); return list.filter(l => fits(l, r)).sort((a, b) => (gap(a) - gap(b)) || (vol(a) - vol(b))); }
  if (F.forma === 'ZERO') list = list.filter(l => l.pz <= 0);
  else { list = list.filter(l => l.pz > 0); if (F.forma) list = list.filter(l => l.f === F.forma); }
  if (F.q) { const n = s => s.toUpperCase().replace(/X/g, '×').replace(/\s/g, ''); const t = n(F.q); list = list.filter(l => n(l.c + l.m + l.g + misura(l) + l.ub).includes(t)); }
  return list;
}
function renderRows() {
  const list = visibleLots(), tb = $('rows');
  if (!list.length) tb.innerHTML = `<tr><td colspan="9" class="empty">${F.fit ? 'Nessuno sfrido abbastanza grande per questa misura. Serve materia prima nuova.' : (S.lots.length ? 'Nessun lotto corrisponde alla ricerca.' : 'Il magazzino è vuoto. Usa “+ Carica sfrido” per registrare il primo pezzo.')}</td></tr>`;
  else tb.innerHTML = list.map((l, i) => {
    const w = wTot(l), v = val(l), c = colorOf(l.m), best = F.fit && i === 0;
    const flag = l.fl.length && !l.ok ? `<span class="flag" title="${esc(l.fl.join(' · '))}">!</span> ` : '';
    const sum = [l.c, l.pz + ' pz', w == null ? 'peso n.d.' : nf1.format(w) + ' kg', v == null ? '' : nf0.format(v) + ' €', l.ub].filter(Boolean).join(' · ');
    return `<tr class="${best ? 'best' : ''} ${l.pz <= 0 ? 'zero' : ''}">
      <td class="code c-code">${esc(l.c)}</td>
      <td class="c-mat"><span class="mat">${shapeSvg(l)}${c ? `<span class="dot" style="background:${c}"></span>` : ''}<span>${esc(l.m)}${best ? ' <span class="tag ok">più adatto</span>' : ''}</span></span></td>
      <td class="mis num c-mis">${misura(l)}</td>
      <td class="r num c-meta"><b>${l.pz}</b></td>
      <td class="r num c-meta">${w == null ? '<span class="tag warn">n.d.</span>' : nf1.format(w)}</td>
      <td class="r num c-meta">${v == null ? '–' : nf0.format(v)}</td>
      <td class="c-meta">${esc(l.ub)}</td>
      <td class="c-sum">${flag}${esc(sum)}</td>
      <td class="r c-act" style="white-space:nowrap"><span class="c-meta-inline">${flag}</span><span class="rowact">${l.pz > 0 ? `<button class="btn small" data-pick="${esc(l.c)}" type="button">Preleva</button>` : ''}<button class="btn small" data-qty="${esc(l.c)}" type="button" aria-label="Modifica quantità di ${esc(l.c)}">Quantità</button></span></td>
    </tr>`;
  }).join('');
  const act = list.filter(l => l.pz > 0);
  $('shown').textContent = F.fit ? `${act.length} sfridi adatti, il primo è quello con meno spreco` : `${list.length} lotti mostrati`;
}
function renderMovs() {
  const tb = $('movRows');
  if (!S.movs.length) { tb.innerHTML = `<tr><td colspan="9" class="empty">Ancora nessun movimento. Ogni prelievo, carico o correzione compare qui con commessa e operatore.</td></tr>`; return; }
  tb.innerHTML = S.movs.map(m => {
    const cls = m.t === 'PRELIEVO' ? 'bad' : m.t === 'CARICO' ? 'ok' : 'acc';
    return `<tr><td class="num" style="white-space:nowrap">${esc(m.d)}</td><td><span class="tag ${cls}">${esc(m.t)}</span></td>
    <td class="code">${esc(m.c)}</td><td>${esc(m.m)}</td><td class="mono">${esc(m.mis)}</td>
    <td class="r num">${m.n > 0 ? '+' : '−'}${Math.abs(m.n)}</td><td>${esc(m.com)}</td><td>${esc(m.op)}</td><td>${esc(m.note)}</td></tr>`;
  }).join('');
}
function renderMats() {
  const example = S.mats.some(m => m.esempio);
  $('priceNotice').innerHTML = example
    ? `<b>Prezzi di esempio.</b> I €/kg segnati “esempio” servono solo a mostrare il calcolo: ${S.resp ? 'sostituiscili con i costi Almatech, a mano qui sotto o importando il listino.' : 'il responsabile li sostituirà con i costi Almatech.'}`
    : `Prezzi aggiornati. Ogni modifica vale subito per tutti gli utenti e ricalcola il valore di magazzino.`;
  $('matRows').innerHTML = S.mats.map((m, i) => {
    const ls = S.lots.filter(l => l.g === m.g && l.pz > 0); let kg = 0, eur = 0; ls.forEach(l => { kg += wTot(l) || 0; eur += val(l) || 0; });
    const dis = S.resp ? '' : 'disabled';
    return `<tr><td><b>${esc(m.g)}</b>${m.esempio ? ' <span class="tag warn">esempio</span>' : ''}</td><td>${esc(m.fam)}</td>
      <td class="r"><input id="md-${i}" data-mi="${i}" data-k="peso_specifico" type="number" step="0.01" min="0" value="${m.d ?? ''}" class="${m.d == null ? 'missing' : ''}" aria-label="Peso specifico ${esc(m.g)}" ${dis}></td>
      <td class="r"><input id="mp-${i}" data-mi="${i}" data-k="prezzo_kg" type="number" step="0.01" min="0" value="${m.p ?? ''}" class="${m.p == null ? 'missing' : ''}" aria-label="Prezzo ${esc(m.g)}" ${dis}></td>
      <td class="r num">${ls.length}</td><td class="r num">${nf1.format(kg)}</td><td class="r num">${nf0.format(eur)}</td>
      <td style="color:var(--muted);font-size:13px">${esc(m.note)}</td></tr>`;
  }).join('');
}
function renderChecks() {
  const list = S.lots.filter(l => l.fl.length);
  $('chkList').innerHTML = list.length ? list.map(l => `
    <div class="check ${l.ok ? 'done' : ''}">
      <div style="display:grid;gap:4px;min-width:0">
        <div><span class="code">${esc(l.c)}</span> · ${esc(l.m)} · <span class="mono">${misura(l)}</span> · <b>${l.pz} pz</b></div>
        <div class="what">${esc(l.fl.join(' · '))}</div>
        <div class="orig">Nel vecchio file: ${esc(l.o)}</div>
      </div>
      ${S.resp ? `<button class="btn small ${l.ok ? '' : 'primary'}" data-ok="${esc(l.c)}" type="button">${l.ok ? 'Verificato ✓' : 'Segna verificato'}</button>` : `<span class="tag ${l.ok ? 'ok' : 'warn'}">${l.ok ? 'verificato' : 'da verificare'}</span>`}
    </div>`).join('') : `<p class="calc">Nessuna riga da verificare.</p>`;
}
const RUOLI = {operatore: 'Operatore', responsabile: 'Responsabile'};
const quando = d => d ? new Date(d).toLocaleString('it-IT', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '';
function ruoloSeg(id, ruolo, dis) {
  return `<div class="useg" role="group" aria-label="Ruolo">${Object.entries(RUOLI).map(([k, n]) =>
    `<button type="button" data-ruolo="${k}" data-uid="${esc(id)}" aria-pressed="${ruolo === k}" ${dis ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
}
const azioniUtente = (u, me, extra = '') => `<div class="u-act">${extra}<button class="btn small" type="button" data-cred="${esc(u.id)}">Email e password</button>${me ? '' : `<button class="btn small ghost danger" type="button" data-del="${esc(u.id)}">Elimina</button>`}</div>`;
function renderUsers() {
  if (!S.resp) return;
  const wait = S.users.filter(inAttesa).sort((a, b) => String(b.creato_il).localeCompare(String(a.creato_il)));
  const act = S.users.filter(u => u.attivo);
  const blk = S.users.filter(u => !u.attivo && u.bloccato);
  const card = (u, body, actions, cls = '') => `<article class="ucard ${cls}">
      <div class="u-top"><div class="u-id"><b>${esc(u.nome || u.email)}</b>${u.nome ? `<small>${esc(u.email)}</small>` : ''}</div>${body}</div>${actions}</article>`;
  const waitHtml = wait.length ? wait.map(u => {
    const d = S.udraft[u.id] || (S.udraft[u.id] = {nome: u.nome || '', ruolo: u.ruolo || 'operatore'});
    return `<article class="ucard wait">
      <div class="u-top"><div class="u-id"><b>${esc(u.email)}</b><small>Creato il ${esc(quando(u.creato_il))}</small></div><span class="tag warn">in attesa</span></div>
      <div class="u-form">
        <div class="field"><label for="wn-${esc(u.id)}">Nome</label><input id="wn-${esc(u.id)}" type="text" data-draft="${esc(u.id)}" value="${esc(d.nome)}" placeholder="Nome e cognome" autocomplete="off"></div>
        <div class="field"><span class="lab">Ruolo</span>${ruoloSeg(u.id, d.ruolo, false)}</div>
      </div>
      <div class="u-act"><button class="btn ghost danger" type="button" data-rej="${esc(u.id)}">Rifiuta</button><button class="btn primary" type="button" data-ok="${esc(u.id)}">Approva</button></div>
      ${azioniUtente(u, false)}
    </article>`;
  }).join('') : `<p class="u-empty">Nessuna persona in attesa. Per far entrare qualcuno premi <b>Aggiungi persona</b>.</p>`;
  const actHtml = act.map(u => {
    const me = u.id === S.user.id;
    return `<article class="ucard">
      <div class="u-top"><div class="u-id"><b>${esc(u.email)}</b>${me ? '<small>sei tu</small>' : ''}</div><span class="tag ok">attivo</span></div>
      <div class="u-form">
        <div class="field"><label for="un-${esc(u.id)}">Nome</label><input id="un-${esc(u.id)}" type="text" data-uid="${esc(u.id)}" data-k="nome" value="${esc(u.nome)}" autocomplete="off"></div>
        <div class="field"><span class="lab">Ruolo</span>${ruoloSeg(u.id, u.ruolo, me)}</div>
      </div>
      ${azioniUtente(u, me, me ? '' : `<button class="btn small ghost danger" type="button" data-block="${esc(u.id)}">Togli accesso</button>`)}
    </article>`;
  }).join('');
  const blkHtml = blk.map(u => card(u, '<span class="tag bad">bloccato</span>',
    azioniUtente(u, false, `<button class="btn small" type="button" data-ok="${esc(u.id)}">Riattiva come ${esc((RUOLI[u.ruolo] || 'Operatore').toLowerCase())}</button>`), 'off')).join('');
  $('usrRows').innerHTML = `
    <section class="ugroup"><h2>In attesa di approvazione ${wait.length ? `<span class="count">${wait.length}</span>` : ''}</h2>${waitHtml}</section>
    <section class="ugroup"><h2>Attivi <span class="u-n">${act.length}</span></h2>${actHtml}</section>
    ${blk.length ? `<details class="ugroup"><summary><h2>Bloccati <span class="u-n">${blk.length}</span></h2></summary><p class="u-note">Persone rifiutate o a cui hai tolto l'accesso: non possono entrare. Si possono riattivare.</p>${blkHtml}</details>` : ''}`;
}
function fillGradeSelect() {
  const sel = $('fGrado'), cur = sel.value;
  sel.innerHTML = '<option value="">Tutti</option>' + S.mats.map(m => `<option>${esc(m.g)}</option>`).join('');
  sel.value = cur;
}
let rq = 0;
function renderAll() {
  if (!S.loaded || rq) return;
  rq = requestAnimationFrame(() => {
    rq = 0;
    const busy = el => el.contains(document.activeElement);
    renderKPI(); renderRows(); renderMovs(); renderChecks(); fillGradeSelect();
    if (!busy($('matRows'))) renderMats();
    if (!(busy($('usrRows')) && document.activeElement.tagName === 'INPUT')) renderUsers(); // non cancellare un nome mentre lo si scrive
  });
}

/* ---------------- finestre ---------------- */
const ov = $('ov'), modal = $('modal');
let modalAC = null;
function openModal(html) { if (modalAC) modalAC.abort(); modalAC = new AbortController(); modal.innerHTML = html; ov.hidden = false; const f = modal.querySelector('input:not([disabled]),select,button'); f && f.focus(); }
function closeModal() { if (modalAC) { modalAC.abort(); modalAC = null; } ov.hidden = true; modal.innerHTML = ''; }
ov.addEventListener('click', e => { if (e.target === ov) closeModal(); });
modal.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.hidden) closeModal(); });
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => el.hidden = true, 4500); }
async function rpc(fn, args) { const {data, error} = await S.sb.rpc(fn, args); if (error) throw error; return data; }

function pickModal(code, soloQta) {
  const l = S.lots.find(x => x.c === code); if (!l) return;
  const isL = l.f === 'LASTRA', start = soloQta || l.pz <= 0 ? 'fix' : 'whole';
  openModal(`
    <h3 id="pTit">${start === 'fix' ? 'Modifica quantità' : 'Prelievo sfrido'}</h3>
    <div class="lotcard"><span class="code">${esc(l.c)}</span><b>${esc(l.m)} · <span class="mono">${misura(l)}</span></b><span class="calc">${l.pz} pz a magazzino · ${w1(l) == null ? 'peso n.d.' : nf2.format(w1(l)) + ' kg al pezzo'}${l.ub ? ' · ' + esc(l.ub) : ''}</span></div>
    <div class="seg" role="group" aria-label="Operazione">
      ${l.pz > 0 ? `<button type="button" data-mode="whole" aria-pressed="${start === 'whole'}">Pezzi interi</button><button type="button" data-mode="cut" aria-pressed="false">Taglio con avanzo</button>` : ''}
      <button type="button" data-mode="fix" aria-pressed="${start === 'fix'}">Modifica quantità</button>
    </div>
    <div class="fields" id="mWhole" ${start === 'whole' ? '' : 'hidden'}><div class="field"><label for="pN">Pezzi da prelevare</label><input id="pN" type="number" min="1" max="${l.pz}" value="1"></div></div>
    <div id="mCut" hidden style="display:grid;gap:10px">
      ${isL ? `<p class="calc" style="margin:0">Prelevi 1 lastra e rientra in magazzino la parte che avanza. Inserisci la misura dell'avanzo.</p>
      <div class="fields"><div class="field"><label for="rSp">Spessore</label><input id="rSp" type="number" value="${l.sp}" disabled></div>
      <div class="field"><label for="rLa">Larghezza avanzo</label><input id="rLa" type="number" min="0" value="${l.la}"></div>
      <div class="field"><label for="rLu">Lunghezza avanzo</label><input id="rLu" type="number" min="0" value=""></div></div>`
      : `<div class="fields"><div class="field"><label for="cUse">Lunghezza usata (mm)</label><input id="cUse" type="number" min="1" max="${l.lu}"></div>
         <div class="field"><label for="cKerf">Scarto taglio (mm)</label><input id="cKerf" type="number" min="0" value="3"></div></div>`}
      <div class="calc" id="cRes"></div>
    </div>
    <div id="mFix" ${start === 'fix' ? '' : 'hidden'} style="display:grid;gap:8px">
      <p class="calc" style="margin:0">Scrivi quanti pezzi ci sono davvero. La differenza viene registrata nei Movimenti come rettifica.</p>
      <div class="fields"><div class="field qta"><label for="fixN">Quantità (pezzi)</label><div class="stepper"><button class="btn" type="button" data-step="-1" aria-label="Un pezzo in meno">−</button><input id="fixN" type="number" min="0" inputmode="numeric" value="${l.pz}"><button class="btn" type="button" data-step="1" aria-label="Un pezzo in più">+</button></div></div>
      <div class="field wide"><label for="fixUb">Ubicazione</label><input id="fixUb" value="${esc(l.ub)}" placeholder="es. Scaffale B2"></div></div>
    </div>
    <div class="fields">
      <div class="field wide"><label for="pCom">Commessa / ordine</label><input id="pCom" placeholder="es. ORD 2026/345"></div>
      <div class="field"><label for="pOp">Operatore</label><input id="pOp" value="${esc(S.prof.nome)}" placeholder="Nome"></div>
    </div>
    <div class="err" id="pErr"></div>
    <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button><button class="btn primary" type="button" id="pOk">Conferma</button></div>`);
  let mode = start;
  modal.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { $('fixN').value = Math.max(0, (parseInt($('fixN').value, 10) || 0) + Number(b.dataset.step)); });
  const upd = () => {
    const r = $('cRes'); if (!r || mode !== 'cut') return;
    if (isL) {
      const la = +$('rLa').value, lu = +$('rLu').value, w = w1({...l, la, lu});
      r.innerHTML = (la > 0 && lu > 0) ? `Rientra un avanzo <b class="mono">${fmtN(l.sp)} × ${fmtN(la)} × ${fmtN(lu)}</b>${w != null ? ` da <b>${nf2.format(w)} kg</b>` : ''}` : 'Lascia vuota la lunghezza se non avanza niente di utilizzabile.';
    } else {
      const u = +$('cUse').value, k = +$('cKerf').value || 0, rest = l.lu - u - k, wr = w1({...l, lu: rest});
      r.innerHTML = u > 0 ? (rest > 0 ? `Rientra un avanzo <b class="mono">${misura({...l, lu: rest})}</b>${wr != null ? ` da <b>${nf2.format(wr)} kg</b>` : ''}` : `<span class="err">Nessun avanzo: il pezzo viene consumato tutto.</span>`) : `Barra da ${fmtN(l.lu)} mm.`;
    }
  };
  modal.addEventListener('input', upd, {signal: modalAC.signal});
  modal.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    mode = b.dataset.mode; modal.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('pTit').textContent = mode === 'fix' ? 'Modifica quantità' : 'Prelievo sfrido';
    $('mWhole').hidden = mode !== 'whole'; $('mCut').hidden = mode !== 'cut'; $('mFix').hidden = mode !== 'fix'; upd();
  });
  $('pOk').onclick = async () => {
    const com = $('pCom').value.trim(), op = $('pOp').value.trim(), err = $('pErr'), btn = $('pOk');
    let n = 1, avanzo = null, fixN = null;
    if (mode === 'whole') { n = parseInt($('pN').value, 10); if (!(n >= 1)) { err.textContent = 'Inserisci almeno 1 pezzo.'; return; } if (n > l.pz) { err.textContent = `A magazzino ${l.pz === 1 ? 'c\'è solo 1 pezzo' : `ci sono solo ${l.pz} pezzi`}.`; return; } }
    else if (mode === 'cut') {
      if (isL) { const la = +$('rLa').value, lu = +$('rLu').value; if (la > 0 && lu > 0) avanzo = {larghezza: la, lunghezza: lu}; }
      else { const u = +$('cUse').value, k = +$('cKerf').value || 0; if (!(u > 0 && u <= l.lu)) { err.textContent = `La lunghezza usata deve stare tra 1 e ${fmtN(l.lu)} mm.`; return; } if (l.lu - u - k > 0) avanzo = {lunghezza: l.lu - u - k}; }
    } else { fixN = parseInt($('fixN').value, 10); if (!(fixN >= 0)) { err.textContent = 'Inserisci un numero di pezzi valido (0 o più).'; return; } }
    btn.disabled = true; btn.textContent = 'Salvataggio…'; err.textContent = '';
    try {
      let msg;
      if (mode === 'fix') {
        const diff = await rpc('rettifica', {p_codice: l.c, p_pezzi_contati: fixN, p_ubicazione: $('fixUb').value.trim(), p_commessa: com, p_operatore: op, p_note: ''});
        msg = diff === 0 ? `${l.c}: conteggio confermato` : `${l.c}: quantità portata a ${fixN} (${diff > 0 ? '+' : ''}${diff})`;
      } else {
        const r = await rpc('preleva', {p_codice: l.c, p_pezzi: n, p_commessa: com, p_operatore: op, p_note: '', p_avanzo: avanzo});
        msg = `Prelevato ${n} pz da ${l.c}` + (r && r.avanzo ? ` · avanzo caricato come ${r.avanzo}` : '');
      }
      closeModal(); toast(msg); refresh('lotti', 'movimenti');
    } catch (e) { err.textContent = errMsg(e); btn.disabled = false; btn.textContent = 'Conferma'; }
  };
}

function loadModal() {
  const opts = S.mats.map(m => `<option value="${esc(m.g)}">${esc(m.g)}</option>`).join('');
  openModal(`
    <h3>Carica sfrido</h3>
    <p class="calc" style="margin:0">Per un pezzo che rientra dall'officina o un avanzo da registrare.</p>
    <div class="fields">
      <div class="field"><label for="nF">Forma</label><select id="nF"><option value="LASTRA">Lastra</option><option value="TONDO">Tondo</option><option value="TUBO">Tubo</option></select></div>
      <div class="field"><label for="nG">Grado</label><select id="nG">${opts}</select></div>
      <div class="field wide"><label for="nM">Descrizione (colore, variante)</label><input id="nM" placeholder="es. POM NERO"></div>
    </div>
    <div class="fields">
      <div class="field nL"><label for="nSp">Spessore</label><input id="nSp" type="number" min="0" step="0.5"></div>
      <div class="field nL"><label for="nLa">Larghezza</label><input id="nLa" type="number" min="0"></div>
      <div class="field nT" hidden><label for="nDe">Ø esterno</label><input id="nDe" type="number" min="0"></div>
      <div class="field nU" hidden><label for="nDi">Ø interno</label><input id="nDi" type="number" min="0"></div>
      <div class="field"><label for="nLu">Lunghezza</label><input id="nLu" type="number" min="0"></div>
      <div class="field"><label for="nPz">Pezzi</label><input id="nPz" type="number" min="1" value="1"></div>
    </div>
    <div class="fields">
      <div class="field"><label for="nUb">Ubicazione</label><input id="nUb" placeholder="es. Scaffale B2"></div>
      <div class="field wide"><label for="nCom">Commessa / provenienza</label><input id="nCom" placeholder="es. rientro officina"></div>
      <div class="field"><label for="nOp">Operatore</label><input id="nOp" value="${esc(S.prof.nome)}"></div>
    </div>
    <div class="calc" id="nCalc"></div><div class="err" id="nErr"></div>
    <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button><button class="btn primary" type="button" id="nOk">Carica a magazzino</button></div>`);
  const read = () => ({f: $('nF').value, g: $('nG').value, m: ($('nM').value.trim() || $('nG').value).toUpperCase(),
    sp: +$('nSp').value || null, la: +$('nLa').value || null, de: +$('nDe').value || null, di: +$('nDi').value || null, lu: +$('nLu').value || null, pz: parseInt($('nPz').value, 10) || 0});
  const upd = () => {
    const f = $('nF').value;
    modal.querySelectorAll('.nL').forEach(e => e.hidden = f !== 'LASTRA');
    modal.querySelectorAll('.nT').forEach(e => e.hidden = f === 'LASTRA');
    modal.querySelectorAll('.nU').forEach(e => e.hidden = f !== 'TUBO');
    const l = read(), w = w1(l);
    $('nCalc').innerHTML = (w && l.pz) ? `Peso: <b>${nf2.format(w * l.pz)} kg</b> · codice previsto <b class="mono">${nextCode(l.f, l.g)}</b>` : '';
  };
  modal.addEventListener('input', upd, {signal: modalAC.signal}); modal.addEventListener('change', upd, {signal: modalAC.signal}); upd();
  $('nOk').onclick = async () => {
    const l = read(), btn = $('nOk');
    const ok = l.pz > 0 && l.lu > 0 && (l.f === 'LASTRA' ? (l.sp > 0 && l.la > 0) : (l.de > 0 && (l.f !== 'TUBO' || (l.di > 0 && l.di < l.de))));
    if (!ok) { $('nErr').textContent = 'Completa tutte le misure e il numero di pezzi (nel tubo il Ø interno deve essere minore dell\'esterno).'; return; }
    btn.disabled = true; btn.textContent = 'Salvataggio…';
    try {
      const code = await rpc('carica', {
        p_lotto: {forma: l.f, grado: l.g, descrizione: l.m, spessore: l.sp, larghezza: l.la, diam_est: l.de, diam_int: l.di, lunghezza: l.lu, pezzi: l.pz, ubicazione: $('nUb').value.trim()},
        p_commessa: $('nCom').value.trim(), p_operatore: $('nOp').value.trim(), p_note: ''});
      closeModal(); toast(`Caricato ${code} · ${l.m} ${misura(l)}`); refresh('lotti', 'movimenti');
    } catch (e) { $('nErr').textContent = errMsg(e); btn.disabled = false; btn.textContent = 'Carica a magazzino'; }
  };
}

function accountModal() {
  openModal(`
    <h3>Il tuo account</h3>
    <div class="lotcard"><b>${esc(S.prof.nome || S.user.email)}</b><span class="calc">${esc(S.user.email)} · ${S.resp ? 'Responsabile' : 'Operatore'}</span></div>
    <div class="fields"><div class="field wide"><label for="aPwd">Nuova password (almeno 8 caratteri)</label><input id="aPwd" type="password" autocomplete="new-password" minlength="8"></div>
    <button class="btn" type="button" id="aSet">Salva password</button></div>
    <div class="err" id="aErr"></div><div class="ok" id="aOk"></div>
    <div class="actions"><button class="btn ghost" type="button" data-close>Chiudi</button><button class="btn danger" type="button" id="aOut">Esci</button></div>`);
  if ($('aSet')) $('aSet').onclick = async () => {
    const p = $('aPwd').value; $('aErr').textContent = ''; $('aOk').textContent = '';
    if (p.length < 8) { $('aErr').textContent = 'La password deve avere almeno 8 caratteri.'; return; }
    const {error} = await S.sb.auth.updateUser({password: p});
    if (error) $('aErr').textContent = errMsg(error); else { $('aOk').textContent = 'Password salvata.'; $('aPwd').value = ''; }
  };
  $('aOut').onclick = async () => { closeModal(); await S.sb.auth.signOut(); };
}

/* ---------------- Excel: scarica magazzino, listino, importa listino ---------------- */
function xlsxReady() { if (typeof window.XLSX === 'undefined') { toast('Libreria Excel non caricata: ricarica la pagina.'); return false; } return true; }
function sheet(rows, widths) { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map(w => ({wch: w})); return ws; }
async function exportAll() {
  if (!xlsxReady()) return;
  const btn = $('btnExport'); btn.disabled = true; btn.textContent = 'Preparo il file…';
  try {
    const allMovs = (await fetchAll('movimenti', 'creato_il', false)).map(mapMov);
    const wb = XLSX.utils.book_new();
    const r3 = n => n == null ? '' : Math.round(n * 1000) / 1000;
    const head = ['Codice', 'Forma', 'Grado', 'Descrizione', 'Spessore', 'Larghezza', 'Ø est', 'Ø int', 'Lunghezza', 'Misura', 'Pezzi', 'Peso 1 pz (kg)', 'Peso tot (kg)', '€/kg', 'Valore (€)', 'Ubicazione', 'Origine'];
    const rows = [head].concat(S.lots.map(l => [l.c, l.f, l.g, l.m, l.sp ?? '', l.la ?? '', l.de ?? '', l.di ?? '', l.lu ?? '', misura(l), l.pz, r3(w1(l)), r3(wTot(l)), price(l) ?? '', val(l) == null ? '' : Math.round(val(l) * 100) / 100, l.ub, l.o]));
    XLSX.utils.book_append_sheet(wb, sheet(rows, [12, 8, 12, 22, 9, 9, 7, 7, 9, 22, 7, 12, 12, 8, 11, 14, 40]), 'Magazzino');
    const sum = [['Grado', 'Famiglia', 'Lotti', 'Pezzi', 'Peso (kg)', '€/kg', 'Valore (€)']];
    S.mats.forEach(m => { const ls = S.lots.filter(l => l.g === m.g && l.pz > 0); let kg = 0, eur = 0; ls.forEach(l => { kg += wTot(l) || 0; eur += val(l) || 0; }); sum.push([m.g, m.fam, ls.length, ls.reduce((a, l) => a + l.pz, 0), Math.round(kg * 10) / 10, m.p ?? '', Math.round(eur)]); });
    XLSX.utils.book_append_sheet(wb, sheet(sum, [14, 12, 8, 8, 11, 8, 12]), 'Riepilogo');
    const mv = [['Data', 'Tipo', 'Codice', 'Descrizione', 'Misura', 'Pezzi', 'Commessa', 'Operatore', 'Note']].concat(allMovs.map(m => [m.d, m.t, m.c, m.m, m.mis, m.n, m.com, m.op, m.note]));
    XLSX.utils.book_append_sheet(wb, sheet(mv, [16, 11, 12, 22, 22, 7, 18, 14, 30]), 'Movimenti');
    XLSX.writeFile(wb, `Almatech_Magazzino_Sfridi_${today()}.xlsx`);
    return true;
  } catch (e) { toast(errMsg(e)); }
  finally { btn.disabled = false; btn.textContent = 'Scarica Excel'; }
}
function exportTemplate() {
  if (!xlsxReady()) return;
  const wb = XLSX.utils.book_new();
  const rows = [['Grado', 'Famiglia', 'Peso specifico (g/cm³)', '€/kg', 'Note']].concat(S.mats.map(m => [m.g, m.fam, m.d ?? '', m.esempio ? '' : (m.p ?? ''), m.note]));
  XLSX.utils.book_append_sheet(wb, sheet(rows, [16, 12, 22, 10, 50]), 'Listino');
  XLSX.writeFile(wb, 'Almatech_listino_materiali.xlsx');
}
const normG = s => String(s || '').toUpperCase().replace(/[\s\-_.]/g, '');
function readRows(buf, name) {
  const wb = /\.csv$/i.test(name) ? XLSX.read(new TextDecoder().decode(buf), {type: 'string'}) : XLSX.read(buf, {type: 'array'});
  for (const sn of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], {header: 1, raw: true, defval: ''});
    for (let h = 0; h < Math.min(rows.length, 15); h++) {
      const hdr = rows[h].map(x => String(x).toLowerCase());
      const gi = hdr.findIndex(x => /grado|materiale|materia prima|descrizione|codice/.test(x));
      const pi = hdr.findIndex(x => /€|eur|prezzo|costo/.test(x));
      const di = hdr.findIndex(x => /peso spec|densit|g\/cm/.test(x));
      const fi = hdr.findIndex(x => /famiglia/.test(x));
      if (gi >= 0 && (pi >= 0 || di >= 0)) return {sheet: sn, rows: rows.slice(h + 1).filter(r => String(r[gi]).trim() !== ''), gi, pi, di, fi};
    }
  }
  return null;
}
async function importFile(file) {
  if (!xlsxReady()) return;
  // un file di sfridi scelto per sbaglio qui: lo si manda all'import giusto
  try {
    const wb = XLSX.read(await file.arrayBuffer(), {type: 'array'});
    if (SfridiImport.leggiRighe(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1, defval: ''}), file.name)) return SfridiImport.carica([file]);
  } catch (e) { /* non è un Excel leggibile: ci pensa il listino */ }
  let t;
  try { t = readRows(await file.arrayBuffer(), file.name); } catch (e) { t = null; }
  if (!t) { openModal(`<h3>File non riconosciuto</h3><p class="calc" style="margin:0">Nel file serve una riga di intestazione con una colonna per il materiale (“Grado” o “Materiale”) e almeno una tra “€/kg” (o “Prezzo”, “Costo”) e “Peso specifico”. Il modo più semplice è partire da “Scarica listino”.</p><div class="actions"><button class="btn primary" type="button" data-close>Ho capito</button></div>`); return; }
  const changes = [], adds = [], same = [], bad = [];
  const byNorm = new Map(S.mats.map(m => [normG(m.g), m]));
  t.rows.forEach(r => {
    const g = String(r[t.gi]).trim(), p = t.pi >= 0 ? parseNum(r[t.pi]) : null, d = t.di >= 0 ? parseNum(r[t.di]) : null;
    const m = byNorm.get(normG(g));
    if ((p != null && p < 0) || (d != null && (d <= 0 || d >= 25))) { bad.push(`${g}: valore non valido`); return; }
    if (!m) { if (p != null || d != null) adds.push({g: g.toUpperCase(), fam: t.fi >= 0 && String(r[t.fi]).trim() ? String(r[t.fi]).trim().toUpperCase() : g.toUpperCase().split(/[\s+-]/)[0], p, d}); return; }
    const np = p != null && (m.p !== p || m.esempio) ? p : null, nd = d != null && m.d !== d ? d : null;
    if (np == null && nd == null) same.push(m.g); else changes.push({m, p: np, d: nd});
  });
  const fmt = v => v == null ? '–' : nf2.format(v);
  const rowsHtml = changes.map(c => `<tr><td><b>${esc(c.m.g)}</b></td>
    <td class="r">${c.d != null ? `<span class="old">${fmt(c.m.d)}</span> → <span class="new">${fmt(c.d)}</span>` : fmt(c.m.d)}</td>
    <td class="r">${c.p != null ? `<span class="old">${fmt(c.m.p)}${c.m.esempio ? ' es.' : ''}</span> → <span class="new">${fmt(c.p)}</span>` : fmt(c.m.p)}</td></tr>`).join('');
  const addHtml = adds.map((a, i) => `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="add-${i}" data-add="${i}"> <span><b>${esc(a.g)}</b> · ${a.d != null ? fmt(a.d) + ' g/cm³' : 'peso specifico mancante'} · ${a.p != null ? fmt(a.p) + ' €/kg' : 'prezzo mancante'}</span></label>`).join('');
  openModal(`
    <h3>Importa listino</h3>
    <p class="calc" style="margin:0">Letto il foglio “${esc(t.sheet)}” di <b>${esc(file.name)}</b>: ${t.rows.length} righe. Controlla le modifiche prima di salvarle.</p>
    ${changes.length ? `<div class="diffbox"><table class="diff"><thead><tr><th>Materiale</th><th class="r">Peso spec. g/cm³</th><th class="r">€/kg</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>` : '<p class="calc" style="margin:0">Nessun prezzo o peso specifico diverso da quelli già salvati.</p>'}
    ${adds.length ? `<div style="display:grid;gap:6px"><b>Materiali nel file che non esistono ancora</b><span class="calc">Spunta quelli da aggiungere all'anagrafica. Gli altri vengono ignorati: controlla che non siano lo stesso materiale scritto in modo diverso.</span>${addHtml}</div>` : ''}
    ${same.length ? `<p class="calc" style="margin:0">${same.length} materiali invariati.</p>` : ''}
    ${bad.length ? `<p class="err" style="margin:0">Ignorate: ${esc(bad.join('; '))}</p>` : ''}
    <div class="err" id="iErr"></div>
    <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button>${changes.length || adds.length ? `<button class="btn primary" type="button" id="iOk">Applica ${changes.length} modifiche</button>` : ''}</div>`);
  const ok = $('iOk'); if (!ok) return;
  const label = () => { const k = modal.querySelectorAll('[data-add]:checked').length; ok.textContent = `Applica ${changes.length} modifiche` + (k ? ` e aggiungi ${k}` : ''); };
  modal.addEventListener('change', label, {signal: modalAC.signal});
  ok.onclick = async () => {
    ok.disabled = true; ok.textContent = 'Salvataggio…';
    try {
      for (const c of changes) {
        const patch = {}; if (c.p != null) { patch.prezzo_kg = c.p; patch.prezzo_esempio = false; } if (c.d != null) patch.peso_specifico = c.d;
        const {data, error} = await S.sb.from('materiali').update(patch).eq('grado', c.m.g).select('grado');
        if (error) throw error; if (!data.length) throw new Error('permission denied');
      }
      const sel = [...modal.querySelectorAll('[data-add]:checked')].map(x => adds[+x.dataset.add]);
      let ord = S.mats.reduce((a, m) => Math.max(a, m.ord || 0), 0);
      if (sel.length) {
        const {error} = await S.sb.from('materiali').insert(sel.map(a => ({grado: a.g, famiglia: a.fam, peso_specifico: a.d, prezzo_kg: a.p, note: 'aggiunto da import', ordine: ++ord})));
        if (error) throw error;
      }
      closeModal(); toast(`Listino importato: ${changes.length} materiali aggiornati${sel.length ? `, ${sel.length} aggiunti` : ''}`); refresh('materiali');
    } catch (e) { $('iErr').textContent = errMsg(e); ok.disabled = false; label(); }
  };
}

/* ---------------- eventi ---------------- */
/* ---------------- navigazione: home → sezione A (sfridi) / B (inventario) / utenti ---------------- */
const SEZ = {
  A: {nome: 'Gestione sfridi', badge: 'B', schede: ['mag', 'mov', 'mat', 'chk'], hash: '#sfridi'},
  B: {nome: 'Inventario', badge: 'A', schede: ['inv'], hash: '#inventario'},
  U: {nome: 'Utenti', badge: 'U', schede: ['usr'], hash: '#utenti'},
};
const NAV = {sec: 'home', tab: {A: 'mag', B: 'inv', U: 'usr'}};
function secDaHash() {
  const h = location.hash.split('/');
  const sec = Object.keys(SEZ).find(k => SEZ[k].hash === h[0]);
  return sec ? [sec, SEZ[sec].schede.includes(h[1]) ? h[1] : null] : ['home', null];
}
function go(sec, tab) {
  if (!SEZ[sec]) sec = 'home';
  if (sec === 'U' && !S.resp) sec = 'home';
  const cambiaSez = sec !== NAV.sec;
  NAV.sec = sec; if (tab && sec !== 'home') NAV.tab[sec] = tab;
  document.body.dataset.sec = sec;
  $('home').hidden = sec !== 'home';
  ['A', 'B', 'U'].forEach(k => $('sec' + k).hidden = k !== sec);
  const nav = $('tabs'); nav.hidden = sec === 'home';
  const attiva = sec === 'home' ? '' : NAV.tab[sec];
  nav.querySelectorAll('[data-tab]').forEach(b => { b.hidden = b.dataset.sec !== sec; b.setAttribute('aria-selected', b.dataset.tab === attiva); });
  ['mag', 'mov', 'mat', 'chk', 'inv', 'usr'].forEach(t => $('p-' + t).hidden = t !== attiva);
  document.body.classList.toggle('una-scheda', sec !== 'home' && SEZ[sec].schede.length < 2);
  $('secPill').hidden = sec === 'home';
  if (sec !== 'home') { $('secPillBadge').textContent = SEZ[sec].badge; $('secPillBadge').className = 'secbadge' + (sec === 'A' ? '' : ' b'); $('secPillName').textContent = SEZ[sec].nome; }
  document.querySelectorAll('#secSwitch [data-go]').forEach(b => b.setAttribute('aria-pressed', b.dataset.go === sec));
  const voluto = sec === 'home' ? '' : SEZ[sec].hash + (SEZ[sec].schede.length > 1 && attiva !== SEZ[sec].schede[0] ? '/' + attiva : '');
  if (location.hash !== voluto) { try { history[cambiaSez ? 'pushState' : 'replaceState'](null, '', voluto || location.pathname + location.search); } catch (e) { /* pagina dentro un riquadro che non permette di cambiare indirizzo */ } }
  if (sec === 'B' && window.Inventario) window.Inventario.apri();
  if (sec === 'U' && cambiaSez && S.loaded) refresh('profili');
  if (sec === 'home') renderHomeB();
  if (cambiaSez) scrollTo(0, 0);
}
addEventListener('popstate', () => { if (S.loaded) { const [s, t] = secDaHash(); go(s, t); } });
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) go(NAV.sec, b.dataset.tab); });
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b && S.loaded) go(b.dataset.go); });
$('goHome').onclick = () => { if (S.loaded) go('home'); };
$('secPill').onclick = () => go('home');

/* ---------------- home ---------------- */
function renderHomeA(lotti, kg, open, waiting) {
  $('homeA').innerHTML = `<span class="sc-stat"><b>${nf0.format(lotti)}</b><small>lotti</small></span>
    <span class="sc-stat"><b>${nf0.format(kg)}</b><small>kg a magazzino</small></span>
    <span class="sc-stat${open ? ' hl' : ''}"><b>${open}</b><small>da verificare</small></span>`;
  document.querySelector('.usercard').classList.toggle('attn', !!waiting);
  $('homeU').textContent = waiting ? `${waiting} ${waiting === 1 ? 'persona in attesa' : 'persone in attesa'} di approvazione` : 'Approva le persone nuove e assegna i ruoli';
  const nome = (S.prof && S.prof.nome) || '';
  $('homeDate').textContent = new Date().toLocaleDateString('it-IT', {weekday: 'long', day: 'numeric', month: 'long'}) + (nome ? ' · ' + nome : '');
}
async function renderHomeB() {
  const box = $('homeB'); if (!window.Inventario || !S.user) return;
  let sess;
  try { sess = await window.Inventario.riassunto(); } catch (e) { box.innerHTML = `<span class="sc-note">Non riesco a leggere gli inventari.</span>`; return; }
  const aperti = sess.filter(x => x.stato !== 'chiuso');
  const s = aperti[0];
  if (!s) {
    box.innerHTML = `<span class="sc-note">${sess.length ? `Nessun inventario aperto · ${sess.length} ${sess.length === 1 ? 'chiuso' : 'chiusi'}` : 'Nessun inventario ancora.'} ${S.resp ? 'Si parte importando l\'export di G7.' : 'Il responsabile deve prima importare l\'export di G7.'}</span>`;
    return;
  }
  const c = s.contate || 0, n = s.n_righe || 0, p = pct(c, n);
  box.innerHTML = `<span class="row"><b>${esc(s.nome_file)}</b><span>${nf0.format(c)} / ${nf0.format(n)}</span></span>
    <span class="target-bar"><span style="width:${p}%">${p}%</span></span>
    <span class="sc-note">Inventario aperto${aperti.length > 1 ? ` · altri ${aperti.length - 1} aperti` : ''}</span>`;
}

/* ---------------- tema chiaro / scuro ---------------- */
const scuroDiSistema = matchMedia('(prefers-color-scheme: dark)');
function segnaTema() {
  const t = document.documentElement.dataset.theme || (scuroDiSistema.matches ? 'dark' : 'light');
  document.querySelectorAll('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeSet === t));
}
document.querySelectorAll('[data-theme-set]').forEach(b => b.onclick = () => {
  document.documentElement.dataset.theme = b.dataset.themeSet;
  try { localStorage.setItem('alm-tema', b.dataset.themeSet); } catch (e) { /* memoria del browser non disponibile */ }
  segnaTema();
});
scuroDiSistema.addEventListener('change', segnaTema); segnaTema();

/* ---------------- forma del pezzo (pulsanti → select nascosto) ---------------- */
$('fFormaSeg').addEventListener('click', e => {
  const b = e.target.closest('[data-forma]'); if (!b) return;
  $('fFormaSeg').querySelectorAll('[data-forma]').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('fForma').value = b.dataset.forma; $('fForma').onchange();
});
$('formaChips').addEventListener('click', e => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  F.forma = b.dataset.f; document.querySelectorAll('#formaChips .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); renderRows();
});
$('q').addEventListener('input', e => { F.q = e.target.value.trim(); renderRows(); });
$('rows').addEventListener('click', e => { const b = e.target.closest('[data-pick],[data-qty]'); if (b) pickModal(b.dataset.pick || b.dataset.qty, 'qty' in b.dataset); });
$('chkList').addEventListener('click', async e => {
  const b = e.target.closest('[data-ok]'); if (!b) return; const l = S.lots.find(x => x.c === b.dataset.ok); if (!l) return;
  b.disabled = true;
  const {data, error} = await S.sb.from('lotti').update({verificato: !l.ok}).eq('codice', l.c).select('codice');
  if (error || !data.length) { toast(errMsg(error || {message: 'permission denied'})); b.disabled = false; return; }
  refresh('lotti');
});
$('matRows').addEventListener('change', async e => {
  const i = e.target.dataset.mi; if (i == null) return; const m = S.mats[i]; if (!m) return;
  const v = e.target.value === '' ? null : parseFloat(e.target.value);
  const patch = {[e.target.dataset.k]: v}; if (e.target.dataset.k === 'prezzo_kg') patch.prezzo_esempio = false;
  const {data, error} = await S.sb.from('materiali').update(patch).eq('grado', m.g).select('grado');
  if (error || !data.length) toast(errMsg(error || {message: 'permission denied'})); else toast(`${m.g} aggiornato`);
  refresh('materiali');
});
$('usrRows').addEventListener('input', e => {
  const id = e.target.dataset.draft; if (!id) return;
  (S.udraft[id] = S.udraft[id] || {ruolo: 'operatore'}).nome = e.target.value;
});
$('usrRows').addEventListener('change', async e => {
  const uid = e.target.dataset.uid; if (!uid || !e.target.dataset.k) return;
  const {data, error} = await S.sb.from('profili').update({[e.target.dataset.k]: e.target.value.trim()}).eq('id', uid).select('id');
  if (error || !data.length) toast(errMsg(error || {message: 'permission denied'})); else toast('Utente aggiornato');
  refresh('profili');
});
const conBloccato = () => S.users.some(u => 'bloccato' in u); // false finché non si esegue la migrazione 007
async function salvaUtente(u, patch, msg, btn) {
  if (!conBloccato()) delete patch.bloccato;
  if (btn) btn.disabled = true;
  const {data, error} = await S.sb.from('profili').update(patch).eq('id', u.id).select('id');
  if (error || !data.length) { toast(errMsg(error || {message: 'permission denied'})); if (btn) btn.disabled = false; }
  else { toast(msg); delete S.udraft[u.id]; }
  await refresh('profili');
}
function confermaBlocco(u, rifiuto) {
  if (rifiuto && !conBloccato()) { toast(errMsg({message: 'column bloccato does not exist'})); return; } // senza 007 "rifiutato" e "in attesa" sono la stessa cosa
  openModal(`<h3>${rifiuto ? 'Rifiutare' : 'Togliere l\'accesso a'} ${esc(u.nome || u.email)}?</h3>
    <p class="calc" style="margin:0">${rifiuto ? 'La persona non potrà entrare nell\'app.' : 'Non potrà più entrare nell\'app; i conteggi e i movimenti che ha registrato restano.'} Finisce tra i <b>Bloccati</b>, da dove la puoi riattivare quando vuoi.</p>
    <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button><button class="btn primary" type="button" id="uBlk">${rifiuto ? 'Rifiuta' : 'Togli accesso'}</button></div>`);
  $('uBlk').onclick = async () => { closeModal(); await salvaUtente(u, {attivo: false, bloccato: true}, rifiuto ? `${u.email} rifiutato` : `Accesso tolto a ${u.email}`); };
}
$('usrRows').addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const u = S.users.find(x => x.id === (t.dataset.ok || t.dataset.rej || t.dataset.block || t.dataset.uid || t.dataset.cred || t.dataset.del)); if (!u) return;
  if (t.dataset.cred) { credenzialiModal(u); return; }
  if (t.dataset.del) { eliminaModal(u); return; }
  if (t.dataset.ruolo) {
    if (t.getAttribute('aria-pressed') === 'true') return;
    if (inAttesa(u)) { (S.udraft[u.id] = S.udraft[u.id] || {nome: u.nome || ''}).ruolo = t.dataset.ruolo; renderUsers(); return; }
    await salvaUtente(u, {ruolo: t.dataset.ruolo}, `${u.email} ora è ${RUOLI[t.dataset.ruolo].toLowerCase()}`);
  } else if (t.dataset.ok) {
    const d = S.udraft[u.id] || {}, ruolo = inAttesa(u) ? (d.ruolo || 'operatore') : u.ruolo;
    const patch = {attivo: true, bloccato: false, ruolo};
    if (inAttesa(u) && (d.nome || '').trim()) patch.nome = d.nome.trim();
    await salvaUtente(u, patch, `Approvato: ${u.email} può entrare come ${RUOLI[ruolo].toLowerCase()}`, t);
  } else if (t.dataset.rej) confermaBlocco(u, true);
  else if (t.dataset.block) confermaBlocco(u, false);
});
/* ---- aggiungere, cambiare email/password, eliminare (funzioni del database 008, solo responsabile) ---- */
function generaPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = new Uint32Array(10);
  crypto.getRandomValues(r); return Array.from(r, n => abc[n % abc.length]).join('');
}
const campoPwd = (id, lab) => `<div class="field wide"><label for="${id}">${lab}</label>
  <div class="pwdrow"><input id="${id}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" minlength="8"><button class="btn small" type="button" data-gen="${id}">Genera</button></div></div>`;
function collegaGenera() {
  modal.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => { const i = $(b.dataset.gen); i.value = generaPassword(); i.focus(); });
}
function credenzialiFinali(titolo, email, pwd, nota) {
  const testo = `Email: ${email}\nPassword: ${pwd}`;
  openModal(`<h3>${esc(titolo)}</h3>
    <p class="calc" style="margin:0">${esc(nota)} <b>La password non verrà più mostrata</b>: copiala e comunicala alla persona (poi potrà cambiarla da “Il tuo account”).</p>
    <div class="lotcard"><span class="calc">Email</span><b>${esc(email)}</b><span class="calc">Password</span><b class="mono">${esc(pwd)}</b></div>
    <div class="actions"><button class="btn" type="button" id="cpCopy">Copia email e password</button><button class="btn primary" type="button" data-close>Fatto</button></div>`);
  $('cpCopy').onclick = async () => { try { await navigator.clipboard.writeText(testo); toast('Copiato'); } catch { toast('Non riesco a copiare: selezionali a mano'); } };
}
function aggiungiModal() {
  let ruolo = 'operatore';
  openModal(`<h3>Aggiungi una persona</h3>
    <p class="calc" style="margin:0">Crea il login e lo attiva subito: la persona può entrare con questa email e password.</p>
    <div class="fields stack">
      <div class="field wide"><label for="nuEmail">Email</label><input id="nuEmail" type="email" autocomplete="off" autocapitalize="off" placeholder="nome@azienda.it"></div>
      <div class="field wide"><label for="nuNome">Nome e cognome</label><input id="nuNome" type="text" autocomplete="off" placeholder="(facoltativo)"></div>
      ${campoPwd('nuPwd', 'Password (almeno 8 caratteri)')}
      <div class="field"><span class="lab">Ruolo</span><div class="useg full" id="nuRuolo" role="group" aria-label="Ruolo">${Object.entries(RUOLI).map(([k, n]) => `<button type="button" data-r="${k}" aria-pressed="${k === ruolo}">${n}</button>`).join('')}</div></div>
    </div>
    <div class="err" id="nuErr"></div>
    <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button><button class="btn primary" type="button" id="nuOk">Crea persona</button></div>`);
  collegaGenera(); $('nuPwd').value = generaPassword();
  $('nuRuolo').onclick = e => { const b = e.target.closest('button'); if (!b) return; ruolo = b.dataset.r; $('nuRuolo').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  $('nuOk').onclick = async () => {
    const email = $('nuEmail').value.trim(), pwd = $('nuPwd').value, nome = $('nuNome').value.trim(), b = $('nuOk');
    $('nuErr').textContent = '';
    if (!email) { $('nuErr').textContent = 'Scrivi l\'email.'; return; }
    if (pwd.length < 8) { $('nuErr').textContent = 'La password deve avere almeno 8 caratteri.'; return; }
    b.disabled = true;
    const {error} = await S.sb.rpc('crea_utente', {p_email: email, p_password: pwd, p_nome: nome, p_ruolo: ruolo});
    if (error) { $('nuErr').textContent = errMsg(error); b.disabled = false; return; }
    refresh('profili');
    credenzialiFinali('Persona creata', email.toLowerCase(), pwd, `${nome || email} può entrare come ${RUOLI[ruolo].toLowerCase()}.`);
  };
}
function credenzialiModal(u) {
  const me = u.id === S.user.id;
  openModal(`<h3>Email e password · ${esc(u.nome || u.email)}</h3>
    <div class="fields stack">
      <div class="field wide"><label for="crEmail">Email di accesso</label><input id="crEmail" type="email" autocomplete="off" autocapitalize="off" value="${esc(u.email)}"></div>
      ${campoPwd('crPwd', 'Nuova password (lascia vuoto per non cambiarla)')}
    </div>
    <p class="calc" style="margin:0">${me ? 'Stai cambiando i tuoi dati di accesso.' : 'Se cambi la password, la persona viene scollegata da dove è già entrata e deve rientrare con quella nuova.'}</p>
    <div class="err" id="crErr"></div>
    <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button><button class="btn primary" type="button" id="crOk">Salva</button></div>`);
  collegaGenera();
  $('crOk').onclick = async () => {
    const email = $('crEmail').value.trim().toLowerCase(), pwd = $('crPwd').value, b = $('crOk');
    $('crErr').textContent = '';
    const camb = email !== u.email, conPwd = pwd !== '';
    if (!camb && !conPwd) { closeModal(); return; }
    if (conPwd && pwd.length < 8) { $('crErr').textContent = 'La password deve avere almeno 8 caratteri.'; return; }
    b.disabled = true;
    if (camb) {
      const {error} = await S.sb.rpc('cambia_email_utente', {p_id: u.id, p_email: email});
      if (error) { $('crErr').textContent = errMsg(error); b.disabled = false; return; }
    }
    if (conPwd) {
      const {error} = await S.sb.rpc('cambia_password_utente', {p_id: u.id, p_password: pwd});
      if (error) { $('crErr').textContent = (camb ? 'L\'email è cambiata, ma la password no: ' : '') + errMsg(error); b.disabled = false; if (camb) refresh('profili'); return; }
    }
    refresh('profili');
    if (conPwd) credenzialiFinali('Dati di accesso aggiornati', email, pwd, 'Nuova password impostata.');
    else { closeModal(); toast('Email aggiornata'); }
  };
}
function eliminaModal(u) {
  openModal(`<h3>Eliminare ${esc(u.nome || u.email)}?</h3>
    <p class="calc" style="margin:0">Il login viene cancellato e la persona non potrà più entrare. I movimenti e i conteggi che ha registrato <b>restano</b>. Non si può annullare: se vuoi solo impedirle l'accesso, usa <b>Togli accesso</b> (si può riattivare).</p>
    <div class="err" id="elErr"></div>
    <div class="actions"><button class="btn ghost" type="button" data-close>Annulla</button><button class="btn danger" type="button" id="elOk">Elimina definitivamente</button></div>`);
  $('elOk').onclick = async () => {
    const b = $('elOk'); b.disabled = true;
    const {error} = await S.sb.rpc('elimina_utente', {p_id: u.id});
    if (error) { $('elErr').textContent = errMsg(error); b.disabled = false; return; }
    closeModal(); toast(`${u.email} eliminato`); delete S.udraft[u.id]; refresh('profili');
  };
}
$('usrAdd').onclick = aggiungiModal;
$('usrReload').onclick = async () => {
  const b = $('usrReload'); b.disabled = true; S.nuoviVisti = 0;
  await refresh('profili'); b.disabled = false;
  if (!S.nuoviVisti) toast('Elenco aggiornato: nessuna persona nuova');
};
$('btnLoad').onclick = loadModal;
$('btnExport').onclick = exportAll;
$('btnTemplate').onclick = exportTemplate;
$('btnAccount').onclick = accountModal;
$('fileImport').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); });
const fF = $('fForma');
fF.onchange = () => {
  const f = fF.value;
  document.querySelectorAll('.dimL').forEach(e => e.hidden = f !== 'LASTRA');
  document.querySelectorAll('.dimT').forEach(e => e.hidden = f === 'LASTRA');
  document.querySelectorAll('.dimU').forEach(e => e.hidden = f !== 'TUBO');
};
$('finder').addEventListener('submit', e => {
  e.preventDefault(); const n = id => +$(id).value || 0;
  F.fit = {forma: fF.value, grado: $('fGrado').value, sp: n('fSp'), la: n('fLa'), de: n('fDe'), di: n('fDi'), lu: n('fLu')};
  $('fClear').hidden = false; renderRows();
});
$('fClear').onclick = () => { F.fit = null; $('fClear').hidden = true; renderRows(); };

/* ---------------- accesso ---------------- */
$('login').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('lEmail').value.trim(), password = $('lPwd').value;
  $('lErr').textContent = ''; $('lOk').textContent = '';
  if (!password) { $('lErr').textContent = 'Inserisci la password, oppure usa il link via email qui sotto.'; return; }
  $('lGo').disabled = true;
  const {error} = await S.sb.auth.signInWithPassword({email, password});
  $('lGo').disabled = false;
  if (error) $('lErr').textContent = errMsg(error);
});
$('lLink').onclick = async () => {
  const email = $('lEmail').value.trim();
  $('lErr').textContent = ''; $('lOk').textContent = '';
  if (!email) { $('lErr').textContent = 'Scrivi prima la tua email.'; $('lEmail').focus(); return; }
  const {error} = await S.sb.auth.signInWithOtp({email, options: {shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname}});
  if (error) $('lErr').textContent = errMsg(error);
  else $('lOk').textContent = 'Ti abbiamo mandato un link: aprilo da questo dispositivo per entrare. Poi da “Account” puoi impostare una password.';
};

function stopLive() {
  if (S.channel) { S.sb.removeChannel(S.channel); S.channel = null; }
  if (S.poll) { clearInterval(S.poll); S.poll = null; }
}
function startLive() {
  stopLive();
  const ch = S.sb.channel('magazzino');
  ['lotti', 'materiali', 'movimenti', 'profili'].forEach(t => ch.on('postgres_changes', {event: '*', schema: 'public', table: t}, () => refresh(t)));
  ch.subscribe(status => {
    if (status === 'SUBSCRIBED') { sync('live', 'Dati condivisi · aggiornati in tempo reale'); if (S.poll) { clearInterval(S.poll); S.poll = null; } }
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      sync('busy', 'Aggiornamento automatico in pausa: i dati si ricaricano ogni 30 secondi');
      if (!S.poll) S.poll = setInterval(() => refresh('lotti', 'materiali', 'movimenti', 'profili'), 30000);
    }
  });
  S.channel = ch;
}

async function enter(session) {
  S.user = session.user; S.loaded = false;
  sync('busy', 'Caricamento del magazzino…');
  const {data: prof, error} = await S.sb.from('profili').select('*').eq('id', S.user.id).maybeSingle();
  if (error) { gate('Errore di collegamento', errMsg(error)); sync('off', 'Non collegato'); return; }
  if (!prof || !prof.attivo) {
    const bloccato = !!(prof && prof.bloccato);
    sync('off', bloccato ? 'Accesso non autorizzato' : 'Accesso in attesa');
    gate(bloccato ? 'Accesso non autorizzato' : 'Account in attesa di approvazione',
      bloccato ? `Sei entrato come ${S.user.email}, ma questo utente non è abilitato. Se pensi sia un errore, parlane con il responsabile del magazzino.`
        : `Sei entrato come ${S.user.email}. Il responsabile del magazzino deve approvarti dalla sezione “Utenti”. Questa pagina controlla da sola ogni 20 secondi: appena vieni approvato, entri.`,
      `<div class="actions" style="justify-content:flex-start"><button class="btn" type="button" onclick="location.reload()">Ricarica</button><button class="btn ghost" type="button" id="gOut">Esci</button></div>`);
    $('gOut').onclick = () => S.sb.auth.signOut();
    clearInterval(S.attesa);
    if (!bloccato) S.attesa = setInterval(async () => {
      const {data} = await S.sb.from('profili').select('attivo').eq('id', S.user.id).maybeSingle();
      if (data && data.attivo) { clearInterval(S.attesa); enter(session); }
    }, 20000);
    return;
  }
  clearInterval(S.attesa);
  S.prof = prof; S.resp = prof.ruolo === 'responsabile';
  document.body.classList.toggle('resp', S.resp);
  $('whoName').textContent = prof.nome || S.user.email;
  $('whoRole').textContent = S.resp ? 'Responsabile' : 'Operatore';
  $('whoInit').textContent = (prof.nome || S.user.email).replace(/[^\p{L}\s.@_-]/gu, '').split(/[\s.@_-]+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('');
  try {
    await Promise.all([loadLots(), loadMats(), loadMovs(), loadUsers()]);
  } catch (e) { gate('Errore di collegamento', errMsg(e)); sync('off', 'Non collegato'); return; }
  S.loaded = true; show('app'); renderAll(); startLive();
  { const [sz, tb] = secDaHash(); NAV.sec = null; go(sz, tb); }
}
function leave() {
  stopLive(); clearInterval(S.attesa);
  Object.assign(S, {user: null, prof: null, resp: false, lots: [], mats: [], movs: [], users: [], loaded: false});
  document.body.classList.remove('resp');
  closeModal();
  sync('off', 'Non collegato'); show('login');
}

/* Il piano gratuito di Supabase mette in pausa il progetto se resta inattivo per giorni: una volta al giorno
   (quando qualcuno apre l'app) mandiamo una richiesta leggera. In più c'è un controllo automatico su GitHub
   (.github/workflows/tieni-sveglio-supabase.yml) che lo fa anche quando nessuno usa l'app. */
function tieniSvegliaDb() {
  try {
    const k = 'supabase-ultimo-ping', ora = Date.now();
    if (ora - (+localStorage.getItem(k) || 0) < 20 * 3600 * 1000) return;
    localStorage.setItem(k, String(ora));
    S.sb.rpc('ping').then(r => { if (r && r.error) localStorage.removeItem(k); }, () => localStorage.removeItem(k));
  } catch (e) { /* non è importante: riprova al prossimo giro */ }
}

(async function boot() {
  const C = window.APP_CONFIG || {};
  if (!window.supabase || !C.SUPABASE_URL || /INSERISCI/.test(C.SUPABASE_URL) || !C.SUPABASE_ANON_KEY || /INSERISCI/.test(C.SUPABASE_ANON_KEY)) {
    sync('off', 'Configurazione mancante');
    gate('Configurazione mancante', window.supabase
      ? 'Apri il file config.js e inserisci Project URL e chiave del progetto Supabase (vedi README).'
      : 'Non riesco a caricare le librerie necessarie. Controlla la connessione e ricarica la pagina.');
    return;
  }
  S.sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
  tieniSvegliaDb(); setInterval(tieniSvegliaDb, 6 * 3600 * 1000);
  let current; // undefined finché non arriva il primo stato (anche "nessun accesso")
  S.sb.auth.onAuthStateChange((event, session) => {
    const uid = session && session.user ? session.user.id : null;
    if (uid === current) return;
    current = uid;
    if (uid) setTimeout(() => enter(session), 0); else leave();
  });
})();

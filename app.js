'use strict';
/* Meu Bolso — controle de finanças pessoais (100% no navegador, dados em localStorage) */

// ---------- Utilidades ----------
const KEY = 'meubolso:v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const round2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
const money = v => BRL.format(round2(v || 0));
const sum = (arr, f = x => x.amount) => round2(arr.reduce((s, x) => s + (Number(typeof f === 'function' ? f(x) : x[f]) || 0), 0));
const pad = n => String(n).padStart(2, '0');
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function parseMoney(str) {
  if (typeof str === 'number') return round2(str);
  str = String(str || '').trim().replace(/[R$\s]/g, '');
  if (str.includes(',')) str = str.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(str);
  return isNaN(n) ? NaN : round2(n);
}
const fmtInput = v => (v || v === 0) ? String(round2(v)).replace('.', ',') : '';
function today() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
const monthOf = d => d.slice(0, 7);
function addMonthsKey(key, n) {
  let [y, m] = key.split('-').map(Number);
  m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1;
  return `${y}-${pad(m)}`;
}
const daysIn = (y, m) => new Date(y, m, 0).getDate();
function dateIn(key, day) { const [y, m] = key.split('-').map(Number); return `${key}-${pad(Math.min(day, daysIn(y, m)))}`; }
function addMonthsDate(date, n, day) { const d = Number(date.slice(8, 10)); return dateIn(addMonthsKey(monthOf(date), n), day ?? d); }
const monthEnd = key => dateIn(key, 31);
function monthLabel(key) { const [y, m] = key.split('-'); return `${MONTHS[m - 1]} ${y}`; }
function shortMonth(key) { const [y, m] = key.split('-'); return `${MONTHS_SHORT[m - 1]}/${y.slice(2)}`; }
function fmtDate(d) { const [y, m, dd] = d.split('-'); return `${dd}/${m}/${y}`; }
function dayLabel(d) {
  const t = today();
  if (d === t) return 'Hoje';
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d === `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`) return 'Ontem';
  const dt = new Date(d + 'T12:00:00');
  return `${WEEKDAYS[dt.getDay()]}, ${Number(d.slice(8))} de ${MONTHS[dt.getMonth()]}`;
}

// ---------- Dados ----------
const COLORS = ['#0f9d75', '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#eab308', '#14b8a6', '#64748b', '#a16207', '#0ea5e9', '#22c55e'];
const EMOJIS = ['🍽️', '🛒', '🏠', '💡', '🚗', '🚌', '💊', '📚', '🎮', '🛍️', '🛵', '📺', '👕', '✈️', '🐶', '💇', '🎁', '💼', '💻', '📈', '💰', '🏦', '📦', '🧾', '⛽', '🍺', '☕', '🏋️', '👶', '🔧'];

function defaults() {
  const c = (name, type, icon, color) => ({ id: uid(), name, type, icon, color });
  const d = {
    version: 1,
    accounts: [{ id: uid(), name: 'Carteira', type: 'Carteira', initial: 0, color: '#0f9d75' }],
    cards: [],
    categories: [
      c('Alimentação', 'expense', '🍽️', '#f97316'), c('Mercado', 'expense', '🛒', '#22c55e'),
      c('Moradia', 'expense', '🏠', '#8b5cf6'), c('Contas da casa', 'expense', '💡', '#eab308'),
      c('Transporte', 'expense', '🚗', '#3b82f6'), c('Saúde', 'expense', '💊', '#ef4444'),
      c('Educação', 'expense', '📚', '#0ea5e9'), c('Lazer', 'expense', '🎮', '#ec4899'),
      c('Compras', 'expense', '🛍️', '#a16207'), c('Delivery', 'expense', '🛵', '#f43f5e'),
      c('Assinaturas', 'expense', '📺', '#14b8a6'), c('Outros', 'expense', '📦', '#64748b'),
      c('Salário', 'income', '💼', '#12a150'), c('Freelance', 'income', '💻', '#0ea5e9'),
      c('Investimentos', 'income', '📈', '#8b5cf6'), c('Presente', 'income', '🎁', '#ec4899'),
      c('Outras receitas', 'income', '💰', '#64748b'),
    ],
    transactions: [],
    recurrences: [],
    budgets: [],
    goals: [],
    settings: { theme: 'auto' },
  };
  d.categories.forEach((x, i) => { x.ord = i + 1; });
  return d;
}
function loadSettings() { try { return JSON.parse(localStorage.getItem(KEY + ':settings')) || null; } catch (e) { return null; } }
function saveSettings() { try { localStorage.setItem(KEY + ':settings', JSON.stringify(S.settings)); } catch (e) {} }
function load() {
  const base = defaults();
  let d = null;
  try { const raw = localStorage.getItem(KEY); if (raw) d = JSON.parse(raw); } catch (e) { console.error(e); }
  const out = d ? { ...base, ...d } : base;
  out.settings = { ...base.settings, ...(d?.settings || {}), ...(loadSettings() || {}) };
  return out;
}
let S = load();
function save() {
  if (sync.mode === 'shared') return pushChanges();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Não foi possível salvar: armazenamento cheio?'); }
}

// ---------- Sincronização ----------
// No GitHub Pages: Firebase (login Google). Dentro do Claude: banco compartilhado do próprio Claude.
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyA1KtQ2O7abV5Q47Qp1QtPrASL4CbhT5lg',
  authDomain: 'meu-bolso-igorchade.firebaseapp.com',
  projectId: 'meu-bolso-igorchade',
  storageBucket: 'meu-bolso-igorchade.firebasestorage.app',
  messagingSenderId: '608633604779',
  appId: '1:608633604779:web:79464a145fcc0974d345ee',
};
// Quem pode usar (a proteção de verdade está nas regras do Firestore)
const ALLOWED_EMAILS = ['igorochadomingues@gmail.com', 'angelicareisdapaixao505@gmail.com'];
const COLS = ['accounts', 'cards', 'categories', 'transactions', 'recurrences', 'budgets', 'goals'];
const sync = { mode: 'local', db: null, ready: false, last: {}, loaded: new Set(), fresh: new Set(), pendingLocal: null, state: '', gate: null, user: null, backend: null };
const clean = o => JSON.parse(JSON.stringify(o));
function dbWrite(fn) {
  Promise.resolve().then(fn).catch(err => {
    console.error(err); setSync('error');
    toast('Não foi possível salvar na nuvem. Verifique se você tem permissão para editar.');
  });
}
function pushChanges() {
  if (!sync.ready) return;
  for (const col of COLS) {
    const last = sync.last[col] || (sync.last[col] = new Map());
    const seen = new Set();
    for (const item of S[col]) {
      seen.add(item.id);
      const json = JSON.stringify(item);
      if (last.get(item.id) !== json) { last.set(item.id, json); const data = clean(item); dbWrite(() => sync.db.doc(`${col}/${item.id}`).set(data)); }
    }
    for (const id of [...last.keys()]) if (!seen.has(id)) { last.delete(id); dbWrite(() => sync.db.doc(`${col}/${id}`).delete()); }
  }
}
function sortCol(col, arr) {
  if (col === 'transactions') return;
  arr.sort((a, b) => (a.ord ?? 1e15) - (b.ord ?? 1e15) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
function applySnap(col, snap) {
  const old = new Map(S[col].map(o => [o.id, o]));
  const last = new Map(), arr = [];
  for (const d of snap.docs) {
    const fresh = clean({ ...d.data(), id: d.data().id || d.id });
    let o = old.get(fresh.id);
    if (o) { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, fresh); } else o = fresh;
    arr.push(o); last.set(o.id, JSON.stringify(o));
  }
  sortCol(col, arr);
  S[col] = arr; sync.last[col] = last; sync.loaded.add(col);
  if (!snap.metadata || !snap.metadata.fromCache) sync.fresh.add(col);
}
let renderTimer;
function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => {
    const a = document.activeElement;
    if (a && a.closest && a.closest('#view') && a.matches('input,textarea')) return scheduleRender();
    render();
  }, 80);
}
const SYNC_LABEL = {
  local: '📱 Salvo só neste aparelho', connecting: '⏳ Conectando…', loading: '⏳ Carregando dados…',
  shared: '☁️ Sincronizado', slow: '⏳ Demorando para carregar…', error: '⚠️ Erro ao sincronizar',
};
function setSync(state) {
  sync.state = state;
  const el = document.getElementById('sync');
  if (el) { el.textContent = SYNC_LABEL[state] || ''; el.className = 'sync-badge ' + state; }
}
async function initShared() {
  if (window.firebase && FIREBASE_CONFIG.apiKey) return initFirebase();
  for (let i = 0; i < 30 && !(window.claude && window.claude.use); i++) await new Promise(r => setTimeout(r, 100));
  if (!(window.claude && window.claude.use)) return setSync('local');
  setSync('connecting');
  let db = null;
  try { db = await window.claude.use('db'); } catch (e) { console.error(e); }
  if (!db) return setSync('local');
  sync.backend = 'claude';
  startShared(db);
}
const localOnly = () => { try { return localStorage.getItem(KEY + ':local') === '1'; } catch (e) { return false; } };
function initFirebase() {
  sync.backend = 'firebase';
  firebase.initializeApp(FIREBASE_CONFIG);
  const fdb = firebase.firestore();
  fdb.enablePersistence({ synchronizeTabs: true }).catch(() => {});
  const base = fdb.collection('casa').doc('principal');
  const adapter = {
    collection: c => ({ onSnapshot: (next, err) => base.collection(c).onSnapshot(next, err) }),
    doc: p => { const [c, id] = p.split('/'); return base.collection(c).doc(id); },
  };
  setSync('connecting');
  firebase.auth().onAuthStateChanged(user => {
    sync.user = user;
    if (!user) {
      if (sync.mode === 'shared') return location.reload();
      if (localOnly()) { sync.gate = null; setSync('local'); return render(); }
      sync.gate = 'login'; setSync(''); return render();
    }
    if (!ALLOWED_EMAILS.includes(String(user.email || '').toLowerCase())) { sync.gate = 'denied'; setSync(''); return render(); }
    sync.gate = null;
    if (sync.mode !== 'shared') startShared(adapter);
  });
}
async function login() {
  const provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try { await firebase.auth().signInWithPopup(provider); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) return firebase.auth().signInWithRedirect(provider);
    if (e.code !== 'auth/popup-closed-by-user') toast('Não foi possível entrar: ' + (e.message || e.code));
  }
}
function startShared(db) {
  sync.db = db; sync.mode = 'shared';
  for (const c of COLS) S[c] = [];
  setSync('loading'); render();
  const timer = setTimeout(() => { if (!sync.ready) setSync('slow'); }, 10000);
  for (const col of COLS) {
    db.collection(col).onSnapshot(snap => {
      applySnap(col, snap);
      if (!sync.ready && sync.loaded.size === COLS.length) { sync.ready = true; clearTimeout(timer); setSync('shared'); checkMigration(); }
      scheduleRender();
    }, err => { console.error(err); clearTimeout(timer); setSync('error'); });
  }
}
// Dados que ficaram salvos só neste aparelho (antes da sincronização)
function localData() { try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
function migratedFlag() { try { return localStorage.getItem(KEY + ':enviado') === '1'; } catch (e) { return false; } }
function setMigratedFlag() { try { localStorage.setItem(KEY + ':enviado', '1'); } catch (e) {} }
function checkMigration() {
  const L = localData();
  const has = L && ((L.transactions || []).length || (L.cards || []).length || (L.goals || []).length || (L.budgets || []).length || (L.accounts || []).some(a => a.initial));
  sync.pendingLocal = !migratedFlag() && has ? L : null;
}
function mergeLocal(L) {
  const norm = x => String(x || '').trim().toLowerCase();
  const catMap = {}, accMap = {}, cardMap = {};
  for (const c of L.categories || []) {
    const m = S.categories.find(x => x.type === c.type && norm(x.name) === norm(c.name));
    if (m) catMap[c.id] = m.id; else { S.categories.push({ ...c }); catMap[c.id] = c.id; }
  }
  for (const a of L.accounts || []) {
    const m = S.accounts.find(x => norm(x.name) === norm(a.name));
    if (m) { accMap[a.id] = m.id; if (!m.initial && a.initial) m.initial = a.initial; } else { S.accounts.push({ ...a }); accMap[a.id] = a.id; }
  }
  for (const c of L.cards || []) {
    const m = S.cards.find(x => norm(x.name) === norm(c.name));
    if (m) cardMap[c.id] = m.id; else { S.cards.push({ ...c, accountId: accMap[c.accountId] ?? c.accountId }); cardMap[c.id] = c.id; }
  }
  const fix = o => ({ ...o,
    categoryId: o.categoryId ? (catMap[o.categoryId] ?? o.categoryId) : o.categoryId,
    accountId: o.accountId ? (accMap[o.accountId] ?? o.accountId) : o.accountId,
    toAccountId: o.toAccountId ? (accMap[o.toAccountId] ?? o.toAccountId) : o.toAccountId,
    cardId: o.cardId ? (cardMap[o.cardId] ?? o.cardId) : o.cardId });
  const ids = new Set(S.transactions.map(t => t.id));
  let n = 0;
  for (const t of L.transactions || []) if (!ids.has(t.id)) { S.transactions.push(fix(t)); n++; }
  for (const r of L.recurrences || []) if (!S.recurrences.some(x => x.id === r.id)) S.recurrences.push({ ...r, template: fix(r.template || {}) });
  for (const b of L.budgets || []) { const cid = catMap[b.categoryId] ?? b.categoryId; if (!S.budgets.some(x => x.categoryId === cid)) S.budgets.push({ ...b, categoryId: cid }); }
  for (const g of L.goals || []) if (!S.goals.some(x => x.id === g.id)) S.goals.push({ ...g });
  save();
  return n;
}

const accById = id => S.accounts.find(a => a.id === id);
const cardById = id => S.cards.find(c => c.id === id);
const catById = id => S.categories.find(c => c.id === id);
const goalById = id => S.goals.find(g => g.id === id);
const activeAccounts = () => S.accounts.filter(a => !a.archived);

// ---------- Regras de negócio ----------
// Chave da fatura = mês de vencimento (YYYY-MM)
function invoiceKeyFor(card, date) {
  const d = Number(date.slice(8, 10));
  let close = monthOf(date);
  if (d > card.closeDay) close = addMonthsKey(close, 1);
  return card.dueDay > card.closeDay ? close : addMonthsKey(close, 1);
}
function invoiceDates(card, key) {
  const closeMonth = card.dueDay > card.closeDay ? key : addMonthsKey(key, -1);
  return { close: dateIn(closeMonth, card.closeDay), due: dateIn(key, card.dueDay) };
}
const invoiceItems = (cardId, key) => S.transactions.filter(t => t.type === 'expense' && t.cardId === cardId && t.invoice === key);
const invoicePayments = (cardId, key) => S.transactions.filter(t => t.type === 'payment' && t.cardId === cardId && t.invoice === key);
function invoiceInfo(card, key) {
  const items = invoiceItems(card.id, key);
  const total = sum(items);
  const paid = sum(invoicePayments(card.id, key));
  const open = round2(Math.max(total - paid, 0));
  const { close, due } = invoiceDates(card, key);
  const t = today();
  let status = 'Aberta', cls = '';
  if (total > 0 && open <= 0) { status = 'Paga'; cls = 'ok'; }
  else if (total === 0) { status = t > close ? 'Sem gastos' : 'Aberta'; }
  else if (t > due) { status = 'Vencida'; cls = 'bad'; }
  else if (t > close) { status = 'Fechada'; cls = 'warn'; }
  return { items, total, paid, open, close, due, status, cls };
}
function cardUsed(card) {
  const purchases = sum(S.transactions.filter(t => t.type === 'expense' && t.cardId === card.id));
  const payments = sum(S.transactions.filter(t => t.type === 'payment' && t.cardId === card.id));
  return round2(Math.max(purchases - payments, 0));
}

function accountBalance(id, until = null, includePending = false) {
  const a = accById(id); if (!a) return 0;
  let b = Number(a.initial) || 0;
  for (const t of S.transactions) {
    if (!includePending && !t.paid) continue;
    if (until && t.date > until) continue;
    if (t.type === 'income' && t.accountId === id) b += t.amount;
    else if (t.type === 'expense' && !t.cardId && t.accountId === id) b -= t.amount;
    else if (t.type === 'transfer') { if (t.accountId === id) b -= t.amount; if (t.toAccountId === id) b += t.amount; }
    else if (t.type === 'payment' && t.accountId === id) b -= t.amount;
  }
  return round2(b);
}
const totalBalance = (until, pending) => round2(activeAccounts().reduce((s, a) => s + accountBalance(a.id, until, pending), 0));
function projectedBalance(key) {
  const end = monthEnd(key);
  let b = totalBalance(end, true);
  for (const c of S.cards) {
    const keys = new Set(S.transactions.filter(t => t.cardId === c.id && t.type === 'expense').map(t => t.invoice));
    for (const k of keys) { const inv = invoiceInfo(c, k); if (inv.due <= end) b -= inv.open; }
  }
  return round2(b);
}

const monthTx = key => S.transactions.filter(t => monthOf(t.date) === key);
function monthStats(key) {
  const tx = monthTx(key);
  const inc = tx.filter(t => t.type === 'income'), exp = tx.filter(t => t.type === 'expense');
  return {
    income: sum(inc), incomePaid: sum(inc.filter(t => t.paid)),
    expense: sum(exp), expensePaid: sum(exp.filter(t => t.paid || t.cardId)),
  };
}
function byCategory(key, type) {
  const map = new Map();
  for (const t of monthTx(key)) {
    if (t.type !== type) continue;
    const k = t.categoryId || '_none';
    map.set(k, round2((map.get(k) || 0) + t.amount));
  }
  return [...map.entries()].map(([id, total]) => {
    const c = catById(id);
    return { id, total, name: c ? c.name : 'Sem categoria', color: c ? c.color : '#94a3b8', icon: c ? c.icon : '❔' };
  }).sort((a, b) => b.total - a.total);
}
const spentInCategory = (catId, key) => sum(monthTx(key).filter(t => t.type === 'expense' && t.categoryId === catId));

function makeTx(base, date) {
  const t = { id: uid(), ...base, date };
  if (t.cardId) { const c = cardById(t.cardId); t.invoice = invoiceKeyFor(c, date); t.paid = true; t.accountId = null; }
  return t;
}
// Gera lançamentos fixos (recorrentes) até 12 meses à frente
function ensureRecurring() {
  if (sync.mode === 'shared' && (!sync.ready || sync.fresh.size < COLS.length)) return;
  const horizon = [addMonthsKey(monthOf(today()), 12), addMonthsKey(ui.month, 1)].sort().pop();
  let changed = false;
  for (const r of S.recurrences) {
    if (!r.active) continue;
    while (true) {
      const next = addMonthsDate(r.startDate, r.count, r.day);
      if (monthOf(next) > horizon) break;
      const id = `${r.id}-${r.count}`;
      if (!S.transactions.some(t => t.id === id)) S.transactions.push(makeTx({ ...r.template, id, paid: false, groupId: r.id, recurring: true }, next));
      r.count++; changed = true;
    }
  }
  if (changed) save();
}

// ---------- Estado da interface ----------
const ui = { month: monthOf(today()), filters: { type: 'all', cat: '', acc: '', q: '' }, reportType: 'expense', cardId: null };
const charts = {};
function destroyCharts() { for (const k in charts) { charts[k].destroy(); delete charts[k]; } }
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
function chart(id, cfg) {
  const el = document.getElementById(id);
  if (!el || !window.Chart) return;
  Chart.defaults.color = css('--muted'); Chart.defaults.borderColor = css('--border');
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  charts[id] = new Chart(el, cfg);
}

// ---------- Navegação ----------
const ROUTES = {
  dashboard: { label: 'Início', icon: '🏠', month: true },
  lancamentos: { label: 'Lançamentos', icon: '📋', month: true },
  cartoes: { label: 'Cartões', icon: '💳', month: true },
  contas: { label: 'Contas', icon: '🏦' },
  orcamentos: { label: 'Orçamentos', icon: '🎯', month: true },
  metas: { label: 'Metas', icon: '🏆' },
  relatorios: { label: 'Relatórios', icon: '📊', month: true },
  ajustes: { label: 'Ajustes', icon: '⚙️' },
  mais: { label: 'Mais', icon: '☰', hidden: true },
};
const BOTTOM = ['dashboard', 'lancamentos', 'cartoes', 'relatorios', 'mais'];
const route = () => { const r = location.hash.replace(/^#\/?/, ''); return ROUTES[r] ? r : 'dashboard'; };

function renderNav() {
  const r = route();
  $('#sidenav').innerHTML = Object.entries(ROUTES).filter(([, v]) => !v.hidden)
    .map(([k, v]) => `<a href="#${k}" class="${k === r ? 'active' : ''}"><span class="nav-ico">${v.icon}</span>${v.label}</a>`).join('');
  const inMore = ['contas', 'orcamentos', 'metas', 'ajustes', 'mais'].includes(r);
  $('#bottomnav').innerHTML = BOTTOM.map(k => {
    const v = ROUTES[k]; const on = k === r || (k === 'mais' && inMore);
    return `<a href="#${k}" class="${on ? 'active' : ''}"><span class="nav-ico">${v.icon}</span>${v.label}</a>`;
  }).join('');
}
function renderMonthNav(show) {
  $('#monthnav').innerHTML = show ? `
    <button class="icon-btn" data-month="-1" aria-label="Mês anterior">‹</button>
    <span class="label">${monthLabel(ui.month)}</span>
    <button class="icon-btn" data-month="1" aria-label="Próximo mês">›</button>
    ${ui.month !== monthOf(today()) ? '<button class="btn small" data-month="0">Hoje</button>' : ''}` : '';
}

function render() {
  ensureRecurring();
  destroyCharts();
  const r = route();
  $('#title').textContent = ROUTES[r].label;
  renderNav();
  renderMonthNav(ROUTES[r].month);
  if (sync.gate === 'login') {
    $('#view').innerHTML = `<div class="card" style="max-width:480px;margin:20px auto;text-align:center">
      <div class="empty"><span class="big">☁️</span><b>Entre para ver as contas da casa</b><br><span class="small">Com a sua conta Google, os dados ficam sincronizados em todos os aparelhos.</span></div>
      <button class="btn primary block" data-action="login">Entrar com Google</button>
      <p class="small muted">Ou <a href="#" data-action="local-only">usar só neste aparelho, sem sincronizar</a>.</p></div>`;
    return;
  }
  if (sync.gate === 'denied') {
    $('#view').innerHTML = `<div class="card" style="max-width:480px;margin:20px auto;text-align:center">${empty('🔒', `A conta <b>${esc(sync.user?.email || '')}</b> não tem acesso a estes dados.`)}
      <button class="btn block" data-action="logout">Entrar com outra conta</button></div>`;
    return;
  }
  if (sync.mode === 'shared' && !sync.ready) {
    $('#view').innerHTML = `<div class="card">${empty('☁️', sync.state === 'error' ? 'Não foi possível carregar os dados compartilhados. Verifique se você entrou na sua conta do Claude e se o app foi compartilhado com você.' : 'Carregando os dados compartilhados…')}</div>`;
    return;
  }
  $('#view').innerHTML = (r === 'dashboard' ? migrationBanner() : '') + VIEWS[r]();
  AFTER[r]?.();
}

// ---------- Componentes ----------
function txRow(t) {
  let icon = '❔', color = '#94a3b8', title = t.desc || '', sub = [], cls = '', sign = '';
  if (t.type === 'transfer') {
    icon = '🔁'; color = css('--info'); title = title || 'Transferência';
    sub.push(`${accById(t.accountId)?.name || '?'} → ${accById(t.toAccountId)?.name || '?'}`);
  } else if (t.type === 'payment') {
    icon = '💳'; color = '#6366f1'; title = title || 'Pagamento de fatura';
    sub.push(`${cardById(t.cardId)?.name || 'Cartão'} · ${accById(t.accountId)?.name || ''}`);
    cls = 'neg'; sign = '−';
  } else {
    const c = catById(t.categoryId);
    if (c) { icon = c.icon; color = c.color; }
    title = title || c?.name || (t.type === 'income' ? 'Receita' : 'Despesa');
    sub.push(c?.name || 'Sem categoria');
    sub.push(t.cardId ? `💳 ${cardById(t.cardId)?.name || ''}` : accById(t.accountId)?.name || '');
    if (t.installment) sub.push(`parcela ${t.installment.n}/${t.installment.total}`);
    if (t.recurring) sub.push('fixa');
    cls = t.type === 'income' ? 'pos' : 'neg'; sign = t.type === 'income' ? '+' : '−';
  }
  const canToggle = (t.type === 'income' || t.type === 'expense') && !t.cardId;
  const pending = canToggle && !t.paid;
  return `<div class="item clickable" data-edit-tx="${t.id}">
    <div class="ico" style="background:${color}22">${icon}</div>
    <div class="grow"><div class="title">${esc(title)}</div><div class="sub">${esc(sub.filter(Boolean).join(' · '))}${pending ? ' · <span class="badge warn">pendente</span>' : ''}</div></div>
    <div class="amount ${cls}">${sign} ${money(t.amount)}</div>
    ${canToggle ? `<button class="check ${t.paid ? 'on' : ''}" data-toggle-paid="${t.id}" title="${t.paid ? 'Marcar como pendente' : (t.type === 'income' ? 'Marcar como recebido' : 'Marcar como pago')}">✓</button>` : '<span style="width:26px"></span>'}
  </div>`;
}
const empty = (icon, text, btn = '') => `<div class="empty"><span class="big">${icon}</span>${text}${btn ? `<div class="mt">${btn}</div>` : ''}</div>`;
function progressBar(value, max) {
  const pct = max > 0 ? Math.min(value / max * 100, 100) : 0;
  const cls = max > 0 && value > max ? 'over' : pct >= 80 ? 'warn' : '';
  return `<div class="progress ${cls}"><span style="width:${pct}%"></span></div>`;
}
function catOptions(type, selected) {
  return S.categories.filter(c => c.type === type).map(c => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('');
}
function accOptions(selected, includeArchived = false) {
  return S.accounts.filter(a => includeArchived || !a.archived || a.id === selected).map(a => `<option value="${a.id}" ${a.id === selected ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
}

function migrationBanner() {
  const L = sync.pendingLocal; if (!L) return '';
  const n = (L.transactions || []).length;
  return `<div class="card" style="margin-bottom:14px;border-color:var(--primary)">
    <h3>📲 Dados salvos só neste aparelho</h3>
    <p class="small" style="margin-top:0">Antes da sincronização, este aparelho guardou ${n} lançamento(s)${(L.cards || []).length ? `, ${L.cards.length} cartão(ões)` : ''}${(L.goals || []).length ? `, ${L.goals.length} meta(s)` : ''}. Quer enviar para os dados compartilhados, para todo mundo ver?</p>
    <div class="actions" style="justify-content:flex-start"><button class="btn primary" data-action="migrate">Enviar para os dados compartilhados</button><button class="btn" data-action="migrate-dismiss">Agora não</button></div></div>`;
}

// ---------- Telas ----------
const VIEWS = {}, AFTER = {};

VIEWS.dashboard = () => {
  const st = monthStats(ui.month);
  const bal = totalBalance(today());
  const proj = projectedBalance(ui.month);
  const cats = byCategory(ui.month, 'expense');
  const pend = monthTx(ui.month).filter(t => (t.type === 'expense' || t.type === 'income') && !t.cardId && !t.paid).sort((a, b) => a.date.localeCompare(b.date));
  const invoicesDue = S.cards.map(c => ({ c, inv: invoiceInfo(c, ui.month) })).filter(x => x.inv.open > 0);
  const budgets = S.budgets.map(b => ({ b, c: catById(b.categoryId), spent: spentInCategory(b.categoryId, ui.month) })).filter(x => x.c).sort((a, b) => b.spent / b.b.amount - a.spent / a.b.amount).slice(0, 5);

  return `
  <div class="grid kpis">
    <div class="card kpi"><div class="k-label">Saldo em contas</div><div class="k-value ${bal < 0 ? 'neg' : ''}">${money(bal)}</div><div class="k-sub">Previsto no fim do mês: ${money(proj)}</div></div>
    <div class="card kpi"><div class="k-label">Receitas</div><div class="k-value pos">${money(st.income)}</div><div class="k-sub">Recebido: ${money(st.incomePaid)}</div></div>
    <div class="card kpi"><div class="k-label">Despesas</div><div class="k-value neg">${money(st.expense)}</div><div class="k-sub">Pago: ${money(st.expensePaid)}</div></div>
    <div class="card kpi"><div class="k-label">Balanço do mês</div><div class="k-value ${st.income - st.expense < 0 ? 'neg' : 'pos'}">${money(st.income - st.expense)}</div><div class="k-sub">Receitas − despesas</div></div>
  </div>
  <div class="grid two">
    <div class="card">
      <h3>Pendências do mês <span class="badge">${pend.length + invoicesDue.length}</span></h3>
      <div class="list">
        ${invoicesDue.map(({ c, inv }) => `<div class="item clickable" data-goto-card="${c.id}">
            <div class="ico" style="background:${c.color}33">💳</div>
            <div class="grow"><div class="title">Fatura ${esc(c.name)}</div><div class="sub">Vence ${fmtDate(inv.due)} · <span class="badge ${inv.cls}">${inv.status}</span></div></div>
            <div class="amount neg">${money(inv.open)}</div></div>`).join('')}
        ${pend.slice(0, 8).map(txRow).join('')}
        ${!pend.length && !invoicesDue.length ? empty('✅', 'Nada pendente neste mês.') : ''}
      </div>
    </div>
    <div class="card">
      <h3>Despesas por categoria <a class="link" href="#relatorios">Relatórios</a></h3>
      ${cats.length ? `<div class="chart-box"><canvas id="ch-cat"></canvas></div>
        <div class="legend">${cats.slice(0, 5).map(c => `<div class="row"><span class="dot" style="background:${c.color}"></span><span class="grow">${c.icon} ${esc(c.name)}</span><b>${money(c.total)}</b><span class="muted small">${Math.round(c.total / st.expense * 100)}%</span></div>`).join('')}</div>`
      : empty('🍩', 'Sem despesas neste mês.')}
    </div>
    <div class="card">
      <h3>Contas <a class="link" href="#contas">Ver todas</a></h3>
      <div class="list">${activeAccounts().map(a => `<div class="item"><div class="ico" style="background:${a.color}33">🏦</div><div class="grow"><div class="title">${esc(a.name)}</div><div class="sub">${esc(a.type)}</div></div><div class="amount ${accountBalance(a.id, today()) < 0 ? 'neg' : ''}">${money(accountBalance(a.id, today()))}</div></div>`).join('')}</div>
    </div>
    <div class="card">
      <h3>Cartões de crédito <a class="link" href="#cartoes">Ver faturas</a></h3>
      ${S.cards.length ? `<div class="list">${S.cards.map(c => {
        const inv = invoiceInfo(c, ui.month); const used = cardUsed(c);
        return `<div class="item clickable" data-goto-card="${c.id}"><div class="ico" style="background:${c.color}33">💳</div>
          <div class="grow"><div class="title">${esc(c.name)}</div><div class="sub">Fatura ${shortMonth(ui.month)}: ${money(inv.total)} · <span class="badge ${inv.cls}">${inv.status}</span></div>${progressBar(used, c.limit)}</div>
          <div class="amount small muted">disp.<br>${money(c.limit - used)}</div></div>`;
      }).join('')}</div>` : empty('💳', 'Nenhum cartão cadastrado.', '<button class="btn" data-action="new-card">Adicionar cartão</button>')}
    </div>
    <div class="card">
      <h3>Orçamentos do mês <a class="link" href="#orcamentos">Gerenciar</a></h3>
      ${budgets.length ? budgets.map(({ b, c, spent }) => `<div class="mt"><div class="row between small"><span>${c.icon} ${esc(c.name)}</span><span><b>${money(spent)}</b> <span class="muted">de ${money(b.amount)}</span></span></div>${progressBar(spent, b.amount)}</div>`).join('')
      : empty('🎯', 'Defina limites de gastos por categoria.', '<a class="btn" href="#orcamentos">Criar orçamento</a>')}
    </div>
    <div class="card">
      <h3>Metas <a class="link" href="#metas">Ver metas</a></h3>
      ${S.goals.length ? S.goals.slice(0, 4).map(g => `<div class="mt"><div class="row between small"><span>${g.icon || '🏆'} ${esc(g.name)}</span><span><b>${money(g.saved)}</b> <span class="muted">de ${money(g.target)}</span></span></div><div class="progress"><span style="width:${g.target > 0 ? Math.min(g.saved / g.target * 100, 100) : 0}%;background:${g.color}"></span></div></div>`).join('')
      : empty('🏆', 'Crie metas para guardar dinheiro.', '<a class="btn" href="#metas">Criar meta</a>')}
    </div>
  </div>`;
};
AFTER.dashboard = () => {
  const cats = byCategory(ui.month, 'expense');
  if (cats.length) chart('ch-cat', {
    type: 'doughnut',
    data: { labels: cats.map(c => c.name), datasets: [{ data: cats.map(c => c.total), backgroundColor: cats.map(c => c.color), borderWidth: 0 }] },
    options: { maintainAspectRatio: false, cutout: '65%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: x => `${x.label}: ${money(x.raw)}` } } } },
  });
};

VIEWS.lancamentos = () => {
  const f = ui.filters;
  let list = f.q ? S.transactions.slice() : monthTx(ui.month);
  if (f.q) { const q = f.q.toLowerCase(); list = list.filter(t => (t.desc || '').toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q) || (catById(t.categoryId)?.name || '').toLowerCase().includes(q)); }
  if (f.type === 'pending') list = list.filter(t => !t.paid && !t.cardId && (t.type === 'income' || t.type === 'expense'));
  else if (f.type !== 'all') list = list.filter(t => t.type === f.type);
  if (f.cat) list = list.filter(t => t.categoryId === f.cat);
  if (f.acc) list = list.filter(t => f.acc.startsWith('card:') ? t.cardId === f.acc.slice(5) : (t.accountId === f.acc || t.toAccountId === f.acc));
  list.sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
  const inc = sum(list.filter(t => t.type === 'income')), exp = sum(list.filter(t => t.type === 'expense'));
  let lastDay = '', rows = '';
  for (const t of list) {
    if (t.date !== lastDay) { rows += `<div class="day-head">${dayLabel(t.date)}${f.q ? ` · ${fmtDate(t.date)}` : ''}</div>`; lastDay = t.date; }
    rows += txRow(t);
  }
  return `
  <div class="filters">
    <input type="search" class="search" id="f-q" placeholder="🔎 Buscar em todos os meses…" value="${esc(f.q)}">
    <select id="f-type">
      ${[['all', 'Todos os tipos'], ['expense', 'Despesas'], ['income', 'Receitas'], ['transfer', 'Transferências'], ['payment', 'Pagamentos de fatura'], ['pending', 'Pendentes']].map(([v, l]) => `<option value="${v}" ${f.type === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select>
    <select id="f-cat"><option value="">Todas as categorias</option>
      <optgroup label="Despesas">${catOptions('expense', f.cat)}</optgroup><optgroup label="Receitas">${catOptions('income', f.cat)}</optgroup></select>
    <select id="f-acc"><option value="">Todas as contas e cartões</option>
      <optgroup label="Contas">${accOptions(f.acc, true)}</optgroup>
      ${S.cards.length ? `<optgroup label="Cartões">${S.cards.map(c => `<option value="card:${c.id}" ${f.acc === 'card:' + c.id ? 'selected' : ''}>💳 ${esc(c.name)}</option>`).join('')}</optgroup>` : ''}</select>
  </div>
  <div class="summary-bar"><span>${list.length} lançamento(s)</span><span>Receitas <b class="pos">${money(inc)}</b></span><span>Despesas <b class="neg">${money(exp)}</b></span><span>Saldo <b>${money(inc - exp)}</b></span></div>
  <div class="card"><div class="list">${rows || empty('📋', f.q ? 'Nada encontrado.' : 'Nenhum lançamento neste mês.', '<button class="btn primary" data-action="new-tx">Novo lançamento</button>')}</div></div>`;
};
AFTER.lancamentos = () => {
  const upd = () => { ui.filters = { q: $('#f-q').value, type: $('#f-type').value, cat: $('#f-cat').value, acc: $('#f-acc').value }; };
  ['f-type', 'f-cat', 'f-acc'].forEach(id => $('#' + id).addEventListener('change', () => { upd(); render(); }));
  let timer;
  $('#f-q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { upd(); render(); const el = $('#f-q'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }, 300); });
};

VIEWS.cartoes = () => {
  if (!S.cards.length) return `<div class="card">${empty('💳', 'Cadastre seus cartões de crédito para acompanhar faturas e limite.', '<button class="btn primary" data-action="new-card">Adicionar cartão</button>')}</div>`;
  if (!cardById(ui.cardId)) ui.cardId = S.cards[0].id;
  const c = cardById(ui.cardId);
  const inv = invoiceInfo(c, ui.month);
  const used = cardUsed(c);
  const items = inv.items.slice().sort((a, b) => b.date.localeCompare(a.date));
  const pays = invoicePayments(c.id, ui.month);
  return `
  <div class="chips">${S.cards.map(x => `<button class="chip ${x.id === c.id ? 'active' : ''}" data-card-tab="${x.id}">💳 ${esc(x.name)}</button>`).join('')}
    <button class="chip" data-action="new-card">+ Novo cartão</button></div>
  <div class="grid two">
    <div>
      <div class="ccard" style="background:linear-gradient(135deg, ${c.color}, ${c.color}bb)">
        <div class="row between"><span class="cname">${esc(c.name)}</span><span class="badge" style="background:rgba(255,255,255,.25);color:#fff">${inv.status}</span></div>
        <div><div class="csub">Fatura de ${monthLabel(ui.month)}</div><div class="cbig">${money(inv.total)}</div></div>
        <div class="row between csub"><span>Fecha ${fmtDate(inv.close)}</span><span>Vence ${fmtDate(inv.due)}</span></div>
      </div>
      <div class="card mt">
        <div class="row between small"><span>Limite usado</span><span><b>${money(used)}</b> de ${money(c.limit)}</span></div>
        ${progressBar(used, c.limit)}
        <div class="row between small mt"><span class="muted">Disponível</span><b>${money(c.limit - used)}</b></div>
        ${inv.paid ? `<div class="row between small mt"><span class="muted">Pago nesta fatura</span><b class="pos">${money(inv.paid)}</b></div>` : ''}
        <div class="actions mt">
          <button class="btn small" data-action="edit-card" data-id="${c.id}">Editar cartão</button>
          ${inv.open > 0 ? `<button class="btn primary small" data-action="pay-invoice" data-id="${c.id}">Pagar fatura (${money(inv.open)})</button>` : ''}
        </div>
      </div>
    </div>
    <div class="card">
      <h3>Compras da fatura <span class="badge">${items.length}</span></h3>
      <div class="list">${items.map(txRow).join('') || empty('🧾', 'Nenhuma compra nesta fatura.')}
      ${pays.map(txRow).join('')}</div>
    </div>
  </div>`;
};

VIEWS.contas = () => {
  const accs = S.accounts.slice().sort((a, b) => (a.archived ? 1 : 0) - (b.archived ? 1 : 0));
  return `
  <div class="row wrap" style="margin-bottom:14px">
    <button class="btn primary" data-action="new-account">+ Nova conta</button>
    <button class="btn" data-action="new-transfer">🔁 Transferir</button>
    <span class="grow"></span><span>Saldo total: <b>${money(totalBalance(today()))}</b></span>
  </div>
  <div class="card"><div class="list">
    ${accs.map(a => { const b = accountBalance(a.id, today()); const p = accountBalance(a.id, monthEnd(monthOf(today())), true); return `
      <div class="item clickable" data-action="edit-account" data-id="${a.id}" ${a.archived ? 'style="opacity:.55"' : ''}>
        <div class="ico" style="background:${a.color}33">🏦</div>
        <div class="grow"><div class="title">${esc(a.name)} ${a.archived ? '<span class="badge">arquivada</span>' : ''}</div><div class="sub">${esc(a.type)} · previsto fim do mês ${money(p)}</div></div>
        <div class="amount ${b < 0 ? 'neg' : ''}">${money(b)}</div>
      </div>`; }).join('')}
  </div></div>`;
};

VIEWS.orcamentos = () => {
  const rows = S.budgets.map(b => ({ b, c: catById(b.categoryId), spent: spentInCategory(b.categoryId, ui.month) })).filter(x => x.c);
  const totalB = sum(rows, x => x.b.amount), totalS = sum(rows, x => x.spent);
  return `
  <div class="row wrap" style="margin-bottom:14px"><button class="btn primary" data-action="new-budget">+ Novo orçamento</button>
    <span class="grow"></span><span class="muted small">Os limites valem para todos os meses.</span></div>
  ${rows.length ? `<div class="card" style="margin-bottom:14px"><div class="row between"><span>Total orçado</span><b>${money(totalB)}</b></div>
    <div class="row between small mt"><span class="muted">Gasto em ${monthLabel(ui.month)}</span><span><b>${money(totalS)}</b> · resta ${money(totalB - totalS)}</span></div>${progressBar(totalS, totalB)}</div>
  <div class="card"><div class="list">${rows.map(({ b, c, spent }) => {
    const left = b.amount - spent;
    return `<div class="item clickable" data-action="edit-budget" data-id="${b.id}"><div class="ico" style="background:${c.color}22">${c.icon}</div>
      <div class="grow"><div class="row between"><span class="title">${esc(c.name)}</span><span class="small"><b>${money(spent)}</b> <span class="muted">de ${money(b.amount)}</span></span></div>
      ${progressBar(spent, b.amount)}<div class="sub mt" style="margin-top:4px">${left >= 0 ? `Restam ${money(left)}` : `<span class="neg">Passou ${money(-left)} do limite</span>`}</div></div></div>`;
  }).join('')}</div></div>` : `<div class="card">${empty('🎯', 'Nenhum orçamento ainda. Defina quanto quer gastar por categoria em cada mês.')}</div>`}`;
};

VIEWS.metas = () => `
  <div class="row" style="margin-bottom:14px"><button class="btn primary" data-action="new-goal">+ Nova meta</button></div>
  ${S.goals.length ? `<div class="grid two">${S.goals.map(g => {
    const left = Math.max(g.target - g.saved, 0);
    let monthly = '';
    if (g.deadline && left > 0) {
      const [y, m] = g.deadline.split('-').map(Number); const now = new Date();
      const months = Math.max((y - now.getFullYear()) * 12 + (m - 1 - now.getMonth()), 1);
      monthly = `Guarde ${money(left / months)} por mês até ${fmtDate(g.deadline)}`;
    }
    const pct = g.target > 0 ? Math.min(Math.round(g.saved / g.target * 100), 100) : 0;
    return `<div class="card">
      <div class="row"><div class="ico" style="background:${g.color}33">${g.icon || '🏆'}</div><div class="grow"><div class="title" style="font-weight:700">${esc(g.name)}</div><div class="sub muted small">${pct}% concluído</div></div>
        <button class="icon-btn" data-action="edit-goal" data-id="${g.id}" title="Editar">✎</button></div>
      <div class="row between mt"><b style="font-size:20px">${money(g.saved)}</b><span class="muted">de ${money(g.target)}</span></div>
      <div class="progress"><span style="width:${pct}%;background:${g.color}"></span></div>
      <div class="small muted mt">${left > 0 ? `Faltam ${money(left)}${monthly ? ' · ' + monthly : ''}` : '🎉 Meta alcançada!'}</div>
      <div class="actions mt"><button class="btn small" data-action="goal-move" data-id="${g.id}" data-dir="-1">Retirar</button><button class="btn primary small" data-action="goal-move" data-id="${g.id}" data-dir="1">Guardar dinheiro</button></div>
    </div>`;
  }).join('')}</div>` : `<div class="card">${empty('🏆', 'Crie uma meta (reserva de emergência, viagem, um móvel novo…) e acompanhe quanto já guardou.')}</div>`}`;

VIEWS.relatorios = () => {
  const type = ui.reportType;
  const cats = byCategory(ui.month, type);
  const total = sum(cats, 'total');
  const prev = byCategory(addMonthsKey(ui.month, -1), type);
  return `
  <div class="chips"><button class="chip ${type === 'expense' ? 'active' : ''}" data-report="expense">Despesas</button><button class="chip ${type === 'income' ? 'active' : ''}" data-report="income">Receitas</button></div>
  <div class="grid two">
    <div class="card"><h3>${type === 'expense' ? 'Despesas' : 'Receitas'} por categoria <b>${money(total)}</b></h3>
      ${cats.length ? '<div class="chart-box"><canvas id="ch-rcat"></canvas></div>' : empty('🍩', 'Sem dados neste mês.')}</div>
    <div class="card"><h3>Receitas × despesas (6 meses)</h3><div class="chart-box"><canvas id="ch-bars"></canvas></div></div>
    <div class="card"><h3>Detalhe por categoria</h3>
      ${cats.length ? `<table class="table"><thead><tr><th>Categoria</th><th class="num">Valor</th><th class="num">%</th><th class="num">vs mês ant.</th></tr></thead><tbody>
      ${cats.map(c => { const p = prev.find(x => x.id === c.id)?.total || 0; const d = c.total - p; return `<tr><td>${c.icon} ${esc(c.name)}</td><td class="num">${money(c.total)}</td><td class="num">${Math.round(c.total / total * 100)}%</td><td class="num ${d > 0 ? (type === 'expense' ? 'neg' : 'pos') : d < 0 ? (type === 'expense' ? 'pos' : 'neg') : 'muted'}">${p ? (d > 0 ? '+' : '') + money(d) : 'novo'}</td></tr>`; }).join('')}
      </tbody></table>` : empty('📊', 'Sem dados neste mês.')}</div>
    <div class="card"><h3>Evolução do saldo (fim de cada mês)</h3><div class="chart-box"><canvas id="ch-bal"></canvas></div></div>
  </div>`;
};
AFTER.relatorios = () => {
  const cats = byCategory(ui.month, ui.reportType);
  if (cats.length) chart('ch-rcat', {
    type: 'doughnut',
    data: { labels: cats.map(c => `${c.icon} ${c.name}`), datasets: [{ data: cats.map(c => c.total), backgroundColor: cats.map(c => c.color), borderWidth: 0 }] },
    options: { maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right', labels: { boxWidth: 10 } }, tooltip: { callbacks: { label: x => `${x.label}: ${money(x.raw)}` } } } },
  });
  const keys = Array.from({ length: 6 }, (_, i) => addMonthsKey(ui.month, i - 5));
  const stats = keys.map(monthStats);
  chart('ch-bars', {
    type: 'bar',
    data: { labels: keys.map(shortMonth), datasets: [
      { label: 'Receitas', data: stats.map(s => s.income), backgroundColor: css('--income'), borderRadius: 6 },
      { label: 'Despesas', data: stats.map(s => s.expense), backgroundColor: css('--expense'), borderRadius: 6 }] },
    options: { maintainAspectRatio: false, plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${money(x.raw)}` } } }, scales: { y: { ticks: { callback: v => money(v).replace(',00', '') } } } },
  });
  chart('ch-bal', {
    type: 'line',
    data: { labels: keys.map(shortMonth), datasets: [{ label: 'Saldo', data: keys.map(k => totalBalance(monthEnd(k), k > monthOf(today()))), borderColor: css('--primary'), backgroundColor: css('--primary') + '22', fill: true, tension: .3 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: x => money(x.raw) } } }, scales: { y: { ticks: { callback: v => money(v).replace(',00', '') } } } },
  });
};

VIEWS.ajustes = () => `
  <div class="grid two">
    <div class="card"><h3>Aparência</h3>
      <div class="field"><label>Tema</label><select id="s-theme">${[['auto', 'Automático (do sistema)'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, l]) => `<option value="${v}" ${S.settings.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    </div>
    ${sync.backend === 'firebase' ? `<div class="card"><h3>Conta e sincronização</h3>
      ${sync.user ? `<p class="small" style="margin-top:0">Conectado como <b>${esc(sync.user.email)}</b>. Tudo o que você lança aparece nos aparelhos de quem tem acesso.</p><button class="btn" data-action="logout">Sair</button>`
      : `<p class="small" style="margin-top:0">Você está usando o app só neste aparelho. Entre com sua conta Google para sincronizar.</p><button class="btn primary" data-action="go-login">Entrar com Google</button>`}</div>` : ''}
    <div class="card"><h3>Backup dos dados</h3>
      <p class="small muted" style="margin-top:0">${sync.mode === 'shared' ? 'Seus dados estão sincronizados: todo mundo com quem o app foi compartilhado vê e edita as mesmas informações. Um backup de vez em quando não faz mal.' : 'Seus dados ficam guardados só neste navegador. Faça backup com frequência e use o arquivo para levar os dados para outro aparelho.'}</p>
      <div class="actions" style="justify-content:flex-start">
        <button class="btn" data-action="export-json">⬇️ Exportar backup</button>
        <label class="btn">⬆️ Importar backup<input type="file" id="import-file" accept=".json,application/json" hidden></label>
        <button class="btn" data-action="export-csv">📄 Exportar CSV</button>
      </div>
    </div>
    <div class="card"><h3>Categorias de despesa <button class="btn small" data-action="new-category" data-type="expense">+ Nova</button></h3>
      <div class="list">${S.categories.filter(c => c.type === 'expense').map(catItem).join('')}</div></div>
    <div class="card"><h3>Categorias de receita <button class="btn small" data-action="new-category" data-type="income">+ Nova</button></h3>
      <div class="list">${S.categories.filter(c => c.type === 'income').map(catItem).join('')}</div>
      <h3 class="mt" style="margin-top:24px">Zona de perigo</h3>
      <button class="btn danger" data-action="reset-all">Apagar todos os dados</button></div>
  </div>
  <p class="small muted mt">Meu Bolso · app de código aberto, funciona offline e pode ser instalado na tela inicial do celular.</p>`;
const catItem = c => `<div class="item clickable" data-action="edit-category" data-id="${c.id}"><div class="ico" style="background:${c.color}22">${c.icon}</div><div class="grow title">${esc(c.name)}</div><span class="dot" style="width:12px;height:12px;border-radius:50%;background:${c.color}"></span></div>`;
AFTER.ajustes = () => {
  $('#s-theme').addEventListener('change', e => { S.settings.theme = e.target.value; saveSettings(); applyTheme(); render(); });
  $('#import-file').addEventListener('change', importJSON);
};

VIEWS.mais = () => `<div class="card more-list">
  ${['contas', 'orcamentos', 'metas', 'ajustes'].map(k => `<a href="#${k}"><span class="nav-ico">${ROUTES[k].icon}</span>${ROUTES[k].label}<span class="grow"></span>›</a>`).join('')}
</div>`;

// ---------- Modal, toast, confirmação ----------
function openModal(title, html) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  $('#modal').classList.remove('hidden');
  const first = $('#modal-body').querySelector('[autofocus]');
  if (first && window.matchMedia('(min-width: 601px)').matches) setTimeout(() => first.focus(), 30);
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modal-body').innerHTML = ''; }
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }
function ask(title, msg, buttons) {
  return new Promise(resolve => {
    openModal(title, `<p style="margin-top:0">${msg}</p><div class="actions">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-ask="${i}">${b.label}</button>`).join('')}</div>`);
    $$('[data-ask]').forEach(el => el.addEventListener('click', () => { const v = buttons[+el.dataset.ask].value; closeModal(); resolve(v); }));
  });
}
const confirmDel = (title, msg) => ask(title, msg, [{ label: 'Cancelar', value: false }, { label: 'Excluir', value: true, cls: 'danger solid' }]);
function getAmount(id) {
  const v = parseMoney($('#' + id).value);
  if (!(v > 0)) { toast('Informe um valor maior que zero.'); $('#' + id).focus(); return null; }
  return v;
}

// ---------- Formulário de lançamento ----------
function txForm(opts = {}) {
  const t = opts.tx || null;
  let type = t ? t.type : (opts.type || 'expense');
  if (type === 'payment') return toast('Pagamentos de fatura são editados pela tela de cartões.');
  const editing = !!t;
  const group = t?.groupId;
  openModal(editing ? 'Editar lançamento' : 'Novo lançamento', `
    ${editing ? '' : `<div class="seg" id="tx-seg">${[['expense', 'Despesa'], ['income', 'Receita'], ['transfer', 'Transferência']].map(([v, l]) => `<button type="button" data-type="${v}" class="${v === type ? 'on' : ''}">${l}</button>`).join('')}</div>`}
    <form id="tx-form">
      <div class="field"><label>Valor (R$)</label><input type="text" inputmode="decimal" id="tx-amount" class="amount-input" placeholder="0,00" value="${fmtInput(t?.amount)}" autofocus required></div>
      <div class="field"><label>Descrição</label><input type="text" id="tx-desc" maxlength="80" placeholder="Ex.: Conta de luz" value="${esc(t?.desc || '')}"></div>
      <div class="form-row">
        <div class="field"><label>Data</label><input type="date" id="tx-date" value="${t?.date || (ui.month === monthOf(today()) ? today() : ui.month + '-01')}" required></div>
        <div class="field" id="wrap-cat"><label>Categoria</label><select id="tx-cat"></select></div>
      </div>
      <div class="form-row">
        <div class="field"><label id="lbl-acc">Conta</label><select id="tx-acc"></select></div>
        <div class="field" id="wrap-to"><label>Para a conta</label><select id="tx-to">${accOptions(t?.toAccountId)}</select></div>
      </div>
      <label class="switch" id="wrap-paid"><input type="checkbox" id="tx-paid" ${t ? (t.paid ? 'checked' : '') : 'checked'}><span id="lbl-paid">Pago</span></label>
      ${editing ? (group ? `<label class="switch"><input type="checkbox" id="tx-all"><span>Aplicar também aos próximos lançamentos desta série</span></label>` : '') : `
      <div class="field" id="wrap-repeat"><label>Repetir</label>
        <select id="tx-repeat"><option value="none">Não repetir</option><option value="fixed">Fixa — todo mês (ex.: aluguel)</option><option value="inst">Parcelada</option></select></div>
      <div class="field" id="wrap-inst" hidden><label>Número de parcelas (o valor acima é o total)</label><input type="number" id="tx-n" min="2" max="72" value="2"></div>`}
      <div class="field"><label>Observações</label><textarea id="tx-notes" rows="2" maxlength="300">${esc(t?.notes || '')}</textarea></div>
      <div class="actions">
        ${editing ? '<button type="button" class="btn danger left" id="tx-del">Excluir</button>' : ''}
        <button type="button" class="btn" data-close>Cancelar</button>
        <button type="submit" class="btn primary">Salvar</button>
      </div>
    </form>`);

  const refresh = () => {
    const isTr = type === 'transfer';
    $('#wrap-cat').hidden = isTr; $('#wrap-to').hidden = !isTr;
    $('#tx-cat').innerHTML = isTr ? '' : `<option value="">Sem categoria</option>` + catOptions(type, t ? t.categoryId : S.categories.find(c => c.type === type)?.id);
    $('#lbl-acc').textContent = isTr ? 'Da conta' : type === 'income' ? 'Recebido em' : 'Pago com';
    const sel = t?.cardId ? 'card:' + t.cardId : t?.accountId;
    $('#tx-acc').innerHTML = `<optgroup label="Contas">${accOptions(sel)}</optgroup>` +
      (type === 'expense' && S.cards.length ? `<optgroup label="Cartões de crédito">${S.cards.map(c => `<option value="card:${c.id}" ${sel === 'card:' + c.id ? 'selected' : ''}>💳 ${esc(c.name)}</option>`).join('')}</optgroup>` : '');
    $('#lbl-paid').textContent = type === 'income' ? 'Recebido' : type === 'transfer' ? 'Efetivada' : 'Pago';
    updPaid();
  };
  const updPaid = () => { $('#wrap-paid').hidden = $('#tx-acc').value.startsWith('card:'); };
  refresh();
  $('#tx-acc').addEventListener('change', updPaid);
  $$('#tx-seg button').forEach(b => b.addEventListener('click', () => { type = b.dataset.type; $$('#tx-seg button').forEach(x => x.classList.toggle('on', x === b)); refresh(); }));
  $('#tx-repeat')?.addEventListener('change', e => { $('#wrap-inst').hidden = e.target.value !== 'inst'; });
  $('#tx-del')?.addEventListener('click', () => deleteTx(t));

  $('#tx-form').addEventListener('submit', e => {
    e.preventDefault();
    const amount = getAmount('tx-amount'); if (amount == null) return;
    const accVal = $('#tx-acc').value;
    if (!accVal) return toast('Cadastre uma conta primeiro.');
    const date = $('#tx-date').value; if (!date) return toast('Informe a data.');
    const base = {
      type, desc: $('#tx-desc').value.trim(), notes: $('#tx-notes').value.trim(),
      categoryId: type === 'transfer' ? null : ($('#tx-cat').value || null),
      accountId: accVal.startsWith('card:') ? null : accVal,
      cardId: accVal.startsWith('card:') ? accVal.slice(5) : null,
      toAccountId: type === 'transfer' ? $('#tx-to').value : null,
      paid: $('#tx-paid').checked,
    };
    if (type === 'transfer' && base.accountId === base.toAccountId) return toast('Escolha contas diferentes.');

    if (editing) {
      const applyAll = $('#tx-all')?.checked;
      const targets = applyAll ? S.transactions.filter(x => x.groupId === group && x.date >= t.date) : [t];
      for (const x of targets) {
        const isSelf = x === t;
        Object.assign(x, { desc: x.installment && !isSelf ? x.desc : base.desc, notes: base.notes, categoryId: base.categoryId, accountId: base.accountId, cardId: base.cardId, toAccountId: base.toAccountId });
        if (isSelf) { x.date = date; x.paid = base.paid; x.amount = amount; }
        else if (!x.installment) x.amount = amount;
        if (x.cardId) { x.invoice = invoiceKeyFor(cardById(x.cardId), x.date); x.paid = true; } else delete x.invoice;
      }
      if (applyAll) { const r = S.recurrences.find(r => r.id === group); if (r) Object.assign(r.template, { desc: base.desc, notes: base.notes, categoryId: base.categoryId, accountId: base.accountId, cardId: base.cardId, amount }); }
      save(); closeModal(); render(); toast('Lançamento atualizado.');
      return;
    }

    const repeat = $('#tx-repeat').value;
    const now = Date.now();
    if (repeat === 'fixed') {
      const r = { id: uid(), template: { ...base, amount, paid: undefined }, startDate: date, day: Number(date.slice(8)), count: 1, active: true };
      delete r.template.paid;
      S.recurrences.push(r);
      S.transactions.push(makeTx({ ...base, id: `${r.id}-0`, amount, groupId: r.id, recurring: true, created: now }, date));
      ensureRecurring();
    } else if (repeat === 'inst') {
      const n = Math.min(Math.max(parseInt($('#tx-n').value, 10) || 2, 2), 72);
      const groupId = uid();
      const each = Math.floor(amount / n * 100) / 100;
      for (let i = 0; i < n; i++) {
        const value = i === n - 1 ? round2(amount - each * (n - 1)) : each;
        S.transactions.push(makeTx({ ...base, amount: value, paid: i === 0 ? base.paid : false, groupId, installment: { n: i + 1, total: n }, desc: `${base.desc || catById(base.categoryId)?.name || 'Compra'} (${i + 1}/${n})`, created: now }, addMonthsDate(date, i)));
      }
    } else {
      S.transactions.push(makeTx({ ...base, amount, created: now }, date));
    }
    save(); closeModal(); render();
    toast(repeat === 'fixed' ? 'Lançamento fixo criado para os próximos meses.' : repeat === 'inst' ? 'Parcelas criadas.' : 'Lançamento salvo.');
  });
}

async function deleteTx(t) {
  let mode = 'one';
  if (t.groupId) {
    mode = await ask('Excluir lançamento', 'Este lançamento faz parte de uma série (fixa ou parcelada).', [
      { label: 'Cancelar', value: null }, { label: 'Só este', value: 'one', cls: 'danger' }, { label: 'Este e os próximos', value: 'future', cls: 'danger solid' }]);
    if (!mode) return;
  } else if (!(await confirmDel('Excluir lançamento', `Excluir “${esc(t.desc || 'lançamento')}” de ${money(t.amount)}?`))) return;
  if (mode === 'future') {
    S.transactions = S.transactions.filter(x => !(x.groupId === t.groupId && x.date >= t.date));
    const r = S.recurrences.find(r => r.id === t.groupId); if (r) r.active = false;
  } else {
    S.transactions = S.transactions.filter(x => x.id !== t.id);
  }
  save(); closeModal(); render(); toast('Lançamento excluído.');
}

// ---------- Cartões ----------
function cardForm(c) {
  openModal(c ? 'Editar cartão' : 'Novo cartão de crédito', `<form id="card-form">
    <div class="field"><label>Nome do cartão</label><input type="text" id="c-name" required maxlength="40" placeholder="Ex.: Nubank" value="${esc(c?.name || '')}" autofocus></div>
    <div class="field"><label>Limite (R$)</label><input type="text" inputmode="decimal" id="c-limit" placeholder="0,00" value="${fmtInput(c?.limit)}" required></div>
    <div class="form-row">
      <div class="field"><label>Dia de fechamento</label><input type="number" id="c-close" min="1" max="31" value="${c?.closeDay || 1}" required></div>
      <div class="field"><label>Dia de vencimento</label><input type="number" id="c-due" min="1" max="31" value="${c?.dueDay || 10}" required></div>
    </div>
    <div class="form-row">
      <div class="field"><label>Conta padrão para pagar</label><select id="c-acc">${accOptions(c?.accountId)}</select></div>
      <div class="field"><label>Cor</label><input type="color" id="c-color" value="${c?.color || COLORS[S.cards.length % COLORS.length]}"></div>
    </div>
    <div class="actions">${c ? '<button type="button" class="btn danger left" id="c-del">Excluir</button>' : ''}<button type="button" class="btn" data-close>Cancelar</button><button class="btn primary">Salvar</button></div>
  </form>`);
  $('#c-del')?.addEventListener('click', async () => {
    const used = S.transactions.some(t => t.cardId === c.id);
    if (!(await confirmDel('Excluir cartão', used ? `O cartão ${esc(c.name)} tem compras e pagamentos registrados. Excluir o cartão apaga também esses lançamentos.` : `Excluir o cartão ${esc(c.name)}?`))) return;
    S.transactions = S.transactions.filter(t => t.cardId !== c.id);
    S.recurrences.forEach(r => { if (r.template.cardId === c.id) r.active = false; });
    S.cards = S.cards.filter(x => x.id !== c.id); save(); closeModal(); render(); toast('Cartão excluído.');
  });
  $('#card-form').addEventListener('submit', e => {
    e.preventDefault();
    const limit = parseMoney($('#c-limit').value);
    if (!(limit >= 0)) return toast('Limite inválido.');
    const clampDay = v => Math.min(Math.max(parseInt(v, 10) || 1, 1), 31);
    const data = { name: $('#c-name').value.trim(), limit, closeDay: clampDay($('#c-close').value), dueDay: clampDay($('#c-due').value), accountId: $('#c-acc').value, color: $('#c-color').value };
    if (c) {
      Object.assign(c, data);
      S.transactions.forEach(t => { if (t.cardId === c.id && t.type === 'expense') t.invoice = invoiceKeyFor(c, t.date); });
    } else { const n = { id: uid(), ...data }; S.cards.push(n); ui.cardId = n.id; }
    save(); closeModal(); render(); toast('Cartão salvo.');
  });
}
function payInvoiceForm(c) {
  const inv = invoiceInfo(c, ui.month);
  openModal(`Pagar fatura — ${c.name}`, `<form id="pay-form">
    <p class="muted small" style="margin-top:0">Fatura de ${monthLabel(ui.month)} · vence ${fmtDate(inv.due)} · em aberto ${money(inv.open)}</p>
    <div class="field"><label>Valor pago (R$)</label><input type="text" inputmode="decimal" id="p-amount" class="amount-input" value="${fmtInput(inv.open)}" required></div>
    <div class="form-row"><div class="field"><label>Pago com a conta</label><select id="p-acc">${accOptions(c.accountId)}</select></div>
      <div class="field"><label>Data</label><input type="date" id="p-date" value="${today()}"></div></div>
    <div class="actions"><button type="button" class="btn" data-close>Cancelar</button><button class="btn primary">Registrar pagamento</button></div>
  </form>`);
  $('#pay-form').addEventListener('submit', e => {
    e.preventDefault();
    const amount = getAmount('p-amount'); if (amount == null) return;
    S.transactions.push({ id: uid(), type: 'payment', cardId: c.id, invoice: ui.month, accountId: $('#p-acc').value, amount, date: $('#p-date').value || today(), paid: true, desc: `Fatura ${c.name} ${shortMonth(ui.month)}`, created: Date.now() });
    save(); closeModal(); render(); toast('Pagamento registrado.');
  });
}
async function editPayment(t) {
  const ok = await ask('Pagamento de fatura', `${esc(t.desc)} · ${money(t.amount)} em ${fmtDate(t.date)}`, [{ label: 'Fechar', value: false }, { label: 'Excluir pagamento', value: true, cls: 'danger solid' }]);
  if (!ok) return;
  S.transactions = S.transactions.filter(x => x.id !== t.id); save(); render(); toast('Pagamento excluído.');
}

// ---------- Contas ----------
function accountForm(a) {
  const bal = a ? accountBalance(a.id, today()) : 0;
  openModal(a ? 'Editar conta' : 'Nova conta', `<form id="acc-form">
    <div class="field"><label>Nome</label><input type="text" id="a-name" required maxlength="40" placeholder="Ex.: Banco do Brasil" value="${esc(a?.name || '')}" autofocus></div>
    <div class="form-row">
      <div class="field"><label>Tipo</label><select id="a-type">${['Conta corrente', 'Poupança', 'Carteira', 'Investimento', 'Conta digital', 'Outro'].map(x => `<option ${a?.type === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="field"><label>Cor</label><input type="color" id="a-color" value="${a?.color || COLORS[S.accounts.length % COLORS.length]}"></div>
    </div>
    ${a ? `<div class="field"><label>Saldo atual (alterar cria um lançamento de ajuste)</label><input type="text" inputmode="decimal" id="a-bal" value="${fmtInput(bal)}"></div>
      <label class="switch"><input type="checkbox" id="a-arch" ${a.archived ? 'checked' : ''}><span>Arquivar (esconde a conta e tira do saldo total)</span></label>`
    : `<div class="field"><label>Saldo inicial (R$)</label><input type="text" inputmode="decimal" id="a-init" placeholder="0,00"></div>`}
    <div class="actions">${a ? '<button type="button" class="btn danger left" id="a-del">Excluir</button>' : ''}<button type="button" class="btn" data-close>Cancelar</button><button class="btn primary">Salvar</button></div>
  </form>`);
  $('#a-del')?.addEventListener('click', async () => {
    if (S.transactions.some(t => t.accountId === a.id || t.toAccountId === a.id)) return ask('Não é possível excluir', 'Esta conta tem lançamentos. Você pode arquivá-la para escondê-la.', [{ label: 'Entendi', value: 0 }]);
    if (activeAccounts().length <= 1 && !a.archived) return toast('Mantenha pelo menos uma conta.');
    if (!(await confirmDel('Excluir conta', `Excluir a conta ${esc(a.name)}?`))) return;
    S.accounts = S.accounts.filter(x => x.id !== a.id); save(); closeModal(); render();
  });
  $('#acc-form').addEventListener('submit', e => {
    e.preventDefault();
    const data = { name: $('#a-name').value.trim(), type: $('#a-type').value, color: $('#a-color').value };
    if (a) {
      Object.assign(a, data, { archived: $('#a-arch').checked });
      const nb = parseMoney($('#a-bal').value);
      if (!isNaN(nb) && nb !== bal) {
        const diff = round2(nb - bal);
        S.transactions.push({ id: uid(), type: diff > 0 ? 'income' : 'expense', amount: Math.abs(diff), accountId: a.id, categoryId: null, date: today(), paid: true, desc: 'Ajuste de saldo', created: Date.now() });
      }
    } else {
      const init = parseMoney($('#a-init').value);
      S.accounts.push({ id: uid(), ...data, initial: isNaN(init) ? 0 : init });
    }
    save(); closeModal(); render(); toast('Conta salva.');
  });
}

// ---------- Orçamentos ----------
function budgetForm(b) {
  const used = new Set(S.budgets.map(x => x.categoryId));
  const cats = S.categories.filter(c => c.type === 'expense' && (!used.has(c.id) || c.id === b?.categoryId));
  if (!cats.length) return toast('Todas as categorias já têm orçamento.');
  openModal(b ? 'Editar orçamento' : 'Novo orçamento', `<form id="b-form">
    <div class="field"><label>Categoria</label><select id="b-cat" ${b ? 'disabled' : ''}>${cats.map(c => `<option value="${c.id}" ${c.id === b?.categoryId ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('')}</select></div>
    <div class="field"><label>Limite por mês (R$)</label><input type="text" inputmode="decimal" id="b-amount" class="amount-input" value="${fmtInput(b?.amount)}" placeholder="0,00" required autofocus></div>
    <div class="actions">${b ? '<button type="button" class="btn danger left" id="b-del">Excluir</button>' : ''}<button type="button" class="btn" data-close>Cancelar</button><button class="btn primary">Salvar</button></div>
  </form>`);
  $('#b-del')?.addEventListener('click', () => { S.budgets = S.budgets.filter(x => x.id !== b.id); save(); closeModal(); render(); });
  $('#b-form').addEventListener('submit', e => {
    e.preventDefault();
    const amount = getAmount('b-amount'); if (amount == null) return;
    if (b) b.amount = amount; else S.budgets.push({ id: uid(), categoryId: $('#b-cat').value, amount });
    save(); closeModal(); render(); toast('Orçamento salvo.');
  });
}

// ---------- Metas ----------
function goalForm(g) {
  let icon = g?.icon || '🏆';
  openModal(g ? 'Editar meta' : 'Nova meta', `<form id="g-form">
    <div class="field"><label>Nome da meta</label><input type="text" id="g-name" required maxlength="40" placeholder="Ex.: Reserva de emergência" value="${esc(g?.name || '')}" autofocus></div>
    <div class="form-row">
      <div class="field"><label>Valor da meta (R$)</label><input type="text" inputmode="decimal" id="g-target" value="${fmtInput(g?.target)}" required></div>
      <div class="field"><label>Já guardado (R$)</label><input type="text" inputmode="decimal" id="g-saved" value="${fmtInput(g?.saved || 0)}"></div>
    </div>
    <div class="form-row">
      <div class="field"><label>Prazo (opcional)</label><input type="date" id="g-deadline" value="${g?.deadline || ''}"></div>
      <div class="field"><label>Cor</label><input type="color" id="g-color" value="${g?.color || COLORS[S.goals.length % COLORS.length]}"></div>
    </div>
    <div class="field"><label>Ícone</label><div class="emoji-pick" id="g-icons">${['🏆', '🛟', '✈️', '🏠', '🚗', '💻', '📱', '🎓', '💍', '🛋️', '🏖️', '💰'].map(x => `<button type="button" class="${x === icon ? 'on' : ''}">${x}</button>`).join('')}</div></div>
    <div class="actions">${g ? '<button type="button" class="btn danger left" id="g-del">Excluir</button>' : ''}<button type="button" class="btn" data-close>Cancelar</button><button class="btn primary">Salvar</button></div>
  </form>`);
  $$('#g-icons button').forEach(b => b.addEventListener('click', () => { icon = b.textContent; $$('#g-icons button').forEach(x => x.classList.toggle('on', x === b)); }));
  $('#g-del')?.addEventListener('click', async () => { if (await confirmDel('Excluir meta', `Excluir a meta ${esc(g.name)}?`)) { S.goals = S.goals.filter(x => x.id !== g.id); save(); render(); } });
  $('#g-form').addEventListener('submit', e => {
    e.preventDefault();
    const target = getAmount('g-target'); if (target == null) return;
    const saved = parseMoney($('#g-saved').value);
    const data = { name: $('#g-name').value.trim(), target, saved: isNaN(saved) ? 0 : saved, deadline: $('#g-deadline').value || null, color: $('#g-color').value, icon };
    if (g) Object.assign(g, data); else S.goals.push({ id: uid(), ...data });
    save(); closeModal(); render(); toast('Meta salva.');
  });
}
function goalMoveForm(g, dir) {
  openModal(dir > 0 ? `Guardar em “${g.name}”` : `Retirar de “${g.name}”`, `<form id="gm-form">
    <div class="field"><label>Valor (R$)</label><input type="text" inputmode="decimal" id="gm-amount" class="amount-input" placeholder="0,00" required autofocus></div>
    <div class="actions"><button type="button" class="btn" data-close>Cancelar</button><button class="btn primary">Confirmar</button></div></form>`);
  $('#gm-form').addEventListener('submit', e => {
    e.preventDefault();
    const v = getAmount('gm-amount'); if (v == null) return;
    g.saved = round2(Math.max(g.saved + dir * v, 0));
    save(); closeModal(); render();
    toast(g.saved >= g.target ? '🎉 Meta alcançada!' : 'Meta atualizada.');
  });
}

// ---------- Categorias ----------
function categoryForm(c, type) {
  let icon = c?.icon || EMOJIS[0];
  type = c?.type || type;
  openModal(c ? 'Editar categoria' : `Nova categoria de ${type === 'income' ? 'receita' : 'despesa'}`, `<form id="cat-form">
    <div class="form-row" style="grid-template-columns:1fr auto">
      <div class="field"><label>Nome</label><input type="text" id="cat-name" required maxlength="30" value="${esc(c?.name || '')}" autofocus></div>
      <div class="field"><label>Cor</label><input type="color" id="cat-color" value="${c?.color || COLORS[S.categories.length % COLORS.length]}"></div>
    </div>
    <div class="field"><label>Ícone</label><div class="emoji-pick" id="cat-icons">${EMOJIS.map(x => `<button type="button" class="${x === icon ? 'on' : ''}">${x}</button>`).join('')}</div></div>
    <div class="actions">${c ? '<button type="button" class="btn danger left" id="cat-del">Excluir</button>' : ''}<button type="button" class="btn" data-close>Cancelar</button><button class="btn primary">Salvar</button></div>
  </form>`);
  $$('#cat-icons button').forEach(b => b.addEventListener('click', () => { icon = b.textContent; $$('#cat-icons button').forEach(x => x.classList.toggle('on', x === b)); }));
  $('#cat-del')?.addEventListener('click', async () => {
    const n = S.transactions.filter(t => t.categoryId === c.id).length;
    if (!(await confirmDel('Excluir categoria', n ? `${n} lançamento(s) usam esta categoria e ficarão “Sem categoria”.` : `Excluir ${esc(c.name)}?`))) return;
    S.transactions.forEach(t => { if (t.categoryId === c.id) t.categoryId = null; });
    S.recurrences.forEach(r => { if (r.template.categoryId === c.id) r.template.categoryId = null; });
    S.budgets = S.budgets.filter(b => b.categoryId !== c.id);
    S.categories = S.categories.filter(x => x.id !== c.id); save(); render();
  });
  $('#cat-form').addEventListener('submit', e => {
    e.preventDefault();
    const data = { name: $('#cat-name').value.trim(), color: $('#cat-color').value, icon };
    if (c) Object.assign(c, data); else S.categories.push({ id: uid(), type, ...data });
    save(); closeModal(); render(); toast('Categoria salva.');
  });
}

// ---------- Backup ----------
function download(name, content, mime) {
  // Abre uma janela com o conteúdo: dá para baixar o arquivo ou copiar o texto
  // (em alguns lugares, como dentro do Claude, downloads são bloqueados e só a cópia funciona)
  openModal('Exportar', `<p class="small muted" style="margin-top:0">Baixe o arquivo <b>${esc(name)}</b> ou copie o conteúdo e cole num arquivo de texto.</p>
    <textarea id="exp-text" rows="8" readonly style="font-family:ui-monospace,monospace;font-size:12px">${esc(content)}</textarea>
    <div class="actions"><button type="button" class="btn" id="exp-copy">Copiar</button><button type="button" class="btn primary" id="exp-dl">Baixar arquivo</button></div>`);
  $('#exp-dl').addEventListener('click', async () => {
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
    if (dl) {
      try { await dl.save({ filename: name, data: content }); toast('Arquivo salvo.'); }
      catch (err) { toast(err && err.code === 'declined' ? 'Download cancelado.' : 'Não deu para baixar aqui: use Copiar.'); }
      return;
    }
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([content], { type: mime }));
      a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) { toast('Download bloqueado aqui: use Copiar.'); }
  });
  $('#exp-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(content); toast('Copiado!'); }
    catch (e) { const t = $('#exp-text'); t.select(); toast('Selecionado: use Ctrl+C para copiar.'); }
  });
}
function exportJSON() { download(`meu-bolso-backup-${today()}.json`, JSON.stringify(S, null, 2), 'application/json'); }
function exportCSV() {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const tipos = { income: 'Receita', expense: 'Despesa', transfer: 'Transferência', payment: 'Pagamento de fatura' };
  const lines = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Cartão', 'Valor', 'Situação', 'Observações'].map(q).join(';')];
  for (const t of S.transactions.slice().sort((a, b) => a.date.localeCompare(b.date))) {
    const signed = t.type === 'income' ? t.amount : -t.amount;
    lines.push([fmtDate(t.date), tipos[t.type], t.desc, catById(t.categoryId)?.name, accById(t.accountId)?.name, cardById(t.cardId)?.name, String(signed).replace('.', ','), t.paid ? 'Pago' : 'Pendente', t.notes].map(q).join(';'));
  }
  download(`meu-bolso-lancamentos-${today()}.csv`, '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
}
function importJSON(e) {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const d = JSON.parse(reader.result);
      if (!Array.isArray(d.accounts) || !Array.isArray(d.transactions) || !Array.isArray(d.categories)) throw new Error('formato');
      const msg = `O arquivo tem ${d.transactions.length} lançamento(s) e ${d.accounts.length} conta(s).`;
      const choice = sync.mode === 'shared'
        ? await ask('Importar backup', msg + ' <b>Juntar</b> soma esses dados aos que já estão no app (contas e categorias com o mesmo nome são unidas). <b>Substituir</b> apaga os dados compartilhados atuais para todo mundo.', [{ label: 'Cancelar', value: null }, { label: 'Substituir tudo', value: 'replace', cls: 'danger' }, { label: 'Juntar', value: 'merge', cls: 'primary' }])
        : await ask('Importar backup', msg + ' Os dados atuais deste aparelho serão substituídos.', [{ label: 'Cancelar', value: null }, { label: 'Substituir dados', value: 'replace', cls: 'danger solid' }]);
      if (!choice) return;
      if (choice === 'merge') { const n = mergeLocal(d); render(); return toast(`${n} lançamento(s) importados.`); }
      const base = defaults(), st = S.settings;
      S = { ...base, ...d, settings: st };
      save(); render(); toast('Backup importado.');
    } catch (err) { toast('Arquivo inválido.'); }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ---------- Eventos globais ----------
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-close],[data-month],[data-action],[data-toggle-paid],[data-edit-tx],[data-card-tab],[data-goto-card],[data-report]');
  if (!el) { if (e.target.id === 'modal') closeModal(); return; }
  if (el.hasAttribute('data-close')) return closeModal();
  if (el.dataset.month !== undefined) { const n = +el.dataset.month; ui.month = n === 0 ? monthOf(today()) : addMonthsKey(ui.month, n); return render(); }
  if (el.dataset.togglePaid) {
    e.stopPropagation();
    const t = S.transactions.find(x => x.id === el.dataset.togglePaid);
    if (t) { t.paid = !t.paid; save(); render(); toast(t.paid ? (t.type === 'income' ? 'Marcado como recebido.' : 'Marcado como pago.') : 'Marcado como pendente.'); }
    return;
  }
  if (el.dataset.editTx) {
    const t = S.transactions.find(x => x.id === el.dataset.editTx);
    if (!t) return;
    return t.type === 'payment' ? editPayment(t) : txForm({ tx: t });
  }
  if (el.dataset.cardTab) { ui.cardId = el.dataset.cardTab; return render(); }
  if (el.dataset.gotoCard) { ui.cardId = el.dataset.gotoCard; location.hash = '#cartoes'; return; }
  if (el.dataset.report) { ui.reportType = el.dataset.report; return render(); }
  const id = el.dataset.id;
  switch (el.dataset.action) {
    case 'new-tx': return txForm();
    case 'new-transfer': return activeAccounts().length < 2 ? toast('Cadastre pelo menos duas contas para transferir.') : txForm({ type: 'transfer' });
    case 'new-card': return cardForm();
    case 'edit-card': return cardForm(cardById(id));
    case 'pay-invoice': return payInvoiceForm(cardById(id));
    case 'new-account': return accountForm();
    case 'edit-account': return accountForm(accById(id));
    case 'new-budget': return budgetForm();
    case 'edit-budget': return budgetForm(S.budgets.find(b => b.id === id));
    case 'new-goal': return goalForm();
    case 'edit-goal': return goalForm(goalById(id));
    case 'goal-move': return goalMoveForm(goalById(id), +el.dataset.dir);
    case 'new-category': return categoryForm(null, el.dataset.type);
    case 'edit-category': return categoryForm(catById(id));
    case 'login': return login();
    case 'logout':
      if (sync.mode === 'shared' && !(await ask('Sair', 'Sair da sua conta neste aparelho?', [{ label: 'Cancelar', value: false }, { label: 'Sair', value: true, cls: 'danger' }]))) return;
      return firebase.auth().signOut().then(() => location.reload());
    case 'local-only':
      e.preventDefault();
      try { localStorage.setItem(KEY + ':local', '1'); } catch (_) {}
      sync.gate = null; setSync('local'); return render();
    case 'go-login':
      try { localStorage.removeItem(KEY + ':local'); } catch (_) {}
      sync.gate = 'login'; return render();
    case 'migrate': {
      const L = sync.pendingLocal; if (!L) return;
      const n = mergeLocal(L); setMigratedFlag(); sync.pendingLocal = null; render();
      return toast(`${n} lançamento(s) enviados para os dados compartilhados.`);
    }
    case 'migrate-dismiss':
      if (await ask('Não enviar agora?', 'Os dados continuam guardados neste aparelho. Você pode exportar um backup em Ajustes se quiser.', [{ label: 'Voltar', value: false }, { label: 'Não enviar', value: true, cls: 'danger' }])) { setMigratedFlag(); sync.pendingLocal = null; render(); }
      return;
    case 'export-json': return exportJSON();
    case 'export-csv': return exportCSV();
    case 'reset-all':
      if (await confirmDel('Apagar todos os dados', sync.mode === 'shared' ? 'Isso apaga contas, lançamentos, cartões, orçamentos e metas <b>para todo mundo que usa o app compartilhado</b>. Exporte um backup antes se quiser guardar.' : 'Isso apaga contas, lançamentos, cartões, orçamentos e metas deste aparelho. Exporte um backup antes se quiser guardar.')) {
        if (sync.mode !== 'shared') { try { localStorage.removeItem(KEY); } catch (_) {} }
        const st = S.settings; S = defaults(); S.settings = st; save(); render(); toast('Dados apagados.');
      }
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').classList.contains('hidden')) closeModal();
  if (e.key === 'n' && !e.ctrlKey && !e.metaKey && $('#modal').classList.contains('hidden') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { e.preventDefault(); txForm(); }
});
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
window.addEventListener('storage', e => { if (e.key === KEY && sync.mode === 'local') { S = load(); render(); } });

function applyTheme() {
  const t = S.settings.theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => render()); } catch (e) {}

applyTheme();
render();
initShared();
// Chart.js carrega com "defer" junto; se chegar depois, redesenha os gráficos
if (!window.Chart) window.addEventListener('load', () => { if (window.Chart) render(); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

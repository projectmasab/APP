// الوضع التجريبي: كل البيانات تُحفظ في متصفح هذا الجهاز (IndexedDB) دون خادم.
// يطبّق قواعد الصلاحيات نفسها المفروضة في قاعدة البيانات الفعلية حتى تكون التجربة مطابقة.
import { SEED_PROJECTS, SEED_TEMPLATE, SEED_LOG } from './seed.js';
import { DEFAULT_PERMS, PERMS, autoProgress, normPr, today, AppError } from './common.js';

const DB = 'masab-demo', ST = 'kv';
let dbp;
const open = () => dbp ??= new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(ST);
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(ST, mode), q = fn(t.objectStore(ST)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };
const get = k => tx('readonly', s => s.get(k));
const put = (k, v) => tx('readwrite', s => s.put(v, k));
const del = k => tx('readwrite', s => s.delete(k));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

const DEMO_USERS = [
  { id: 'u-admin', email: 'admin@demo.local', name: 'مدير النظام (تجريبي)', phone: '', company: 'مساب', role: 'admin', active: true },
  { id: 'u-exec', email: 'exec@demo.local', name: 'الإدارة العليا (تجريبي)', phone: '', company: 'مساب', role: 'exec', active: true },
  { id: 'u-pm', email: 'pm@demo.local', name: 'مدير مشروع (تجريبي)', phone: '', company: 'مساب', role: 'pm', active: true },
  { id: 'u-eng', email: 'eng@demo.local', name: 'مهندس موقع (تجريبي)', phone: '', company: 'مساب', role: 'engineer', active: true },
  { id: 'u-con', email: 'con@demo.local', name: 'مقاول (تجريبي)', phone: '', company: 'شركة المقاولات', role: 'contractor', active: true },
  { id: 'u-new', email: 'new@demo.local', name: 'مستخدم جديد بانتظار التفعيل', phone: '', company: '', role: 'viewer', active: false },
];

let me = null, permSet = new Set(), cache = {};
const load = async k => cache[k] ??= await get(k);
const save = (k, v) => { cache[k] = v; return put(k, v); };

async function seed() {
  if (await get('seeded')) return;
  const projects = SEED_PROJECTS.map(p => ({ id: p.code, code: p.code, b: p.b, n: p.n, g: p.g, block: p.block, m: p.m, c: p.c, p: p.p, mode: 'manual', f: p.f, t: p.t, r: p.r, poly: p.poly, start: null }));
  const perms = {}; for (const r of Object.keys(DEFAULT_PERMS)) { perms[r] = {}; for (const [k] of PERMS) perms[r][k] = DEFAULT_PERMS[r].includes(k); }
  const mine = g => projects.filter(p => g.includes(p.g)).map(p => p.id);
  const members = { 'u-pm': mine(['مساب أبحر', 'مساب جاردن']), 'u-eng': mine(['مساب أبحر']), 'u-con': mine(['مساب جاردن']) };
  const byB = Object.fromEntries(projects.map(p => [p.b, p]));
  const log = SEED_LOG.map((l, i) => { const p = byB[l.b], t = SEED_TEMPLATE[l.n - 1]; return { id: i + 1, tid: `${p.id}:${l.n}`, pid: p.id, date: l.date, st: l.st, pr: l.st === 'done' ? 100 : 0, note: '', user: 'استيراد من ملف الإكسل', at: l.date + 'T12:00:00', task: { seq: t.n, ph: t.ph, d: t.d, resp: t.resp } }; });
  await put('projects', projects); await put('users', DEMO_USERS); await put('perms', perms); await put('members', members); await put('log', log); await put('files', []);
  await put('seeded', 1);
}

const can = p => !!me && me.active && (me.role === 'admin' || permSet.has(p));
const need = p => { if (!can(p)) throw new AppError('لا تملك صلاحية تنفيذ هذا الإجراء'); };
async function visibleIds() {
  if (!me || !me.active) return new Set();
  const ps = await load('projects');
  if (can('projects.view_all')) return new Set(ps.map(p => p.id));
  return new Set((await load('members'))[me.id] || []);
}
const sees = async pid => { if (!(await visibleIds()).has(pid)) throw new AppError('هذا المشروع غير مسند إليك'); };
const strip = p => can('costs.view') ? { ...p } : { ...p, c: null };

async function tasksOf(pid) {
  let ts = await get('tasks:' + pid);
  if (!ts) {
    const p = (await load('projects')).find(x => x.id === pid);
    const st = Object.fromEntries(SEED_LOG.filter(l => p && l.b === p.b).map(l => [l.n, l]));
    ts = SEED_TEMPLATE.map(t => ({ id: `${pid}:${t.n}`, pid, seq: t.n, ph: t.ph, d: t.d, dur: t.dur, resp: t.resp, st: st[t.n]?.st || 'todo', pr: st[t.n]?.st === 'done' ? 100 : 0, note: '', start: st[t.n]?.date || null, end: st[t.n]?.st === 'done' ? st[t.n].date : null, at: null }));
    await put('tasks:' + pid, ts);
  }
  return ts;
}
async function refreshMe() {
  if (!me) return;
  me = (await load('users')).find(u => u.id === me.id) || null;
  const perms = await load('perms');
  permSet = new Set(me && me.role !== 'admin' ? Object.entries(perms[me.role] || {}).filter(e => e[1]).map(e => e[0]) : PERMS.map(p => p[0]));
}

export const store = {
  mode: 'demo',
  async init() { await seed(); const id = localStorage.getItem('masab-demo-user'); if (id) { me = { id }; await refreshMe(); } return me; },
  async demoAccounts() { return (await load('users')).map(u => ({ id: u.id, name: u.name, role: u.role, active: u.active })); },
  async signInDemo(id) { me = { id }; await refreshMe(); if (!me) throw new AppError('الحساب غير موجود'); localStorage.setItem('masab-demo-user', id); return me; },
  async signIn() { throw new AppError('في الوضع التجريبي اختر أحد الحسابات التجريبية بالأسفل'); },
  async signUp({ name, email, phone, company }) {
    const users = await load('users');
    if (users.some(u => u.email === email)) throw new AppError('هذا البريد مسجّل من قبل');
    const u = { id: 'u-' + uid(), email, name, phone: phone || '', company: company || '', role: 'viewer', active: false };
    await save('users', [...users, u]); return this.signInDemo(u.id);
  },
  async resetPassword() { throw new AppError('استعادة كلمة المرور تعمل بعد ربط التطبيق بقاعدة البيانات'); },
  async signOut() { me = null; permSet = new Set(); localStorage.removeItem('masab-demo-user'); },
  async me() { await refreshMe(); return me ? { user: { ...me }, perms: new Set(permSet) } : null; },

  async projects() { const v = await visibleIds(); return (await load('projects')).filter(p => v.has(p.id)).map(strip); },
  async saveProject(p) {
    need('projects.edit');
    const ps = [...await load('projects')]; let cur = ps.find(x => x.id === p.id);
    if (cur) await sees(cur.id);
    if (ps.some(x => x.code === p.code && x.id !== p.id)) throw new AppError('رمز المشروع مستخدم من قبل');
    const row = { ...(cur || { id: uid(), poly: null, r: '', c: 0 }), code: p.code, b: p.b, n: p.n, g: p.g, block: p.block, m: p.m, f: p.f, t: p.t, mode: p.mode, start: p.start || null, p: p.p };
    if (can('costs.view') && p.c != null) row.c = p.c;
    if (row.mode === 'auto') row.p = autoProgress(await tasksOf(row.id));
    if (cur) ps[ps.indexOf(cur)] = row; else {
      ps.push(row);
      const m = { ...await load('members') }; m[me.id] = [...(m[me.id] || []), row.id]; await save('members', m);
    }
    await save('projects', ps); return strip(row);
  },
  async deleteProject(id) {
    need('projects.delete'); await sees(id);
    await save('projects', (await load('projects')).filter(p => p.id !== id));
    await save('log', (await load('log')).filter(l => l.pid !== id)); await del('tasks:' + id);
    for (const f of (await load('files')).filter(f => f.pid === id)) await del('blob:' + f.id);
    await save('files', (await load('files')).filter(f => f.pid !== id));
  },

  async tasks(pid) { await sees(pid); return (await tasksOf(pid)).map(t => ({ ...t })); },
  async tasksBy({ phase, desc, pids }) { const out = []; for (const p of (await this.projects()).filter(p => !pids || pids.includes(p.id))) out.push(...(await tasksOf(p.id)).filter(t => t.ph === phase && (!desc || t.d === desc)).map(t => ({ ...t }))); return out; },
  async updateTask(task, { st, pr, note, date }) {
    need('tasks.update'); await sees(task.pid);
    const ts = await tasksOf(task.pid), t = ts.find(x => x.id === task.id); date ||= today();
    t.st = st; t.pr = normPr(st, pr); t.note = note || '';
    t.start = st === 'todo' ? null : (t.start || date); t.end = st === 'done' ? (t.end || date) : null; t.at = new Date().toISOString();
    await put('tasks:' + task.pid, ts);
    const log = await load('log');
    await save('log', [...log, { id: (log.at(-1)?.id || 0) + 1, tid: t.id, pid: t.pid, date, st: t.st, pr: t.pr, note: t.note, user: me.name, at: t.at, task: { seq: t.seq, ph: t.ph, d: t.d, resp: t.resp } }]);
    const ps = [...await load('projects')], i = ps.findIndex(p => p.id === t.pid);
    if (i >= 0 && ps[i].mode === 'auto') { ps[i] = { ...ps[i], p: autoProgress(ts) }; await save('projects', ps); }
    return { ...t };
  },
  async updates({ from, to, pid, limit } = {}) {
    const v = await visibleIds(), ps = Object.fromEntries((await load('projects')).map(p => [p.id, p]));
    let a = (await load('log')).filter(l => v.has(l.pid) && ps[l.pid] && (!pid || l.pid === pid) && (!from || l.date >= from) && (!to || l.date <= to));
    a = a.sort((x, y) => (y.at > x.at ? 1 : y.at < x.at ? -1 : y.id - x.id)); if (limit) a = a.slice(0, limit);
    return a.map(l => ({ ...l, project: { n: ps[l.pid].n, b: ps[l.pid].b, g: ps[l.pid].g } }));
  },

  async users() { need('users.manage'); return (await load('users')).map(u => ({ ...u })); },
  async deleteUser() { throw new AppError('حذف المستخدمين غير متاح في الوضع التجريبي'); },
  async saveUser(u) {
    const users = [...await load('users')], i = users.findIndex(x => x.id === u.id);
    if (i < 0) throw new AppError('المستخدم غير موجود');
    if (u.id === me.id && !can('users.manage')) { users[i] = { ...users[i], name: u.name, phone: u.phone, company: u.company }; }
    else {
      need('users.manage');
      if (u.id === me.id && users[i].role === 'admin' && (u.role !== 'admin' || !u.active)) throw new AppError('لا يمكن لمدير النظام تعطيل حسابه أو تغيير دوره بنفسه');
      users[i] = { ...users[i], name: u.name, phone: u.phone, company: u.company, role: u.role, active: !!u.active };
    }
    await save('users', users); await refreshMe();
  },
  async members(userId) { if (userId !== me.id) need('users.manage'); return [...((await load('members'))[userId] || [])]; },
  async updaters() { return []; },
  async setMembers(userId, pids) { need('users.manage'); await save('members', { ...await load('members'), [userId]: [...pids] }); },
  async perms() { return JSON.parse(JSON.stringify(await load('perms'))); },
  async setPerm(role, perm, val) { need('users.manage'); const p = await this.perms(); p[role][perm] = !!val; await save('perms', p); await refreshMe(); },

  async files(pid) { need('files.view'); await sees(pid); return (await load('files')).filter(f => f.pid === pid).sort((a, b) => (a.at < b.at ? 1 : -1)); },
  async upload(pid, cat, file) {
    need('files.upload'); await sees(pid);
    if (file.size > 20 * 1024 * 1024) throw new AppError('الحد الأقصى في الوضع التجريبي 20 ميجابايت للملف');
    const f = { id: uid(), pid, cat, name: file.name, size: file.size, mime: file.type || '', by: me.name, at: new Date().toISOString() };
    await put('blob:' + f.id, file); await save('files', [...await load('files'), f]); return f;
  },
  async fileUrl(f) { need('files.view'); await sees(f.pid); const b = await get('blob:' + f.id); if (!b) throw new AppError('الملف غير موجود'); return URL.createObjectURL(b); },
  async removeFile(f) { need('files.delete'); await sees(f.pid); await del('blob:' + f.id); await save('files', (await load('files')).filter(x => x.id !== f.id)); },

  async resetDemo() { const db = await open(); db.close(); dbp = null; cache = {}; await new Promise((res, rej) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = res; r.onerror = rej; r.onblocked = res; }); localStorage.removeItem('masab-demo-user'); localStorage.removeItem('masab-map-data'); me = null; },
};

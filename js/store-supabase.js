// الوضع الفعلي: Supabase (PostgreSQL + Auth + Storage). الصلاحيات مفروضة في قاعدة البيانات (RLS).
import { CONFIG } from './config.js';
import { PERMS, today, AppError } from './common.js';

const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
const BUCKET = 'project-files', PAGE = 1000;
let me = null, permSet = new Set(), allPerms = null, updSet = new Set();

const MSG = [
  [/Invalid login credentials/i, 'البريد أو كلمة المرور غير صحيحة'],
  [/Email not confirmed/i, 'لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد في بريدك'],
  [/already registered|already been registered/i, 'هذا البريد مسجّل من قبل'],
  [/rate limit|security purposes/i, 'تم تجاوز حد رسائل البريد المسموح به مؤقتًا. انتظر قليلًا ثم أعد المحاولة'],
  [/Password should be/i, 'كلمة المرور قصيرة أو ضعيفة'],
  [/لا يمكن حذف مدير النظام/, 'لا يمكن حذف مدير النظام'],
  [/row-level security|permission denied/i, 'لا تملك صلاحية تنفيذ هذا الإجراء'],
  [/duplicate key.*code/i, 'رمز المشروع مستخدم من قبل'],
  [/Failed to fetch|NetworkError/i, 'تعذّر الاتصال بالخادم. تحقق من الإنترنت'],
];
const fail = e => { const m = e?.message || String(e); throw new AppError((MSG.find(x => x[0].test(m)) || [0, m])[1]); };
const ok = ({ data, error }) => { if (error) fail(error); return data; };
// جلب كل الصفوف على دفعات (الحد الافتراضي للطلب الواحد 1000 صف)
async function all(build) { const out = []; for (let i = 0; ; i += PAGE) { const rows = ok(await build().range(i, i + PAGE - 1)); out.push(...rows); if (rows.length < PAGE) return out; } }

const toProject = (r, cost) => ({ id: r.id, code: r.code, b: r.building_no, n: r.name, g: r.group_name, block: r.block, m: r.duration_months, c: cost ?? null, p: +r.progress, mode: r.progress_mode, f: r.stage, t: r.last_stage_text, r: r.ref, poly: r.poly, start: r.start_date });
const toTask = r => ({ id: r.id, pid: r.project_id, seq: r.seq, ph: r.phase, d: r.description, dur: r.duration_days, resp: r.responsible, st: r.status, pr: r.progress, note: r.note, start: r.actual_start, end: r.actual_end, at: r.updated_at });
const toUser = r => ({ id: r.id, email: r.email, name: r.full_name, phone: r.phone, company: r.company, role: r.role, active: r.active });
const toFile = r => ({ id: r.id, pid: r.project_id, cat: r.category, name: r.name, path: r.path, size: r.size, mime: r.mime, by: r.uploader_name, at: r.created_at });

async function refreshMe() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { me = null; permSet = new Set(); return null; }
  let row = ok(await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle());
  me = row ? toUser(row) : { id: session.user.id, email: session.user.email, name: '', phone: '', company: '', role: 'viewer', active: false };
  const rp = ok(await sb.from('role_permissions').select('role,perm,allowed'));
  allPerms = {}; for (const r of rp) (allPerms[r.role] ??= {})[r.perm] = r.allowed;
  updSet = new Set(ok(await sb.from('project_members').select('project_id').eq('user_id', me.id).eq('can_update', true)).map(r => r.project_id));
  permSet = new Set(me.role === 'admin' ? PERMS.map(p => p[0]) : Object.entries(allPerms[me.role] || {}).filter(e => e[1]).map(e => e[0]));
  return me;
}
const can = p => !!me && me.active && (me.role === 'admin' || permSet.has(p));

// ---------- توثيق المراحل على Google Drive (عبر دالة الخادم drive) ----------
// الدالة منشورة باسم drive، وقد تكون ما زالت بالاسم القديم rapid-worker: يُجرَّب الاسمان ويُحفظ الذي يعمل
let fnName = null, quiet = false;
async function drive(body) {
  let data, error;
  for (const n of fnName ? [fnName] : [...new Set([CONFIG.DRIVE_FUNCTION || 'drive', 'rapid-worker'])]) {
    ({ data, error } = await sb.functions.invoke(n, { body }));
    if (!error) { fnName = n; break; }
    if (error.context?.status !== 404) break;
  }
  if (error) throw new AppError(/Failed to send|fetch/i.test(error.message || '') ? 'تعذّر الاتصال بالخادم. تحقق من الإنترنت' : 'تعذّر تنفيذ العملية على الخادم. أعد المحاولة');
  if (data?.error) throw new AppError(data.error);
  return data;
}
const CHUNK = 8 * 1024 * 1024, wait = ms => new Promise(r => setTimeout(r, ms));   // حجم الجزء مضاعف لـ 256 ك.ب كما يشترط Drive
const xhrPut = (url, range, blob, onp) => new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('PUT', url); x.setRequestHeader('Content-Range', range); if (onp) x.upload.onprogress = e => onp(e.loaded); x.onload = () => res(x); x.onerror = x.ontimeout = x.onabort = () => rej(new Error('net')); x.send(blob); });
const nextByte = x => { const r = x.getResponseHeader('Range'); return r ? +r.split('-')[1] + 1 : null; };
// يرفع الملف إلى جلسة الرفع على أجزاء، ويكمل من حيث توقف إذا انقطع الاتصال. يعيد رقم الملف في Drive
async function putFile(url, file, onp) {
  let from = 0, errs = 0;
  for (;;) {
    const to = Math.min(file.size, from + CHUNK); let x;
    try { x = await xhrPut(url, `bytes ${from}-${to - 1}/${file.size}`, file.slice(from, to), n => onp(from + n)); }
    catch {
      if (++errs > 5) throw new AppError('انقطع الاتصال أثناء الرفع. اضغط «حفظ التحديث» لإعادة المحاولة');
      await wait(1500 * errs);
      // سؤال Drive عمّا وصله فعلًا قبل المتابعة
      try { const s = await xhrPut(url, `bytes */${file.size}`, null); if (s.status === 200 || s.status === 201) return JSON.parse(s.responseText).id; if (s.status === 308) from = nextByte(s) ?? from; } catch { }
      continue;
    }
    if (x.status === 200 || x.status === 201) { onp(file.size); return JSON.parse(x.responseText).id; }
    if (x.status === 308) { from = nextByte(x) ?? to; errs = 0; continue; }
    if (x.status >= 500 && ++errs <= 5) { await wait(1500 * errs); continue; }
    throw new AppError('فشل رفع الملف إلى Google Drive. اضغط «حفظ التحديث» لإعادة المحاولة');
  }
}

export const store = {
  mode: 'supabase',
  // يجهّز مجلد المهمة على Drive ويعيد جلسة رفع لكل ملف
  async mediaStart(task, files) { return (await drive({ action: 'start', task_id: task.id, files: files.map(f => ({ name: f.name, type: f.type, size: f.size })) })).uploads; },
  mediaPut: putFile,
  // ينشئ مجلدات المشاريع والعمائر على Drive مسبقًا (مدير النظام)، على دفعات
  async driveSeed(onp) { for (let off = 0; ;) { const r = await drive({ action: 'seed', offset: off }); off = r.done; onp?.(off); if (!r.more) return off; } },
  async drivePing() { return drive({ action: 'ping' }); },
  async mediaDone(task, ids) { return drive({ action: 'done', task_id: task.id, file_ids: ids }); },
  async init() { return refreshMe(); },
  async demoAccounts() { return []; },
  async signIn({ email, password }) { ok(await sb.auth.signInWithPassword({ email, password })); return refreshMe(); },
  async signUp({ name, email, password, phone, company }) {
    const d = ok(await sb.auth.signUp({ email, password, options: { data: { full_name: name, phone: phone || '', company: company || '' }, emailRedirectTo: location.origin + location.pathname } }));
    if (!d.session) throw new AppError('تم إنشاء الحساب. افتح رسالة التأكيد المرسلة إلى بريدك ثم سجّل الدخول');
    return refreshMe();
  },
  async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
  // رابط استعادة كلمة المرور يعيد المستخدم إلى التطبيق، فيُطلب منه إدخال كلمة مرور جديدة
  onRecovery(cb) { sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY' && !quiet) cb(); }); },
  // الدخول برمز رابط تغيير كلمة المرور الذي أنشأه مدير النظام (يعمل مرة واحدة)
  async recover(hash) { quiet = true; try { ok(await sb.auth.verifyOtp({ token_hash: hash, type: 'recovery' })); } finally { setTimeout(() => quiet = false, 3000); } },
  async setPassword(password) { ok(await sb.auth.updateUser({ password })); },
  async signOut() { await sb.auth.signOut(); me = null; permSet = new Set(); },
  async me() { await refreshMe(); return me ? { user: { ...me }, perms: new Set(permSet), upd: new Set(updSet) } : null; },

  async projects() {
    const rows = await all(() => sb.from('projects').select('*').order('code'));
    const cost = {}; if (can('costs.view')) for (const f of await all(() => sb.from('project_finance').select('project_id,cost'))) cost[f.project_id] = +f.cost;
    return rows.map(r => toProject(r, cost[r.id]));
  },
  async saveProject(p) {
    const row = { code: p.code, building_no: p.b, name: p.n, group_name: p.g, block: p.block, duration_months: p.m, stage: p.f, last_stage_text: p.t || '', progress_mode: p.mode, progress: p.p, start_date: p.start || null };
    let id = p.id;
    if (id) { if (!ok(await sb.from('projects').update(row).eq('id', id).select('id')).length) throw new AppError('لا تملك صلاحية تعديل هذا المشروع'); }
    else { id = crypto.randomUUID(); ok(await sb.from('projects').insert({ id, ...row })); }
    if (can('costs.view') && p.c != null) ok(await sb.from('project_finance').update({ cost: p.c }).eq('project_id', id));
    const r = ok(await sb.from('projects').select('*').eq('id', id).maybeSingle());
    if (!r) throw new AppError('لا تملك صلاحية تعديل هذا المشروع');
    return toProject(r, can('costs.view') ? p.c : null);
  },
  async deleteProject(id) {
    const fs = ok(await sb.from('files').select('path').eq('project_id', id));
    const d = ok(await sb.from('projects').delete().eq('id', id).select('id'));
    if (!d.length) throw new AppError('لا تملك صلاحية حذف هذا المشروع');
    if (fs.length) await sb.storage.from(BUCKET).remove(fs.map(f => f.path));
  },

  async tasks(pid) { return ok(await sb.from('tasks').select('*').eq('project_id', pid).order('seq')).map(toTask); },
  async tasksBy({ phase, desc, pids }) { return (await all(() => { let q = sb.from('tasks').select('*').eq('phase', phase).order('project_id').order('seq'); if (desc) q = q.eq('description', desc); if (pids) q = q.in('project_id', pids); return q; })).map(toTask); },
  async updateTask(task, { st, pr, note, date }) {
    return toTask(ok(await sb.rpc('update_task', { p_task: task.id, p_status: st, p_progress: Math.round(+pr || 0), p_note: note || '', p_date: date || today() })));
  },
  async updates({ from, to, pid, limit } = {}) {
    const build = () => { let q = sb.from('task_updates').select('id,task_id,project_id,report_date,status,progress,note,user_name,created_at,tasks(seq,phase,description,responsible),projects(name,building_no,group_name)').order('created_at', { ascending: false }).order('id', { ascending: false }); if (from) q = q.gte('report_date', from); if (to) q = q.lte('report_date', to); if (pid) q = q.eq('project_id', pid); return q; };
    const rows = limit ? ok(await build().limit(limit)) : await all(build);
    return rows.map(r => ({ id: r.id, tid: r.task_id, pid: r.project_id, date: r.report_date, st: r.status, pr: r.progress, note: r.note, user: r.user_name, at: r.created_at, task: { seq: r.tasks?.seq, ph: r.tasks?.phase, d: r.tasks?.description, resp: r.tasks?.responsible }, project: { n: r.projects?.name, b: r.projects?.building_no, g: r.projects?.group_name } }));
  },

  async users() { return (await all(() => sb.from('profiles').select('*').order('created_at', { ascending: false }))).map(toUser); },
  async saveUser(u) {
    const row = { full_name: u.name, phone: u.phone || '', company: u.company || '' };
    if (can('users.manage')) Object.assign(row, { role: u.role, active: !!u.active });
    ok(await sb.from('profiles').update(row).eq('id', u.id)); await refreshMe();
  },
  // رابط تغيير كلمة مرور مستخدم (مدير النظام فقط): يُنشأ في دالة الخادم لأنه يحتاج مفتاح الخدمة
  async resetLink(id, send) { const r = await drive({ action: 'reset_link', user_id: id, send: !!send }); return send ? true : location.origin + location.pathname + '#rt=' + r.token; },
  // رسائل البريد الإشعارية (pending / activated / password): فشلها لا يوقف أي عملية
  async mail(kind, id) { try { return await drive({ action: 'mail', kind, user_id: id }); } catch { return null; } },
  async deleteUser(id) { ok(await sb.rpc('delete_user', { p_user: id })); },
  async members(userId) { return (await all(() => sb.from('project_members').select('project_id').eq('user_id', userId).eq('can_update', false))).map(r => r.project_id); },
  async updaters(userId) { return (await all(() => sb.from('project_members').select('project_id').eq('user_id', userId).eq('can_update', true))).map(r => r.project_id); },
  // pids: مشاريع يراها المستخدم، upd: مشاريع يُدخل لها التحديث اليومي (ويراها أيضًا)
  async setMembers(userId, pids, upd = []) {
    const want = new Map(pids.map(p => [p, false])); for (const p of upd) want.set(p, true);
    const cur = new Map((await all(() => sb.from('project_members').select('project_id,can_update').eq('user_id', userId))).map(r => [r.project_id, r.can_update]));
    const rem = [...cur.keys()].filter(p => want.get(p) !== cur.get(p)), add = [...want.keys()].filter(p => want.get(p) !== cur.get(p));
    if (rem.length) ok(await sb.from('project_members').delete().eq('user_id', userId).in('project_id', rem));
    if (add.length) ok(await sb.from('project_members').insert(add.map(project_id => ({ project_id, user_id: userId, can_update: want.get(project_id) }))));
  },
  async perms() { if (!allPerms) await refreshMe(); return JSON.parse(JSON.stringify(allPerms || {})); },
  async setPerm(role, perm, val) { ok(await sb.from('role_permissions').upsert({ role, perm, allowed: !!val })); await refreshMe(); },

  async files(pid) { return ok(await sb.from('files').select('*').eq('project_id', pid).order('created_at', { ascending: false })).map(toFile); },
  async upload(pid, cat, file) {
    const id = crypto.randomUUID(), ext = (file.name.match(/\.[A-Za-z0-9]{1,8}$/) || [''])[0].toLowerCase(), path = `${pid}/${id}${ext}`;
    ok(await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false }));
    const { data, error } = await sb.from('files').insert({ id, project_id: pid, category: cat, name: file.name, path, size: file.size, mime: file.type || '', uploaded_by: me.id, uploader_name: me.name }).select().single();
    if (error) { await sb.storage.from(BUCKET).remove([path]); fail(error); }
    return toFile(data);
  },
  async fileUrl(f) { return ok(await sb.storage.from(BUCKET).createSignedUrl(f.path, 600, { download: f.name })).signedUrl; },
  async removeFile(f) {
    const d = ok(await sb.from('files').delete().eq('id', f.id).select('id'));
    if (!d.length) throw new AppError('لا تملك صلاحية حذف هذا الملف');
    await sb.storage.from(BUCKET).remove([f.path]);
  },
};

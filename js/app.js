// إدارة مشاريع مساب: واجهة التطبيق (تعمل على الموبايل والكمبيوتر من المتصفح)
import { CONFIG } from './config.js';
import { ROLES, PERMS, VIEWS, STAGES, STAGE_TO_MAP, STATUS, FILE_CATS, GROUPS, today, addDays, weekOf, monthOf, AppError } from './common.js';

const LIVE = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
const { store } = await import(LIVE ? './store-supabase.js' : './store-demo.js');

// ---------- أدوات ----------
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pct = p => `<bdi>${(Math.round(p * 1000) / 10).toString()}%</bdi>`;
const nf = v => `<bdi>${Math.round(v).toLocaleString('en-US')}</bdi>`;
const mil = v => `<bdi>${(v / 1e6).toFixed(2)}</bdi> مليون`;
const dfmt = (s, o = { day: 'numeric', month: 'long', year: 'numeric' }) => s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('ar-EG-u-nu-latn', o) : '';
const tfmt = s => s ? new Date(s).toLocaleString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
const size = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' م.ب' : Math.max(1, Math.round(b / 1024)) + ' ك.ب';
const digits = s => String(s).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632);
const I = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>', projects: '<path d="M4 21V7l8-4 8 4v14M9 21v-5h6v5M9 9h.01M15 9h.01M9 13h.01M15 13h.01"/>',
  reports: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>', map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
  more: '<path d="M4 6h16M4 12h16M4 18h16"/>', back: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  users: '<path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.500 10a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M21 19v-1a4 4 0 0 0-3-3.800M15.500 3.200a3.500 3.500 0 0 1 0 6.700"/>',
  lock: '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/>', out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>', check: '<path d="M5 12l5 5 9-10"/>',
  print: '<path d="M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', file: '<path d="M6 3h9l4 4v14H6zM14 3v5h5"/>', reset: '<path d="M4 5v5h5M4.600 10a8 8 0 1 1 1.700 7.500"/>',
  user: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', board: '<path d="M4 5h16v14H4zM9.3 5v14M14.7 5v14"/>', bars: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  daily: '<path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4"/><circle cx="12" cy="15" r="1.6"/>', weekly: '<path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M8 15h8"/>', monthly: '<path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M8.5 14h.01M12 14h.01M15.5 14h.01M8.5 17h.01M12 17h.01M15.5 17h.01"/>', steps: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  chev: '<path d="M6 9l6 6 6-6"/>', bell: '<path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21a2 2 0 004 0"/>', rank: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>', table: '<path d="M4 5h16v14H4zM4 10h16M4 15h16M10 5v14"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
let toastT; const toast = (m, bad) => { const t = $('#toast'); t.textContent = m; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => t.className = '', bad ? 5000 : 2600); };
const oops = e => { if (!(e instanceof AppError)) console.error(e); toast(e?.message || 'حدث خطأ غير متوقع', true); };
const sheet = html => { const d = $('#sheet'); d.innerHTML = `<div class="sh"><button class="x" data-close aria-label="إغلاق">×</button>${html}</div>`; if (!d.open) d.showModal(); return d; };
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet' || e.target.closest('[data-close]')) $('#sheet').close(); });
const busy = async (btn, fn) => { if (btn.disabled) return; btn.disabled = true; try { await fn(); } catch (e) { oops(e); } finally { btn.disabled = false; } };

// ---------- الحالة ----------
// الضغط على «التقارير» في القائمة الجانبية (الكمبيوتر) يفتح قائمتها ويغلقها؛ على الجوال يبقى رابطًا عاديًا
addEventListener('click', e => { const a = e.target.closest?.('.tabs a.has-sub'); if (!a || !matchMedia('(min-width:900px)').matches) return; e.preventDefault(); S.repOpen = a.getAttribute('aria-expanded') !== 'true'; a.setAttribute('aria-expanded', S.repOpen); a.nextElementSibling.classList.toggle('open', S.repOpen); });
const S = { user: null, perms: new Set(), projects: null, flt: { q: '', g: '', stage: null }, tflt: 'all', uflt: { q: '', k: 'all', n: 100 } };
const can = p => !!S.user && S.user.active && (S.user.role === 'admin' || S.perms.has(p));
// التحديث اليومي: بصلاحية الدور، أو بإذن خاص للمستخدم على مشاريع محددة
const canUpd = pid => can('tasks.update') || (!!S.user?.active && !!S.upd?.has(pid)), anyUpd = () => can('tasks.update') || (!!S.user?.active && S.upd?.size > 0);
// صفحات العرض تُظهر التكاليف، فكل واحدة تحتاج صلاحيتها مع صلاحية رؤية التكاليف
const canView = id => { const v = VIEWS.find(x => x[0] === id); return !!v && can(v[2]) && can('costs.view'); };
const canMap = () => canView('map');
const viewHref = id => id === 'map' ? '#/map' : '#/view/' + id;
async function session() { const m = await store.me(); S.user = m?.user || null; S.perms = m?.perms || new Set(); S.upd = m?.upd || new Set(); S.projects = null; driveAlive(); }
// مرة كل أسبوع عند فتح التطبيق يُستخدم ربط Google Drive في الخلفية، حتى لا يلغيه Google لعدم الاستخدام (ستة أشهر)
function driveAlive() {
  if (!CONFIG.DRIVE_UPLOAD || !store.drivePing || !S.user?.active) return;
  try { if (Date.now() - (+localStorage.getItem('masab-drive-ping') || 0) < 7 * 864e5) return; } catch { return; }
  store.drivePing().then(() => { try { localStorage.setItem('masab-drive-ping', Date.now()); } catch { } }).catch(() => { });
}
async function projects(force) { if (force || !S.projects) S.projects = (await store.projects()).sort((a, b) => (a.g === b.g ? a.b - b.b : a.g.localeCompare(b.g, 'ar'))); return S.projects; }
const overall = ps => { const withC = ps.filter(p => p.c > 0); if (withC.length) { const c = withC.reduce((s, p) => s + p.c, 0); return withC.reduce((s, p) => s + p.c * p.p, 0) / c; } return ps.length ? ps.reduce((s, p) => s + p.p, 0) / ps.length : 0; };
const stPill = st => `<span class="pill ${st}">${STATUS[st]}</span>`;

// ---------- الهيكل ----------
// التنبيهات في الشريط العلوي: حسابات تنتظر التفعيل (لمن يدير المستخدمين) وتحديثات اليوم. تُجلب مرة كل دقيقة
let ntc = null;
async function notices() {
  try {
    if (!ntc || Date.now() - ntc.at > 60000) { const t = today(); ntc = { at: Date.now(), pend: can('users.manage') ? (await store.users()).filter(u => !u.active) : [], td: await store.updates({ from: t, to: t }) }; }
  } catch { ntc ||= { at: 0, pend: [], td: [] }; }
  const nb = $('#nb'); if (!nb) return;
  // ما ضغط المستخدم عليه «تمّت رؤيتها» يُحفظ على الجهاز لكل حساب، فلا يعود للظهور
  const key = 'masab-seen-' + S.user.id, seen = new Set((() => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } })());
  const pend = ntc.pend.filter(u => !seen.has('u:' + u.id)), td = ntc.td.filter(u => !seen.has('d:' + u.id)), n = pend.length + td.length, d = $('.dot', nb);
  d.textContent = n > 99 ? '99+' : n; d.classList.toggle('hide', !n);
  nb.onclick = () => {
    const sh = sheet(`<h2>التنبيهات</h2>${!n ? '<p class="empty">لا توجد تنبيهات جديدة.</p>' : ''}
    ${pend.length ? `<h3>حسابات تنتظر التفعيل (${pend.length})</h3><div class="feed">${pend.slice(0, 20).map(u => `<a href="#/user/${esc(u.id)}"><strong>${esc(u.name || u.email)}</strong><span class="pill off">غير مفعّل</span><small><bdi>${esc(u.email)}</bdi></small></a>`).join('')}</div>` : ''}
    ${td.length ? `<h3>تحديثات اليوم (${td.length})</h3><div class="feed">${td.slice(0, 30).map(u => `<a href="#/project/${esc(u.pid)}/tasks"><strong>${esc(u.task.d)}</strong>${stPill(u.st)}<small>${esc(u.project.n)} · ${esc(u.user)}</small></a>`).join('')}</div>` : ''}
    ${n ? `<button class="btn pri wide" id="seen">${ic('check')}تمّت رؤيتها</button>` : ''}`);
    if ($('#seen', sh)) $('#seen', sh).onclick = () => {
      pend.forEach(u => seen.add('u:' + u.id)); td.forEach(u => seen.add('d:' + u.id));
      try { localStorage.setItem(key, JSON.stringify([...seen].slice(-800))); } catch { }
      sh.close(); notices(); toast('تم تمييز التنبيهات كمقروءة');
    };
  };
}
function shell({ title, back, body, tab, cls, bare }) {
  // [المعرّف، العنوان، الأيقونة، مسموح، الرابط، يظهر في القائمة الجانبية فقط]
  const views = VIEWS.filter(v => canView(v[0]));
  const tabs = [['home', 'الرئيسية', 'home', true, '#/home'], ['projects', 'المشاريع', 'projects', true, '#/projects'], ['reports', 'التقارير', 'reports', can('reports.view') || views.length > 0, '#/reports'],
    ...views.map((v, i) => [v[0] === 'map' ? 'map' : 'view-' + v[0], v[1], v[3], true, viewHref(v[0]), v[0] !== 'map', i === 0]), ['more', 'الإعدادات', 'gear', true, '#/more']];
  document.body.className = cls || '';
  // قائمة التقارير المنسدلة في القائمة الجانبية: تُفتح تلقائيًا داخل صفحات التقارير، ويبقى اختيار المستخدم محفوظًا
  const rep = String(tab).startsWith('rep-'), vt = tabs.filter(t => t[3] && t.length > 5), sub = rep || vt.some(t => t[0] === tab); if (sub && S.repOpen == null) S.repOpen = true; const repOpen = !!S.repOpen, navTop = $('nav.tabs')?.scrollTop || 0;
  // بطاقة المستخدم في الشريط العلوي: الاسم وتحته الدور
  const me = `<a class="me" href="#/more" title="حسابي">${ic('user')}<span><b>${esc(S.user.name || S.user.email)}</b><small>${ROLES[S.user.role]}</small></span></a>`;
  $('#app').innerHTML = `<div class="shell">
  <header class="top hm"><img src="img/logo.png" alt="مساب"><span class="grow"></span><span class="date"><span class="lg">${dfmt(today(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span><span class="st">${dfmt(today(), { day: 'numeric', month: 'short' })}</span></span><button class="ib" id="nb" aria-label="التنبيهات" title="التنبيهات">${ic('bell')}<b class="dot hide"></b></button>${me}</header>
  ${LIVE ? '' : '<div class="demo noprint">وضع تجريبي: البيانات محفوظة على هذا الجهاز فقط</div>'}
  <main>${bare || cls === 'map' ? `<h1 class="vh" id="pt">${esc(title)}</h1>` : `<div class="ptitle noprint">${back ? `<a class="ib" href="${back}" aria-label="رجوع">${ic('back')}</a>` : ''}<h1 id="pt">${esc(title)}</h1></div>`}${body}</main>
  <nav class="tabs" aria-label="التنقل"><div class="brand"><img src="img/logo.png" alt="مساب"></div>
  ${tabs.filter(t => t[3]).map(t => { const lnk = (x, c) => `<a href="${x[4]}" data-tab="${x[0]}" class="${c}" ${x[0] === tab ? 'aria-current="page"' : ''}>${ic(x[2])}<span>${x[1]}</span></a>`;
    return t[0] === 'reports' ? `<a href="#/reports" data-tab="reports" class="has-sub${sub ? ' on' : ''}" aria-expanded="${repOpen}">${ic('reports')}<span>التقارير</span>${ic('chev')}</a><div class="sub${repOpen ? ' open' : ''}">${(can('reports.view') ? Object.entries(RT) : []).map(([k, v]) => `<a href="#/reports/${k}" data-tab="rep-${k}" class="side" ${tab === 'rep-' + k ? 'aria-current="page"' : ''}>${ic(k)}<span>${v}</span></a>`).join('')}${can('reports.view') ? `<a href="#/stages" data-tab="rep-stages" class="side" ${tab === 'rep-stages' ? 'aria-current="page"' : ''}>${ic('layers')}<span>تقرير المراحل</span></a>` : ''}${vt.map(x => lnk(x, 'side')).join('')}</div>`
      : vt.includes(t) ? (t[0] === 'map' ? lnk(t, 'mob') : '') : lnk(t, ''); }).join('')}</nav></div>`;
  document.title = title + ' | ' + CONFIG.APP_NAME; scrollTo(0, 0); $('nav.tabs').scrollTop = navTop; notices();
  return $('main');
}

// ---------- الدخول ----------
async function viewLogin(mode = 'in', msg = '') {
  document.body.className = '';
  const acc = LIVE ? [] : await store.demoAccounts();
  $('#app').innerHTML = `<div class="login"><form class="box" novalidate>
  <img class="logo" src="img/logo.png" alt="مساب"><h1>${esc(CONFIG.APP_NAME)}</h1>
  <p class="sub">${mode === 'up' ? 'إنشاء حساب جديد' : mode === 'reset' ? 'استعادة كلمة المرور' : 'تسجيل الدخول'}</p>
  ${msg ? `<p class="note">${esc(msg)}</p>` : ''}<p class="err hide" id="err"></p>
  ${mode === 'up' ? `<label class="f">الاسم الكامل<input type="text" name="name" autocomplete="name" required></label>
  <div class="form two"><label class="f">الجوال<input type="tel" name="phone" autocomplete="tel" dir="ltr"></label><label class="f">الجهة / الشركة<input type="text" name="company"></label></div>` : ''}
  <label class="f">البريد الإلكتروني<input type="email" name="email" autocomplete="email" dir="ltr" required></label>
  ${mode !== 'reset' && (LIVE || mode !== 'up') ? `<label class="f">كلمة المرور<input type="password" name="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" dir="ltr" minlength="8" required></label>` : ''}
  <button class="btn pri wide">${mode === 'up' ? 'إنشاء الحساب' : mode === 'reset' ? 'إرسال رابط الاستعادة' : 'دخول'}</button>
  <div class="row" style="justify-content:center">
  ${mode !== 'in' ? '<button type="button" class="lnk" data-m="in">لدي حساب، تسجيل الدخول</button>' : '<button type="button" class="lnk" data-m="up">إنشاء حساب جديد</button><button type="button" class="lnk" data-m="reset">نسيت كلمة المرور</button>'}</div>
  ${mode === 'up' ? '<p class="note">بعد إنشاء الحساب يفعّله مدير النظام ويحدد دورك والمشاريع المسندة إليك.</p>' : ''}
  ${acc.length && mode === 'in' ? `<p class="note">الوضع التجريبي: ادخل بأحد الحسابات التالية لتجربة كل دور.</p><div class="demo-acc">${acc.map(a => `<button type="button" data-demo="${esc(a.id)}"><span><strong>${esc(a.name)}</strong></span><small>${ROLES[a.role]}${a.active ? '' : ' (غير مفعّل)'}</small></button>`).join('')}</div>` : ''}
  </form></div>`;
  const f = $('form'), err = m => { $('#err').textContent = m; $('#err').classList.remove('hide'); };
  f.onclick = e => { const m = e.target.dataset.m, d = e.target.closest('[data-demo]'); if (m) viewLogin(m); if (d) store.signInDemo(d.dataset.demo).then(enter, oops); };
  f.onsubmit = e => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(f)); v.email = (v.email || '').trim().toLowerCase();
    if (!f.checkValidity()) return err(mode === 'up' && !v.name ? 'اكتب الاسم الكامل' : !/^\S+@\S+\.\S+$/.test(v.email) ? 'اكتب بريدًا إلكترونيًا صحيحًا' : 'كلمة المرور 8 أحرف على الأقل');
    busy($('button.pri', f), async () => {
      try {
        if (mode === 'reset') { await store.resetPassword(v.email); return viewLogin('in', 'أرسلنا رابط استعادة كلمة المرور إلى بريدك.'); }
        await (mode === 'up' ? store.signUp(v) : store.signIn(v)); await enter();
      } catch (x) { if (!(x instanceof AppError)) console.error(x); err(x.message || 'تعذّر تنفيذ الطلب'); }
    });
  };
}
function viewPending() {
  store.mail?.('pending');   // إشعار مدير النظام بالبريد مرة واحدة (الخادم يمنع التكرار)
  document.body.className = '';
  $('#app').innerHTML = `<div class="login"><div class="box"><img class="logo" src="img/logo.png" alt="مساب"><h1>حسابك بانتظار التفعيل</h1>
  <p class="note">تم تسجيل حسابك (${esc(S.user.email)}). سيفعّله مدير النظام ويحدد دورك والمشاريع المسندة إليك، ثم تستطيع الدخول.</p>
  <button class="btn pri wide" id="re">تحديث الحالة</button><button class="btn wide" id="so">تسجيل الخروج</button></div></div>`;
  $('#re').onclick = () => enter(); $('#so').onclick = signOut;
}
async function signOut() { await store.signOut(); ntc = null; try { localStorage.removeItem('masab-map-data'); } catch { } S.user = null; S.projects = null; S.flt = { q: '', g: '', stage: null }; S.tflt = 'all'; S.uflt = { q: '', k: 'all', n: 100 }; location.hash = ''; viewLogin(); }
async function enter() { await session(); if (!S.user) return viewLogin(); if (!S.user.active) return viewPending(); if (!location.hash || location.hash === '#/login') location.hash = '#/home'; else route(); }

// ---------- الرئيسية ----------
async function viewHome() {
  const ps = await projects(), t = today(), [wf, wt] = weekOf(t);
  const wk = await store.updates({ from: wf, to: wt }), td = wk.filter(u => u.date === t), recent = await store.updates({ limit: 8 });
  const cnt = STAGES.map((_, i) => ps.filter(p => p.f === i).length), mx = Math.max(1, ...cnt);
  const m = shell({ title: 'الرئيسية', bare: true, tab: 'home', body: `
  <div class="kpis"><div class="kpi"><b>${ps.length}</b><span>${can('projects.view_all') ? 'مشروعًا في النظام' : 'مشروعًا مسندًا إليك'}</span></div>
  <div class="kpi"><b>${pct(overall(ps))}</b><span>${ps.some(p => p.c > 0) ? 'إنجاز مرجّح بالتكلفة' : 'متوسط الإنجاز'}</span></div>
  <div class="kpi alt"><b>${td.length}</b><span>تحديثًا اليوم</span></div><div class="kpi alt"><b>${wk.length}</b><span>تحديثًا هذا الأسبوع</span></div></div>
  <div class="quick">${anyUpd() ? `<a href="#/update">${ic('edit')}إدخال تحديث يومي</a>` : ''}${can('reports.view') ? `<a href="#/reports/daily">${ic('reports')}تقرير اليوم</a>` : ''}${canMap() ? `<a href="#/map">${ic('map')}الخريطة المجسّمة</a>` : ''}${can('projects.edit') ? `<a href="#/project-edit/new">${ic('plus')}مشروع جديد</a>` : ''}</div>
  <div class="split"><section class="card"><h2>المشاريع حسب المرحلة</h2><div class="stg">${STAGES.map((s, i) => `<a href="#/projects/stage/${i}"><span>${s}</span><span class="bar"><i style="width:${cnt[i] / mx * 100}%"></i></span><b class="num">${cnt[i]}</b></a>`).join('')}</div></section>
  <section class="card"><h2>آخر التحديثات</h2>${recent.length ? `<div class="feed">${recent.map(u => `<a href="#/project/${esc(u.pid)}/tasks"><strong>${esc(u.task.d)}</strong>${stPill(u.st)}<small>${esc(u.project.n)} · ${esc(u.user)} · ${dfmt(u.date, { day: 'numeric', month: 'short' })}</small></a>`).join('')}</div>` : '<p class="empty">لا توجد تحديثات بعد.</p>'}</section></div>` });
  if (!ps.length) m.insertAdjacentHTML('afterbegin', '<p class="note">لا توجد مشاريع مسندة إليك حتى الآن. اطلب من مدير النظام إسناد مشاريعك.</p>');
}

// ---------- المشاريع ----------
const pCard = p => `<a class="pc" href="#/project/${esc(p.id)}"><span class="no">${esc(p.b ?? '')}</span><strong>${esc(p.n)}</strong><span class="num">${pct(p.p)}</span><small>${esc(p.g)} · ${STAGES[p.f]}</small><span class="meter"><i style="width:${p.p * 100}%"></i></span></a>`;
async function viewProjects(a, b) {
  if (a === 'stage') S.flt = { q: '', g: '', stage: +b }; else if (a === 'all') S.flt = { q: '', g: '', stage: null };
  const ps = await projects(), gs = [...new Set(ps.map(p => p.g))];
  const m = shell({ title: 'المشاريع', tab: 'projects', body: `
  <input type="search" id="q" placeholder="ابحث برقم العمارة أو اسم المشروع" value="${esc(S.flt.q)}" aria-label="بحث">
  <div class="chips" id="gs"></div><p class="mut sm" id="cnt"></p><div class="plist" id="list"></div>
  ${can('projects.edit') ? `<a class="btn pri fab" href="#/project-edit/new">${ic('plus')}مشروع جديد</a>` : ''}` });
  const draw = () => {
    const q = digits(S.flt.q.trim()), f = ps.filter(p => (!S.flt.g || p.g === S.flt.g) && (S.flt.stage == null || p.f === S.flt.stage) && (!q || `${p.n} ${p.g} ${p.b} ${p.code}`.includes(q)));
    $('#gs').innerHTML = `<button class="chip" data-g="" aria-pressed="${!S.flt.g && S.flt.stage == null}">الكل <b>${ps.length}</b></button>` + (S.flt.stage != null ? `<button class="chip" aria-pressed="true" data-g="">المرحلة: ${STAGES[S.flt.stage]} ×</button>` : '') + gs.map(g => `<button class="chip" data-g="${esc(g)}" aria-pressed="${S.flt.g === g}">${esc(g)} <b>${ps.filter(p => p.g === g).length}</b></button>`).join('');
    $('#cnt').innerHTML = f.length ? `المعروض ${f.length} من ${ps.length}، ومتوسط إنجازها ${pct(overall(f))}` : '';
    $('#list').innerHTML = f.map(pCard).join('') || '<p class="empty">لا يوجد مشروع مطابق.</p>';
  };
  draw(); $('#q').oninput = e => { S.flt.q = e.target.value; draw(); };
  $('#gs').onclick = e => { const c = e.target.closest('[data-g]'); if (c) { S.flt.g = c.dataset.g; if (!c.dataset.g) S.flt.stage = null; draw(); } };
}

// تصغير الصور الكبيرة قبل الرفع ليكون سريعًا من الموقع؛ الفيديو وباقي الصيغ تُرفع كما هي
async function shrink(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 1.5e6) return f;
  try {
    const bm = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 2560 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
    c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height); bm.close?.();
    const o = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    return o && o.size < f.size ? new File([o], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
  } catch { return f; }
}
function taskSheet(t, done) {
  let st = t.st, cam = null, lock = false;
  // توثيق المرحلة بالصور: يظهر في «قيد العمل» و«منتهي»، وتُرفع الملفات إلى مجلد المهمة على Google Drive عند الحفظ
  const MD = !!CONFIG.DRIVE_UPLOAD && !!store.mediaStart, md = [], desk = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const d = sheet(`<h2>${esc(t.d)}</h2><p class="mut sm">${esc(t.ph)} · ${esc(t.resp)} · المدة ${t.dur} يوم</p>
  <div class="seg" id="st">${Object.entries(STATUS).map(([k, v]) => `<button type="button" data-st="${k}">${v}</button>`).join('')}</div>
  <label class="f" id="prw">نسبة إنجاز المهمة: <bdi id="prv"></bdi><input type="range" id="pr" min="25" max="100" step="25" value="${t.st === 'doing' ? Math.min(75, Math.max(25, Math.round(t.pr / 25) * 25)) : 50}"></label>
  ${MD ? `<div class="md" id="mdw"><b>توثيق المرحلة بالصور</b>
  <div class="row"><button type="button" class="btn sm" data-m="photo">تصوير صورة</button>${desk ? '' : '<button type="button" class="btn sm" data-m="video">تصوير فيديو</button>'}<button type="button" class="btn sm" data-m="pick">من الجهاز</button></div>
  <input type="file" id="fph" accept="image/*" capture="environment" hidden><input type="file" id="fvd" accept="video/*" capture="environment" hidden><input type="file" id="fpk" accept="image/*,video/*" multiple hidden>
  <div id="cam" class="hide"><video autoplay playsinline muted></video><div class="row"><button type="button" class="btn pri sm" id="snap">التقاط الصورة</button><button type="button" class="btn sm" id="camx">إغلاق الكاميرا</button></div></div>
  <div id="mdl"></div></div>` : ''}
  <label class="f">تاريخ التقرير<input type="date" id="dt" value="${today()}" max="${today()}"></label>
  <label class="f">ملاحظات الموقع<textarea id="nt" placeholder="اختياري">${esc(t.note)}</textarea></label>
  <button class="btn pri wide" id="sv">حفظ التحديث</button>`);
  const camOff = () => { cam?.getTracks().forEach(x => x.stop()); cam = null; $('#cam', d)?.classList.add('hide'); };
  const draw = () => { $$('#st button', d).forEach(b => b.setAttribute('aria-pressed', b.dataset.st === st)); $('#prw', d).classList.toggle('hide', st !== 'doing'); $('#prv', d).textContent = $('#pr', d).value + '%'; if (MD) { $('#mdw', d).classList.toggle('hide', st === 'todo'); if (st === 'todo') camOff(); } };
  // المحرك أربع خطوات فقط: 25 و50 و75 ثم 100 التي تحوّل المهمة إلى «منتهي»
  draw(); $('#st', d).onclick = e => { if (e.target.dataset.st) { st = e.target.dataset.st; if (st === 'doing' && $('#pr', d).value === '100') $('#pr', d).value = 75; draw(); } };
  $('#pr', d).oninput = draw; $('#pr', d).onchange = () => { if ($('#pr', d).value === '100') { st = 'done'; draw(); } };
  const list = () => { $('#mdl', d).innerHTML = md.map((m, i) => `<div class="mi"><span>${esc(m.f.name)}</span><small>${size(m.f.size)}</small>${m.id ? '<i>تم الرفع</i>' : lock ? `<progress max="100" value="${m.p}"></progress>` : `<button type="button" data-rm="${i}" aria-label="إزالة">×</button>`}</div>`).join(''); };
  const setP = (m, n) => { m.p = Math.min(100, Math.round(n / m.f.size * 100)); const el = $$('#mdl .mi', d)[md.indexOf(m)]?.querySelector('progress'); if (el) el.value = m.p; };
  const add = async fl => {
    for (const f of fl) {
      if (!/^(image|video)\//.test(f.type)) { toast('يُسمح بالصور والفيديو فقط', true); continue; }
      if (md.length >= 20) { toast('الحد الأقصى 20 ملفًا في التحديث الواحد', true); break; }
      const g = await shrink(f), vid = g.type.startsWith('video/');
      if (g.size > (vid ? 200 : 30) * 1048576) { toast(vid ? 'حجم الفيديو أكبر من 200 ميجابايت' : 'حجم الصورة أكبر من 30 ميجابايت', true); continue; }
      md.push({ f: g, id: null, p: 0 });
    }
    list();
  };
  if (MD) {
    d.addEventListener('close', camOff, { once: true });
    ['fph', 'fvd', 'fpk'].forEach(i => $('#' + i, d).onchange = e => { const fl = [...e.target.files]; e.target.value = ''; add(fl); });
    $('#mdw', d).onclick = async e => {
      const k = e.target.dataset.m; if (lock) return;
      if (e.target.dataset.rm) { md.splice(+e.target.dataset.rm, 1); list(); }
      else if (k === 'pick') $('#fpk', d).click();
      else if (k === 'video') $('#fvd', d).click();
      else if (k === 'photo') {
        // الجوال يفتح كاميرته مباشرة؛ الكمبيوتر يشغّل كاميرا الويب داخل النافذة
        if (!desk || !navigator.mediaDevices?.getUserMedia) return $('#fph', d).click();
        try { camOff(); cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } } }); $('#cam video', d).srcObject = cam; $('#cam', d).classList.remove('hide'); }
        catch { toast('تعذّر تشغيل الكاميرا. اسمح بها من المتصفح أو استخدم «من الجهاز»', true); }
      }
      else if (e.target.id === 'snap') { const v = $('#cam video', d); if (!v.videoWidth) return; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); c.toBlob(o => o && add([new File([o], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' })]), 'image/jpeg', .9); }
      else if (e.target.id === 'camx') camOff();
    };
  }
  $('#sv', d).onclick = e => busy(e.target, async () => {
    const send = MD && st !== 'todo' && md.length > 0;
    if (send) {
      // الرفع أولًا ثم حفظ التحديث. ما اكتمل رفعه لا يُعاد عند إعادة المحاولة
      camOff(); lock = true; list(); e.target.textContent = 'جارٍ رفع الملفات…';
      try {
        const todo = md.filter(m => !m.id);
        if (todo.length) { const ups = await store.mediaStart(t, todo.map(m => m.f)); for (let i = 0; i < todo.length; i++) { todo[i].id = await store.mediaPut(ups[i].url, todo[i].f, n => setP(todo[i], n)); list(); } }
        const reg = md.filter(m => !m.reg); if (reg.length) { await store.mediaDone(t, reg.map(m => m.id)); reg.forEach(m => m.reg = true); }
      } finally { lock = false; if ($('#mdl', d)) list(); e.target.textContent = 'حفظ التحديث'; }
    }
    const n = await store.updateTask(t, { st, pr: +$('#pr', d).value, note: $('#nt', d).value.trim(), date: $('#dt', d).value || today() }); S.projects = null; d.close(); toast(send ? `تم حفظ التحديث ورفع الملفات إلى Google Drive (${md.length})` : 'تم حفظ التحديث وإضافته إلى التقارير'); done(n);
  });
}
const tRow = (t, ed) => `<button class="tk" data-t="${esc(t.id)}" ${ed ? '' : 'disabled'}><span class="sq">${t.seq}</span><span>${esc(t.d)}</span>${stPill(t.st)}<small>${esc(t.resp)}${t.st === 'doing' ? ` · <bdi>${t.pr}%</bdi>` : ''}${t.note ? ' · ' + esc(t.note) : ''}</small></button>`;

async function viewProject(id, tab = 'overview') {
  const p = (await projects()).find(x => x.id === id);
  if (!p) return shell({ title: 'المشروع', back: '#/projects', tab: 'projects', body: '<p class="empty">المشروع غير موجود أو غير مسند إليك.</p>' });
  const tabs = [['overview', 'نظرة عامة', true], ['tasks', 'المهام', true], ['files', 'الملفات', can('files.view')], ['log', 'السجل', true]];
  const m = shell({ title: p.n, back: '#/projects', tab: 'projects', body: `<div class="chips noprint">${tabs.filter(t => t[2]).map(t => `<a class="chip" href="#/project/${esc(id)}/${t[0]}" ${t[0] === tab ? 'aria-current="page"' : ''}>${t[1]}</a>`).join('')}</div><div id="pv" style="display:contents"><p class="empty">جارٍ التحميل…</p></div>` });
  const pv = $('#pv', m);
  if (tab === 'overview') {
    pv.innerHTML = `<section class="card hero"><p class="mut sm">${esc(p.g)}${p.code ? ' · ' + esc(p.code) : ''}</p><div class="row"><span class="big">${pct(p.p)}</span><span class="grow">نسبة الإنجاز<br><small class="mut">${p.mode === 'auto' ? 'محسوبة تلقائيًا من المهام' : 'مدخلة يدويًا'}</small></span><span class="pill plain">${STAGES[p.f]}</span></div>
    <div class="meter"><i style="width:${p.p * 100}%"></i></div>${p.t ? `<p>${esc(p.t)}</p>` : ''}</section>
    <section class="card"><h2>بيانات المشروع</h2><dl class="kv"><dt>رقم العمارة</dt><dd>${esc(p.b ?? '')}</dd><dt>البلوك</dt><dd>${esc(p.block ?? '')}</dd><dt>المدة المستهدفة</dt><dd>${p.m} شهر</dd><dt>تاريخ البداية</dt><dd>${p.start ? dfmt(p.start) : 'غير محدد'}</dd>
    ${p.c != null ? `<dt>تكلفة البناء</dt><dd>${nf(p.c)} ريال</dd><dt>تكلفة المتبقي</dt><dd>${nf(p.c * (1 - p.p))} ريال</dd>` : ''}<dt>على الخريطة</dt><dd>${p.poly ? 'نعم' : 'لم تُرسم حدود القطعة'}</dd></dl></section>
    <div class="row">${canUpd(id) ? `<a class="btn pri" href="#/project/${esc(id)}/tasks">${ic('check')}تحديث المهام</a>` : ''}${can('projects.edit') ? `<a class="btn" href="#/project-edit/${esc(id)}">${ic('edit')}تعديل البيانات</a>` : ''}${canMap() && p.poly ? `<a class="btn" href="#/map/${esc(p.b)}">${ic('map')}على الخريطة</a>` : ''}${can('projects.delete') ? `<button class="btn dang" id="del">${ic('trash')}حذف</button>` : ''}</div>`;
    if ($('#del')) $('#del').onclick = () => { const d = sheet(`<h2>حذف المشروع؟</h2><p>سيُحذف «${esc(p.n)}» مع مهامه وسجله وملفاته نهائيًا، ولا يمكن التراجع.</p><div class="row"><button class="btn dang grow" id="yes">نعم، احذف</button><button class="btn grow" data-close>إلغاء</button></div>`); $('#yes', d).onclick = e => busy(e.target, async () => { await store.deleteProject(id); S.projects = null; d.close(); toast('تم حذف المشروع'); location.hash = '#/projects'; }); };
  } else if (tab === 'tasks') {
    let ts = await store.tasks(id); const ed = canUpd(id);
    const draw = () => {
      const c = k => ts.filter(t => t.st === k).length, phs = [...new Set(ts.map(t => t.ph))], firstOpen = phs.find(ph => ts.some(t => t.ph === ph && t.st !== 'done'));
      const keep = new Set($$('details.ph[open]', pv).map(d => d.dataset.ph)), had = !!$('details.ph', pv);
      pv.innerHTML = `<div class="chips">${[['all', 'غير المنتهية', ts.length - c('done')], ['doing', STATUS.doing, c('doing')], ['todo', STATUS.todo, c('todo')], ['done', STATUS.done, c('done')]].map(([k, l, n]) => `<button class="chip" data-f="${k}" aria-pressed="${S.tflt === k}">${l} <b>${n}</b></button>`).join('')}</div>
      ${ed ? '' : '<p class="note">للعرض فقط: لا تملك صلاحية تحديث المهام.</p>'}` + (phs.map(ph => {
        const all = ts.filter(t => t.ph === ph), a = all.filter(t => S.tflt === 'all' ? t.st !== 'done' : t.st === S.tflt); if (!a.length) return '';
        const dn = all.filter(t => t.st === 'done').length, act = all.some(t => t.st === 'doing');
        const open = had ? keep.has(ph) : (S.tflt !== 'all' || act || ph === firstOpen);
        return `<details class="ph ${dn === all.length ? 'alld' : act ? 'act' : ''}" data-ph="${esc(ph)}" ${open ? 'open' : ''}><summary><span>${esc(ph)}</span><small>${dn} / ${all.length}</small></summary>${a.map(t => tRow(t, ed)).join('')}</details>`;
      }).join('') || '<p class="empty">لا توجد مهام بهذه الحالة.</p>');
    };
    draw();
    pv.onclick = e => { const f = e.target.closest('[data-f]'), b = e.target.closest('.tk'); if (f) { S.tflt = f.dataset.f; $$('details.ph', pv).forEach(d => d.remove()); draw(); } else if (b && ed) taskSheet(ts.find(t => t.id === b.dataset.t), n => { ts = ts.map(t => t.id === n.id ? n : t); draw(); }); };
  } else if (tab === 'files' && can('files.view')) {
    const draw = async () => {
      const fs = await store.files(id);
      pv.innerHTML = (can('files.upload') ? `<form class="card form" id="up"><h2>رفع ملفات إلى المشروع</h2><div class="form two"><label class="f">التصنيف<select name="cat">${FILE_CATS.map(c => `<option>${c}</option>`).join('')}</select></label><label class="f">الملفات<input type="file" name="f" multiple required style="min-height:46px;border:1.5px solid var(--frame);border-radius:4px;padding:8px;width:100%"></label></div><button class="btn pri">${ic('plus')}رفع</button></form>` : '') +
        `<section class="card"><h2>ملفات المشروع (${fs.length})</h2>${fs.length ? FILE_CATS.filter(c => fs.some(f => f.cat === c)).map(c => `<h3 class="mut" style="margin:12px 0 2px">${c}</h3>` + fs.filter(f => f.cat === c).map(f => `<div class="frow"><strong>${esc(f.name)}</strong><span class="acts"><button class="btn sm" data-open="${esc(f.id)}">${ic('down')}فتح</button>${can('files.delete') ? `<button class="btn sm dang" data-rm="${esc(f.id)}" aria-label="حذف ${esc(f.name)}">${ic('trash')}</button>` : ''}</span><small>${size(f.size)} · ${esc(f.by)} · ${tfmt(f.at)}</small></div>`).join('')).join('') : '<p class="empty">لم يُرفع أي ملف لهذا المشروع بعد.</p>'}</section>`;
      const up = $('#up', pv); if (up) up.onsubmit = e => { e.preventDefault(); busy($('button', up), async () => { const files = [...up.f.files]; for (const f of files) await store.upload(id, up.cat.value, f); toast(files.length > 1 ? `تم رفع ${files.length} ملفات` : 'تم رفع الملف'); await draw(); }); };
      pv.onclick = e => { const o = e.target.closest('[data-open]'), r = e.target.closest('[data-rm]'), f = fs.find(x => x.id === (o || r)?.dataset[o ? 'open' : 'rm']); if (!f) return;
        if (o) busy(o, async () => { const u = await store.fileUrl(f), a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; if (!/^(image|application\/pdf)/.test(f.mime)) a.download = f.name; document.body.append(a); a.click(); a.remove(); });
        else { const d = sheet(`<h2>حذف الملف؟</h2><p>سيُحذف «${esc(f.name)}» نهائيًا.</p><div class="row"><button class="btn dang grow" id="yes">نعم، احذف</button><button class="btn grow" data-close>إلغاء</button></div>`); $('#yes', d).onclick = ev => busy(ev.target, async () => { await store.removeFile(f); d.close(); toast('تم حذف الملف'); await draw(); }); } };
    };
    await draw();
  } else {
    const us = await store.updates({ pid: id, limit: 200 });
    pv.innerHTML = `<section class="card"><h2>سجل تحديثات المشروع</h2>${us.length ? `<div class="feed">${us.map(u => `<div><strong>${esc(u.task.d)}</strong>${stPill(u.st)}<small>${esc(u.task.ph)} · ${esc(u.user)} · ${dfmt(u.date)}${u.st === 'doing' ? ` · <bdi>${u.pr}%</bdi>` : ''}${u.note ? ' · ' + esc(u.note) : ''}</small></div>`).join('')}</div>` : '<p class="empty">لا توجد تحديثات مسجلة لهذا المشروع.</p>'}</section>`;
  }
}

async function viewProjectEdit(id) {
  if (!can('projects.edit')) return denied();
  const ps = await projects(), cur = id === 'new' ? null : ps.find(p => p.id === id);
  if (id !== 'new' && !cur) return denied();
  const nextCode = 'PRJ-' + String(Math.max(0, ...ps.map(p => +(String(p.code).match(/\d+/) || [0])[0])) + 1).padStart(3, '0');
  const p = cur || { code: nextCode, b: '', n: '', g: '', block: '', m: 8, c: 0, p: 0, mode: 'auto', f: 0, t: '', start: '' };
  const gs = [...new Set([...Object.keys(GROUPS), ...ps.map(x => x.g)])];
  const m = shell({ title: cur ? 'تعديل بيانات المشروع' : 'مشروع جديد', back: cur ? `#/project/${esc(id)}` : '#/projects', tab: 'projects', body: `<form class="card form cols" novalidate>
  <label class="f full">اسم المشروع<input type="text" name="n" value="${esc(p.n)}" required></label>
  <label class="f">رقم العمارة / القطعة<input type="number" name="b" value="${esc(p.b)}" inputmode="numeric" required></label>
  <label class="f">رمز المشروع<input type="text" name="code" value="${esc(p.code)}" dir="ltr" required></label>
  <label class="f">المجموعة<input type="text" name="g" value="${esc(p.g)}" list="gl" required><datalist id="gl">${gs.map(g => `<option value="${esc(g)}">`).join('')}</datalist></label>
  <label class="f">رقم البلوك<input type="number" name="block" value="${esc(p.block ?? '')}" inputmode="numeric"></label>
  <label class="f">المدة المستهدفة (شهر)<input type="number" name="m" value="${esc(p.m)}" min="1" max="60" inputmode="numeric" required></label>
  <label class="f">تاريخ البداية<input type="date" name="start" value="${esc(p.start || '')}"></label>
  ${can('costs.view') ? `<label class="f full">تكلفة البناء (ريال)<input type="number" name="c" value="${esc(p.c ?? 0)}" min="0" step="any" inputmode="decimal"></label>` : ''}
  <label class="f">المرحلة الحالية<select name="f">${STAGES.map((s, i) => `<option value="${i}" ${i === p.f ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
  <label class="f">نسبة الإنجاز %<input type="number" name="p" value="${Math.round(p.p * 1000) / 10}" min="0" max="100" step="0.1" inputmode="decimal"></label>
  <label class="sw full"><input type="checkbox" name="auto" ${p.mode === 'auto' ? 'checked' : ''}><span>احتساب نسبة الإنجاز تلقائيًا من المهام<small>مجموع (مدة المهمة × نسبتها) ÷ مجموع المدد. عند الإيقاف تُدخل النسبة يدويًا.</small></span></label>
  <label class="f full">وصف آخر مرحلة وصل إليها العمل<textarea name="t" placeholder="مثال: من الحفر حتى أعمدة الدور الأول">${esc(p.t)}</textarea></label>
  ${cur ? '' : '<p class="note full">عند الحفظ تُنشأ للمشروع مهام القالب القياسي (182 مهمة) تلقائيًا. ظهوره على الخريطة المجسّمة يحتاج رسم حدود قطعته على المخطط.</p>'}
  <p class="err hide full" id="err"></p><div class="row full"><button class="btn pri grow">حفظ</button><a class="btn" href="${cur ? `#/project/${esc(id)}` : '#/projects'}">إلغاء</a></div></form>` });
  const f = $('form', m), sync = () => { f.p.disabled = f.auto.checked; }; sync(); f.auto.onchange = sync;
  f.onsubmit = e => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(f)), err = t => { $('#err').textContent = t; $('#err').classList.remove('hide'); };
    if (!v.n.trim() || !v.b || !v.code.trim() || !v.g.trim()) return err('أكمل الحقول المطلوبة: الاسم، رقم العمارة، الرمز، المجموعة');
    const pp = Math.max(0, Math.min(100, +f.p.value || 0)) / 100;
    busy($('button.pri', f), async () => { const r = await store.saveProject({ id: cur?.id, code: v.code.trim(), b: +v.b, n: v.n.trim(), g: v.g.trim(), block: v.block ? +v.block : (GROUPS[v.g.trim()] ?? null), m: +v.m || 8, c: v.c != null ? Math.max(0, +v.c || 0) : null, p: pp, mode: f.auto.checked ? 'auto' : 'manual', f: +v.f, t: v.t.trim(), start: v.start || null }); S.projects = null; toast('تم حفظ بيانات المشروع'); location.hash = `#/project/${r.id}`; });
  };
}

// ---------- إدخال التحديث اليومي ----------
async function viewUpdate(pid) {
  if (!anyUpd()) return denied();
  const ps = (await projects()).filter(p => canUpd(p.id)); pid ||= localStorage.getItem('masab-last-project'); if (!ps.some(p => p.id === pid)) pid = ps[0]?.id;
  const m = shell({ title: 'إدخال تحديث يومي', back: '#/home', tab: 'home', body: ps.length ? `<label class="f">المشروع<select id="sel">${[...new Set(ps.map(p => p.g))].map(g => `<optgroup label="${esc(g)}">${ps.filter(p => p.g === g).map(p => `<option value="${esc(p.id)}" ${p.id === pid ? 'selected' : ''}>${esc(p.n)}</option>`).join('')}</optgroup>`).join('')}</select></label><div id="uv" style="display:contents"></div>` : '<p class="empty">لا توجد مشاريع مسندة إليك.</p>' });
  if (!ps.length) return;
  $('#sel', m).onchange = e => { location.hash = '#/update/' + e.target.value; };
  localStorage.setItem('masab-last-project', pid);
  let ts = await store.tasks(pid); const uv = $('#uv', m);
  const draw = () => {
    const doing = ts.filter(t => t.st === 'doing'), next = ts.filter(t => t.st === 'todo').slice(0, 6), dn = ts.filter(t => t.st === 'done').length;
    uv.innerHTML = `<p class="mut sm">المنتهي ${dn} من ${ts.length} مهمة. اضغط على المهمة لتحديث حالتها، ويُضاف التحديث إلى تقارير اليوم تلقائيًا.</p>
    <details class="ph act" open><summary><span>مهام قيد العمل</span><small>${doing.length}</small></summary>${doing.map(t => tRow(t, true)).join('') || '<p class="empty">لا توجد مهام قيد العمل.</p>'}</details>
    <details class="ph" open><summary><span>المهام التالية في التسلسل</span><small>${next.length}</small></summary>${next.map(t => tRow(t, true)).join('') || '<p class="empty">اكتملت كل المهام.</p>'}</details>
    <a class="btn wide" href="#/project/${esc(pid)}/tasks">عرض كل مهام المشروع</a>`;
  };
  draw(); uv.onclick = e => { const b = e.target.closest('.tk'); if (b) taskSheet(ts.find(t => t.id === b.dataset.t), n => { ts = ts.map(t => t.id === n.id ? n : t); draw(); }); };
}

// ---------- تقرير المراحل: فلاتر (مرحلة رئيسية / فرعية / مشروع / مبنى) وحالة كل مهمة في كل مبنى ----------
async function viewStages(keep) {
  if (!can('reports.view')) return denied();
  const ps = await projects(); if (!ps.length) return shell({ title: 'تقرير المراحل', tab: 'rep-stages', body: '<p class="empty">لا توجد مشاريع.</p>' });
  const tpl = S.tpl ||= (await store.tasks(ps[0].id)).map(t => ({ seq: t.seq, ph: t.ph, d: t.d }));
  // الدخول إلى الصفحة يبدأ دائمًا بفلاتر فارغة، ولا تُعرض بيانات إلا بعد الضغط على «عرض»
  if (keep !== true || !S.sf) S.sf = { ph: '', d: '', g: '', pid: '', show: false };
  const phs = [...new Set(tpl.map(t => t.ph))], f = S.sf;
  if (!phs.includes(f.ph)) { f.ph = ''; f.show = false; }
  const subs = tpl.filter(t => t.ph === f.ph); if (!subs.some(t => t.d === f.d)) f.d = '';
  const gs = [...new Set(ps.map(p => p.g))]; if (!gs.includes(f.g)) f.g = '';
  const bs = ps.filter(p => !f.g || p.g === f.g); if (!bs.some(p => p.id === f.pid)) f.pid = '';
  const sel = bs.filter(p => !f.pid || p.id === f.pid), byId = Object.fromEntries(ps.map(p => [p.id, p]));
  const rows = f.show ? (await store.tasksBy({ phase: f.ph, desc: f.d || undefined, pids: sel.length === ps.length ? undefined : sel.map(p => p.id) })).filter(t => byId[t.pid]) : [];
  const c = k => rows.filter(t => t.st === k).length, opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
  const cols = ['المبنى', 'المرحلة الفرعية', 'الجهة المسئولة', 'الحالة', 'نسبة الإنجاز', 'ملاحظات'];
  const m = shell({ title: 'تقرير المراحل', tab: 'rep-stages', body: `<div class="card form rep">
  <div class="rhead"><div><h1>تقرير المراحل</h1><p>${esc(f.ph)}${f.d ? ' · ' + esc(f.d) : ''} · ${f.g ? esc(f.g) : 'كل المشاريع'} · تاريخ الطباعة: ${dfmt(today())}</p></div><img src="img/logo.png" alt="مساب"></div>
  <div class="form cols noprint" id="sf"><label class="f">المرحلة الرئيسية<select name="ph">${opt('', 'اختر المرحلة الرئيسية', f.ph)}${phs.map(p => opt(p, p, f.ph)).join('')}</select></label>
  <label class="f">المرحلة الفرعية<select name="d" ${f.ph ? '' : 'disabled'}>${opt('', 'كل المراحل الفرعية', f.d)}${subs.map(t => opt(t.d, t.d, f.d)).join('')}</select></label>
  <label class="f">المشروع<select name="g">${opt('', 'كل المشاريع', f.g)}${gs.map(g => opt(g, g, f.g)).join('')}</select></label>
  <label class="f">المبنى<select name="pid">${opt('', 'كل المباني', f.pid)}${bs.map(p => opt(p.id, p.n, f.pid)).join('')}</select></label>
  <button type="button" class="btn pri" id="go">عرض</button></div>
  ${!f.show ? '<p class="empty noprint">اختر المرحلة الرئيسية وبقية الفلاتر ثم اضغط «عرض».</p>' : `<div class="kpis"><div class="kpi"><b>${sel.length}</b><span>مبنى</span></div><div class="kpi"><b>${c('done')}</b><span>مهمة منتهية</span></div><div class="kpi alt"><b>${c('doing')}</b><span>مهمة قيد العمل</span></div><div class="kpi alt"><b>${c('todo')}</b><span>مهمة لم تبدأ</span></div></div>
  <div class="tw ft"><table class="stack"><thead class="psp"><tr><td colspan="6"></td></tr></thead><tfoot class="psp"><tr><td colspan="6"></td></tr></tfoot><tbody>${[...new Set(sel.map(p => p.g))].map(g => `<tr class="gr"><td colspan="6">${esc(g)}</td></tr><tr class="hd">${cols.map(x => `<th>${x}</th>`).join('')}</tr>` + sel.filter(p => p.g === g).map(p => rows.filter(t => t.pid === p.id).sort((a, b) => a.seq - b.seq).map(t => `<tr><td data-l="المبنى"><a href="#/project/${esc(p.id)}/tasks">${esc(p.n)}</a></td><td data-l="المرحلة الفرعية">${esc(t.d)}</td><td data-l="الجهة المسئولة">${esc(t.resp)}</td><td data-l="الحالة">${stPill(t.st)}</td><td data-l="نسبة الإنجاز" class="n"><bdi>${t.pr}%</bdi></td><td data-l="ملاحظات">${esc(t.note || '')}</td></tr>`).join('')).join('')).join('')}</tbody></table></div>
  <div class="row noprint"><button class="btn pri" id="pr">${ic('print')}طباعة / حفظ PDF</button></div>`}</div>` });
  $('#sf', m).onchange = e => { f[e.target.name] = e.target.value; if (e.target.name === 'ph') f.d = ''; if (e.target.name === 'g') f.pid = ''; f.show = false; viewStages(true); };
  $('#go', m).onclick = () => { if (!f.ph) return toast('اختر المرحلة الرئيسية أولًا', true); f.show = true; viewStages(true); };
  if ($('#pr', m)) $('#pr', m).onclick = () => print();
}

// ---------- التقارير: يومي / أسبوعي / شهري (بأعمدة ملف الإكسل نفسها) ----------
const RT = { daily: 'التقرير اليومي', weekly: 'التقرير الأسبوعي', monthly: 'التقرير الشهري' };
async function viewReports(type = 'daily', date, pid = '') {
  if (!can('reports.view')) return denied();
  if (!RT[type]) type = 'daily'; date = /^\d{4}-\d\d-\d\d$/.test(date || '') ? date : today();
  const [from, to] = type === 'daily' ? [date, date] : type === 'weekly' ? weekOf(date) : monthOf(date);
  // الفلتر: مشروع (مجموعة عمائر) بصيغة g:الاسم، أو عمارة واحدة بمعرّفها
  const ps = await projects(), fg = pid.startsWith('g:') && ps.some(p => p.g === pid.slice(2)) ? pid.slice(2) : '', one = fg ? null : ps.find(p => p.id === pid); if (!fg && !one) pid = '';
  const inF = id => fg ? ps.some(p => p.id === id && p.g === fg) : !one || id === one.id, raw = (await store.updates({ from, to, pid: one ? one.id : undefined })).filter(u => inF(u.pid));
  // آخر تحديث لكل مهمة داخل الفترة، والمهام «قيد العمل» و«منتهي» فقط كما في الإكسل
  const seen = new Set(), rows = raw.filter(u => !seen.has(u.tid) && seen.add(u.tid)).filter(u => u.st !== 'todo').sort((a, b) => (a.project.b - b.project.b) || (a.task.seq - b.task.seq));
  const groups = [...new Set(rows.map(r => r.pid))].map(id => rows.filter(r => r.pid === id));
  const W = type !== 'daily', M = type === 'monthly';
  const period = type === 'daily' ? dfmt(from, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : type === 'weekly' ? `من ${dfmt(from)} إلى ${dfmt(to)}` : `شهر ${dfmt(from, { month: 'long', year: 'numeric' })}`;
  const title = `${RT[type]} لتطورات العمل في المشاريع`, step = type === 'daily' ? 1 : type === 'weekly' ? 7 : 0;
  const shift = n => step ? addDays(date, n * step) : (() => { const [y, mo] = date.split('-').map(Number), d = new Date(y, mo - 1 + n, 1, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; })();
  const link = (t, d, p = pid) => `#/reports/${t}/${d}${p ? '/' + encodeURIComponent(p) : ''}`;
  const cols = ['م', 'اسم المشروع', 'رقم المبنى', ...(M ? ['تاريخ التقرير'] : []), 'بند الأعمال', 'وصف المهمة / الإجراءات', ...(W ? ['نسبة الإنجاز'] : []), 'الجهة المسئولة', 'الحالة', 'ملاحظات'];
  let i = 0; const cells = u => [++i, u.project.n, u.project.b, ...(M ? [u.date] : []), u.task.ph, u.task.d, ...(W ? [u.pr + '%'] : []), u.task.resp, STATUS[u.st], u.note || ''];
  const data = groups.map(g => g.map(cells));
  // التقارير الثلاثة جدول واحد: كل المشاريع بآخر مرحلة ونسبة الإنجاز (والتكلفة والمتبقي لمن يملك صلاحية التكاليف)،
  // وتحت كل مشروع تحديثات مهامه خلال الفترة. الطباعة والتصدير يعملان على هذا الجدول
  const W2 = true, UL = type === 'daily' ? 'تحديثات اليوم' : type === 'weekly' ? 'تحديثات الأسبوع' : 'تحديثات الشهر', C = can('costs.view'), fp = ps.filter(p => inF(p.id)), all = id => rows.filter(r => r.pid === id), ups = id => M ? all(id).slice(-1) : all(id);
  const ucols = ['م', 'بند الأعمال', 'وصف المهمة / الإجراءات', ...(type === 'daily' ? [] : ['التاريخ', 'نسبة الإنجاز']), 'الجهة المسئولة', 'الحالة', 'ملاحظات'];
  const NT = !M, notes = id => [...new Set(all(id).map(x => (x.note || '').trim()).filter(Boolean))];
  const fcols = ['المشروع', 'آخر التطورات في المشروع', ...(NT ? ['الملاحظات'] : ['الإنجاز', ...(C ? ['التكلفة', 'المتبقي'] : []), UL])];
  // شكل واحد للتقارير الثلاثة: اسم العمارة ثم جدولها. اليومي يعرض تحديثات اليوم، والأسبوعي والشهري يعرضان آخر حالة لكل مهمة تحرّكت خلال الفترة مع تكلفة العمارة والمتبقي
  const D = type === 'daily', last = id => { const mp = new Map(); for (const x of all(id)) mp.set(x.tid, x); return [...mp.values()].sort((a, b) => (a.task.seq || 0) - (b.task.seq || 0)); };
  const items = id => D ? all(id) : last(id), none = D ? 'لا توجد تحديثات اليوم' : type === 'weekly' ? 'لا توجد تحديثات خلال الأسبوع' : 'لا توجد تحديثات خلال الشهر';
  const hasU = p => items(p.id).length ? 0 : 1, gU = g => fp.some(p => p.g === g && !hasU(p)) ? 0 : 1, dfp = [...fp].sort((a, b) => gU(a.g) - gU(b.g) || (a.g === b.g ? hasU(a) - hasU(b) : 0));
  const dcols = D ? ['م', 'بند الأعمال', 'وصف المهمة / الإجراءات', 'الجهة المسئولة', 'الحالة', 'ملاحظات'] : ['م', 'بند الأعمال', 'وصف المهمة / الإجراءات', 'نسبة الإنجاز', 'الجهة المسئولة', ...(C ? ['التكلفة', 'المتبقي'] : []), 'الحالة', 'ملاحظات'], dn = dcols.length;
  const drow = (x, k, n, p) => `<tr><td data-l="م" class="n">${k + 1}</td><td data-l="بند الأعمال">${esc(x.task.ph)}</td><td data-l="وصف المهمة / الإجراءات">${esc(x.task.d)}</td>${D ? '' : `<td data-l="نسبة الإنجاز" class="n"><bdi>${x.pr}%</bdi></td>`}<td data-l="الجهة المسئولة">${esc(x.task.resp)}</td>${!D && C && !k ? `<td data-l="التكلفة" class="n" rowspan="${n}">${p.c != null ? nf(p.c) : ''}</td><td data-l="المتبقي" class="n" rowspan="${n}">${p.c != null ? nf(p.c * (1 - p.p)) : ''}</td>` : ''}<td data-l="الحالة">${stPill(x.st)}</td><td data-l="ملاحظات">${esc(x.note || '')}</td></tr>`;
  // العمائر التي لا تطورات فيها خلال الفترة تُجمع لكل مشروع في إطار واحد مغلق يُفتح بالضغط على عنوانه
  const idle = g => { const q = dfp.filter(p => p.g === g && hasU(p)); if (!q.length) return ''; const nm = (/^مشروع/.test(g) ? '' : 'مشروع ') + g;
    return `<tr class="gr nou"><td colspan="${dn}"><details class="idle" open><summary><span><b>${esc(g)}</b><i>${gU(g) ? 'عمائر ليس بها تحديث' : 'باقي العمائر ليس بها تحديث'}</i></span><small>${q.length} ${q.length > 10 ? 'عمارة' : q.length > 2 ? 'عمائر' : q.length === 2 ? 'عمارتان' : 'عمارة'}</small></summary><div class="chips">${q.map(p => `<a class="chip" href="#/project/${esc(p.id)}">${esc(p.n)}</a>`).join('')}</div></details></td></tr>`; };
  const dfull = `<div class="tw ft"><table class="stack"><thead class="psp"><tr><td colspan="${dn}"></td></tr></thead><tfoot class="psp"><tr><td colspan="${dn}"></td></tr></tfoot><tbody>${[...new Set(dfp.map(p => p.g))].map(g => (gU(g) ? '' : `<tr class="gr"><td colspan="${dn}">${esc(g)}</td></tr>`) + dfp.filter(p => p.g === g && !hasU(p)).map(p => { const u = items(p.id); return `<tr class="gr pn"><td colspan="${dn}"><a href="#/project/${esc(p.id)}">${esc(p.n)}</a></td></tr><tr class="hd">${dcols.map(c => `<th>${c}</th>`).join('')}</tr>` + u.map((x, k) => drow(x, k, u.length, p)).join(''); }).join('') + idle(g)).join('')}</tbody></table></div>`;
  const full = !W2 || !fp.length ? '' : dfull;
  // ملف Excel: صف لكل مشروع، وتحديثات الأسبوع مجمّعة في عمود
  const xcols = ['المجموعة', 'المشروع', 'آخر التطورات في المشروع', ...(NT ? ['الملاحظات'] : ['الإنجاز', ...(C ? ['التكلفة', 'المتبقي'] : []), 'عدد ' + UL]), M ? 'آخر مرحلة خلال الشهر' : 'تفاصيل التحديثات'];
  const xrows = fp.map(p => { const u = ups(p.id); return [p.g, p.n, p.t || '', ...(NT ? [notes(p.id).join(' | ')] : [Math.round(p.p * 1000) / 10 + '%', ...(C ? [p.c != null ? Math.round(p.c) : '', p.c != null ? Math.round(p.c * (1 - p.p)) : ''] : []), all(p.id).length]), u.map(x => `${x.task.ph}: ${x.task.d} (${STATUS[x.st]}${type === 'daily' ? '' : ' ' + x.pr + '%'})${x.note ? ' - ' + x.note : ''}`).join(' | ')]; });
  const has = W2 ? fp.length : rows.length;
  const m = shell({ title: RT[type], tab: 'rep-' + type, bare: true, body: `
  <div class="rhead"><div><h1>${title}</h1><p>${period} · عدد السجلات: ${rows.length} · تاريخ الطباعة: ${dfmt(today())}</p></div><img src="img/logo.png" alt="مساب"></div>
  <div class="chips noprint mob">${Object.entries(RT).map(([k, v]) => `<a class="chip" href="${link(k, date)}" ${k === type ? 'aria-current="page"' : ''}>${v.replace('التقرير ', '')}</a>`).join('')}</div>
  <div class="card form rep"><div class="rfix"><div class="ptitle noprint"><h1>${RT[type]}</h1>${can('reports.export') ? `<button class="btn pri sm" id="pr" ${has ? '' : 'disabled'}>${ic('print')}طباعة / حفظ PDF</button><button class="btn sm" id="csv" ${has ? '' : 'disabled'}>${ic('down')}تصدير إلى Excel</button>` : ''}</div><div class="row noprint"><a class="btn sm" href="${link(type, shift(-1))}">السابق</a><strong class="grow" style="text-align:center">${period}</strong><a class="btn sm" href="${link(type, shift(1))}">التالي</a></div>
  <div class="form cols noprint" id="rf"><label class="f">${type === 'monthly' ? 'الشهر' : type === 'weekly' ? 'أي يوم من الأسبوع' : 'التاريخ'}<input type="${type === 'monthly' ? 'month' : 'date'}" id="d" value="${type === 'monthly' ? date.slice(0, 7) : date}"></label>
  <label class="f">المشروع<select id="g"><option value="">كل المشاريع</option>${[...new Set(ps.map(p => p.g))].map(g => `<option ${g === (fg || one?.g) ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
  <label class="f">العمارة<select id="b"></select></label><button type="button" class="btn pri" id="go">عرض</button></div>
  <div class="kpis k5"><div class="kpi"><b>${rows.length}</b><span>عدد السجلات</span></div><div class="kpi"><b>${new Set(groups.map(g => ps.find(p => p.id === g[0].pid)?.g).filter(Boolean)).size}</b><span>مشروعًا به تطورات</span></div><div class="kpi"><b>${groups.length}</b><span>عمائر بها تطورات</span></div><div class="kpi alt"><b>${rows.filter(r => r.st === 'done').length}</b><span>مهمة منتهية</span></div><div class="kpi alt"><b>${rows.filter(r => r.st === 'doing').length}</b><span>مهمة قيد العمل</span></div></div></div>
  ${full}</div>
  ${W2 ? '' : rows.length ? `<div class="tw"><table class="stack"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${groups.map((g, gi) => `<tr class="gr"><td colspan="${cols.length}">${esc(g[0].project.n)} · ${g.length} ${g.length > 10 ? 'سجلًا' : 'سجلات'}</td></tr>` + data[gi].map(r => `<tr>${r.map((c, ci) => `<td data-l="${cols[ci]}">${cols[ci] === 'تاريخ التقرير' ? dfmt(c, { day: 'numeric', month: 'short' }) : cols[ci] === 'الحالة' ? stPill(g[data[gi].indexOf(r)].st) : esc(c)}</td>`).join('')}</tr>`).join('')).join('')}</tbody></table></div>` : `<p class="empty card">لا توجد تحديثات مسجلة في هذه الفترة. يظهر هنا تلقائيًا كل ما يُدخل من «إدخال تحديث يومي».</p>`}` });
  $('#d', m).onchange = e => { if (e.target.value) location.hash = link(type, type === 'monthly' ? e.target.value + '-01' : e.target.value); };
  const gS = $('#g', m), bS = $('#b', m), fillB = cur => { bS.innerHTML = '<option value="">كل العمائر</option>' + ps.filter(p => !gS.value || p.g === gS.value).map(p => `<option value="${esc(p.id)}" ${p.id === cur ? 'selected' : ''}>${esc(p.n)}</option>`).join(''); };
  fillB(one?.id); gS.onchange = () => fillB('');
  $('#go', m).onclick = () => { const h = link(type, date, bS.value || (gS.value ? 'g:' + gS.value : '')); if (location.hash === h) route(); else location.hash = h; };
  if ($('#pr', m)) { $('#pr', m).onclick = () => print();
    $('#csv', m).onclick = () => { const q = v => `"${String(v).replace(/"/g, '""')}"`, csv = '\ufeff' + [[title], [period], ...(W2 ? [xcols, ...xrows] : [cols, ...data.flat()])].map(r => r.map(q).join(',')).join('\r\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `masab-${type}-report-${from}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }; }
}

// ---------- الخريطة المجسّمة: ملف العرض نفسه، يتغذّى تلقائيًا من البيانات الحية ----------
// صفحات العرض: كلها أقسام من map.html تُفتح واحدة واحدة داخل إطار، وكل قسم له صلاحيته ورابطه في القائمة
const viewTab = id => id === 'map' ? 'map' : 'view-' + id;
function viewChrome(id) {
  const v = VIEWS.find(x => x[0] === id), tab = viewTab(id);
  $('#pt').textContent = v[1]; document.title = v[1] + ' | ' + CONFIG.APP_NAME;
  document.querySelectorAll('.tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
async function viewPage(id = 'overview', b) {
  const v = VIEWS.find(x => x[0] === id);
  if (!v || !canView(id)) return denied();
  const hash = id === 'map' && b ? 'map/' + encodeURIComponent(b) : id, old = $('.mapwrap iframe');
  // الانتقال بين صفحات العرض لا يعيد تحميل المشهد المجسّم: يكفي تغيير القسم داخل الإطار نفسه
  if (old) { try { old.contentWindow.location.hash = hash; viewChrome(id); return; } catch { } }
  const rows = (await projects(true)).filter(p => p.poly && p.c > 0).map(p => ({ id: p.code, b: p.b, n: p.n, g: p.g, m: p.m, c: p.c, p: p.p, t: p.t || '', f: p.f, s: STAGE_TO_MAP[p.f], r: p.r || '', poly: p.poly }));
  localStorage.setItem('masab-map-data', JSON.stringify({ at: new Date().toISOString(), rows }));
  const allow = VIEWS.filter(x => canView(x[0])).map(x => x[0]).join(',');
  shell({ title: v[1], tab: viewTab(id), cls: 'map', body: `<div class="mapwrap"><iframe src="map.html?t=${Date.now()}&allow=${allow}#${hash}" title="لوحات العرض" allow="fullscreen"></iframe></div>` });
}
const viewMap = b => viewPage('map', b);
// الإطار يبلّغ حين ينتقل داخليًا إلى قسم آخر (مثل «على الخريطة» من لوحة المشاريع)، فيتبعه العنوان والقائمة
addEventListener('message', e => {
  if (e.origin !== location.origin || e.data?.masab !== 'page' || e.source !== $('.mapwrap iframe')?.contentWindow) return;
  const id = e.data.id; if (!canView(id)) return;
  const h = viewHref(id); if (!location.hash.startsWith(h)) history.replaceState(null, '', h);
  viewChrome(id);
});

// ---------- المستخدمون والصلاحيات ----------
async function viewUsers() {
  if (!can('users.manage')) return denied();
  const us = await store.users();
  const m = shell({ title: 'المستخدمون', back: '#/more', tab: 'more', body: `<p class="note">ينشئ كل مستخدم حسابه من صفحة الدخول، ثم تفعّله هنا وتحدد دوره والمشاريع المسندة إليه.</p>
  <input type="search" id="q" placeholder="ابحث بالاسم أو البريد أو الجهة" value="${esc(S.uflt.q)}" aria-label="بحث"><div class="chips" id="ks"></div><div class="card" id="ul" style="padding-block:4px"></div>` });
  const draw = () => {
    const q = S.uflt.q.trim().toLowerCase(), k = S.uflt.k, f = us.filter(u => (k === 'all' || (k === 'pending' ? !u.active : u.role === k)) && (!q || `${u.name} ${u.email} ${u.company}`.toLowerCase().includes(q)));
    $('#ks').innerHTML = [['all', 'الكل', us.length], ['pending', 'بانتظار التفعيل', us.filter(u => !u.active).length], ...Object.entries(ROLES).map(([r, l]) => [r, l, us.filter(u => u.role === r).length])].map(([key, l, n]) => `<button class="chip" data-k="${key}" aria-pressed="${k === key}">${l} <b>${n}</b></button>`).join('');
    $('#ul').innerHTML = (f.slice(0, S.uflt.n).map(u => `<a class="frow" href="#/user/${esc(u.id)}" style="text-decoration:none;color:inherit"><strong>${esc(u.name || u.email)}</strong><span class="acts"><span class="pill ${u.active ? 'done' : 'off'}">${u.active ? ROLES[u.role] : 'غير مفعّل'}</span></span><small><bdi>${esc(u.email)}</bdi>${u.company ? ' · ' + esc(u.company) : ''}</small></a>`).join('') || '<p class="empty">لا يوجد مستخدم مطابق.</p>') + (f.length > S.uflt.n ? `<button class="btn wide" id="mo" style="margin:10px 0">عرض المزيد (${f.length - S.uflt.n})</button>` : '');
  };
  draw(); $('#q').oninput = e => { S.uflt.q = e.target.value; S.uflt.n = 100; draw(); };
  m.onclick = e => { const c = e.target.closest('[data-k]'); if (c) { S.uflt.k = c.dataset.k; S.uflt.n = 100; draw(); } if (e.target.id === 'mo') { S.uflt.n += 100; draw(); } };
}
async function viewUser(id) {
  if (!can('users.manage')) return denied();
  const u = (await store.users()).find(x => x.id === id); if (!u) return denied();
  const ps = await projects(), mem = new Set(await store.members(id)), upd = new Set(await store.updaters(id)), perms = await store.perms(), self = id === S.user.id;
  const m = shell({ title: u.name || u.email, back: '#/users', tab: 'more', body: `<form class="form" novalidate><section class="card form cols">
  <label class="f full">الاسم الكامل<input type="text" name="name" value="${esc(u.name)}" required></label>
  <label class="f">البريد الإلكتروني<input type="email" value="${esc(u.email)}" dir="ltr" disabled></label><label class="f">الجوال<input type="tel" name="phone" value="${esc(u.phone)}" dir="ltr"></label>
  <label class="f">الجهة / الشركة<input type="text" name="company" value="${esc(u.company)}"></label>
  <label class="f">الدور<select name="role" ${self ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${k === u.role ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <label class="sw full"><input type="checkbox" name="active" ${u.active ? 'checked' : ''} ${self ? 'disabled' : ''}><span>الحساب مفعّل<small>${self ? 'لا يمكنك تعطيل حسابك أو تغيير دورك بنفسك.' : 'المستخدم غير المفعّل لا يرى أي بيانات.'}</small></span></label></section>
  <section class="card" id="asg"><h2>المشاريع المسندة</h2><p class="note" id="allp">هذا الدور يرى كل المشاريع، فلا حاجة للإسناد.</p><div id="pg">${[...new Set(ps.map(p => p.g))].map(g => `<div class="grp"><label class="gh"><input type="checkbox" data-g="${esc(g)}">${esc(g)}</label>${ps.filter(p => p.g === g).map(p => `<label><input type="checkbox" name="pid" value="${esc(p.id)}" data-pg="${esc(g)}" ${mem.has(p.id) ? 'checked' : ''}>${esc(p.n)}</label>`).join('')}</div>`).join('')}</div></section>
  <section class="card" id="updc"><h2>مشاريع التحديث اليومي</h2><p class="note">المستخدم يرى المشاريع المحددة هنا ويُدخل لها التحديث اليومي، حتى لو لم يكن لدوره صلاحية تحديث المهام.</p><div>${[...new Set(ps.map(p => p.g))].map(g => `<div class="grp"><label class="gh"><input type="checkbox" data-g="${esc(g)}" data-k="upd">${esc(g)}</label>${ps.filter(p => p.g === g).map(p => `<label><input type="checkbox" name="upd" value="${esc(p.id)}" data-pg="${esc(g)}" ${upd.has(p.id) ? 'checked' : ''}>${esc(p.n)}</label>`).join('')}</div>`).join('')}</div></section>
  <div class="row"><button class="btn pri grow">حفظ</button><a class="btn" href="#/users">إلغاء</a></div>${store.resetLink && S.user.role === 'admin' && (self || u.role !== 'admin') ? `<button type="button" class="btn wide" id="pwu">${ic('lock')}إرسال رابط تغيير كلمة المرور</button>` : ''}${!self && u.role !== 'admin' && S.user.role === 'admin' ? `<button type="button" class="btn dang wide" id="delu">${ic('trash')}حذف المستخدم نهائيًا</button>` : ''}</form>` });
  if ($('#delu', m)) $('#delu', m).onclick = () => { const d = sheet(`<h2>حذف المستخدم؟</h2><p>سيُحذف حساب «${esc(u.name || u.email)}» نهائيًا ولن يستطيع الدخول. تحديثاته السابقة تبقى في السجل باسمه. لا يمكن التراجع.</p><div class="row"><button class="btn dang grow" id="yes">نعم، احذف</button><button class="btn grow" data-close>إلغاء</button></div>`); $('#yes', d).onclick = e => busy(e.target, async () => { await store.deleteUser(id); d.close(); toast('تم حذف المستخدم'); location.hash = '#/users'; }); };
  if ($('#pwu', m)) $('#pwu', m).onclick = () => {
    const who = esc(u.name || u.email);
    const d = sheet(`<h2>رابط تغيير كلمة المرور</h2><p class="mut sm">يُنشأ رابط آمن خاص بالمستخدم «${who}» يفتح له صفحة يختار فيها كلمة مروره بنفسه. الرابط يعمل مرة واحدة ولمدة محدودة، وكلمة المرور الحالية تبقى كما هي حتى يستخدمه.</p><button class="btn pri wide" id="ml">إرسال الرابط إلى بريده الإلكتروني</button><button class="btn wide" id="mk">${ic('lock')}إنشاء رابط لإرساله عبر واتساب</button>`);
    $('#ml', d).onclick = e => busy(e.target, async () => { await store.resetLink(id, true); d.close(); toast('أُرسل الرابط إلى بريد المستخدم'); });
    $('#mk', d).onclick = e => busy(e.target, async () => {
      const link = await store.resetLink(id), txt = `مرحبًا ${u.name || ''}،\nهذا رابط تعيين كلمة مرور جديدة لحسابك في «إدارة مشاريع مساب». يعمل مرة واحدة ولمدة محدودة:\n${link}`;
      let ph = (u.phone || '').replace(/\D/g, '').replace(/^00/, ''); if (/^05\d{8}$/.test(ph)) ph = '966' + ph.slice(1); if (ph.length < 11) ph = '';
      if (!$('#sheet').open) return;
      sheet(`<h2>الرابط جاهز</h2><p class="mut sm">أرسله إلى «${who}» فقط. من يملك الرابط يستطيع تعيين كلمة مرور الحساب، وإنشاء رابط جديد يُلغي هذا الرابط.</p><label class="f">الرابط<input type="text" id="lk" dir="ltr" readonly value="${esc(link)}"></label><a class="btn pri wide" target="_blank" rel="noopener" href="https://wa.me/${ph}?text=${encodeURIComponent(txt)}">إرسال عبر واتساب</a><div class="row"><button class="btn grow" id="cp">نسخ الرابط</button>${navigator.share ? '<button class="btn grow" id="shr">مشاركة</button>' : ''}</div>`);
      $('#lk', d).onfocus = e => e.target.select();
      $('#cp', d).onclick = async () => { try { await navigator.clipboard.writeText(link); } catch { $('#lk', d).select(); document.execCommand('copy'); } toast('تم نسخ الرابط'); };
      if ($('#shr', d)) $('#shr', d).onclick = () => navigator.share({ text: txt }).catch(() => { });
    });
  };
  const f = $('form', m), sync = () => { const all = f.role.value === 'admin' || !!perms[f.role.value]?.['projects.view_all']; $('#allp').classList.toggle('hide', !all); $('#pg').classList.toggle('hide', all); $$('[data-g]', f).forEach(g => { const a = $$(`[name=${g.dataset.k || 'pid'}]`, f).filter(x => x.dataset.pg === g.dataset.g); g.checked = a.every(x => x.checked); g.indeterminate = !g.checked && a.some(x => x.checked); }); };
  sync(); f.onchange = e => { if (e.target.dataset.g) $$(`[name=${e.target.dataset.k || 'pid'}]`, f).filter(x => x.dataset.pg === e.target.dataset.g).forEach(x => x.checked = e.target.checked); sync(); };
  f.onsubmit = e => { e.preventDefault(); if (!f.name.value.trim()) return toast('اكتب الاسم', true); busy($('button.pri', f), async () => { await store.saveUser({ id, name: f.name.value.trim(), phone: f.phone.value.trim(), company: f.company.value.trim(), role: self ? u.role : f.role.value, active: self ? u.active : f.active.checked }); await store.setMembers(id, $$('[name=pid]:checked', f).map(x => x.value), $$('[name=upd]:checked', f).map(x => x.value)); if (!self && !u.active && f.active.checked) store.mail?.('activated', id); if (self) await session(); toast('تم حفظ بيانات المستخدم'); location.hash = '#/users'; }); };
}
async function viewPerms() {
  if (!can('users.manage')) return denied();
  const perms = await store.perms(), roles = Object.keys(ROLES).filter(r => r !== 'admin');
  const m = shell({ title: 'صلاحيات الأدوار', back: '#/more', tab: 'more', body: `<p class="note">حدّد ما يستطيعه كل دور. مدير النظام يملك كل الصلاحيات دائمًا. التغيير يُحفظ فورًا ويُطبَّق على كل مستخدمي الدور.</p>
  <div class="tw"><table class="matrix"><thead><tr><th>الصلاحية</th>${roles.map(r => `<th>${ROLES[r]}</th>`).join('')}</tr></thead><tbody>${PERMS.filter(p => p[0] !== 'users.manage').map(([k, l, h]) => `<tr><td>${l}${h ? `<small>${h}</small>` : ''}</td>${roles.map(r => `<td><input type="checkbox" data-r="${r}" data-p="${k}" ${perms[r]?.[k] ? 'checked' : ''} aria-label="${l}: ${ROLES[r]}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>` });
  m.onchange = e => { const { r, p } = e.target.dataset; if (r) store.setPerm(r, p, e.target.checked).then(() => toast('تم حفظ الصلاحية'), x => { e.target.checked = !e.target.checked; oops(x); }); };
}

// ---------- المزيد ----------
// زر التثبيت: المتصفح يرسل هذا الحدث حين يكون التطبيق قابلًا للتثبيت (أندرويد وكروم/إيدج على الكمبيوتر)
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installEvt = null; });
async function viewMore() {
  const u = S.user;
  const m = shell({ title: 'الإعدادات', tab: 'more', body: `<section class="card"><div class="row"><div class="grow"><h2>${esc(u.name || u.email)}</h2><p class="mut sm"><bdi>${esc(u.email)}</bdi>${u.company ? ' · ' + esc(u.company) : ''}</p></div><span class="pill plain">${ROLES[u.role]}</span></div></section>
  ${VIEWS.some(v => canView(v[0])) ? `<section class="card menu"><h2>لوحات العرض</h2>${VIEWS.filter(v => canView(v[0])).map(v => `<a href="${viewHref(v[0])}">${ic(v[3])}${v[1]}</a>`).join('')}</section>` : ''}
  <section class="card menu">${anyUpd() ? `<a href="#/update">${ic('edit')}إدخال تحديث يومي</a>` : ''}${can('projects.edit') ? `<a href="#/project-edit/new">${ic('plus')}إضافة مشروع جديد</a>` : ''}${can('users.manage') ? `<a href="#/users">${ic('users')}المستخدمون</a><a href="#/perms">${ic('lock')}صلاحيات الأدوار</a>` : ''}${CONFIG.DRIVE_UPLOAD && store.driveSeed && S.user.role === 'admin' ? `<button id="dsd">${ic('plus')}تجهيز مجلدات المشاريع على Google Drive</button>` : ''}
  ${installEvt ? `<button id="ins">${ic('plus')}تثبيت التطبيق على هذا الجهاز</button>` : ''}<button id="me">${ic('user')}تعديل بياناتي</button>${LIVE ? '' : `<button id="rs">${ic('reset')}إعادة ضبط البيانات التجريبية</button>`}<button id="so" class="dang">${ic('out')}تسجيل الخروج</button></section>` });
  $('#so', m).onclick = signOut;
  if ($('#dsd', m)) $('#dsd', m).onclick = e => busy(e.currentTarget, async () => { toast('جارٍ تجهيز المجلدات…'); const n = await store.driveSeed(k => toast(`جارٍ تجهيز المجلدات… ${k}`)); toast(`تم تجهيز مجلدات ${n} عمارة على Google Drive`); });
  if ($('#ins', m)) $('#ins', m).onclick = async () => { const e = installEvt; if (!e) return; e.prompt(); await e.userChoice.catch(() => { }); installEvt = null; viewMore(); };
  if ($('#rs', m)) $('#rs', m).onclick = () => { const d = sheet('<h2>إعادة ضبط البيانات التجريبية؟</h2><p>ستُحذف كل التحديثات والملفات والمستخدمين المضافين على هذا الجهاز وتعود بيانات البداية.</p><div class="row"><button class="btn dang grow" id="yes">نعم، أعد الضبط</button><button class="btn grow" data-close>إلغاء</button></div>'); $('#yes', d).onclick = async () => { await store.resetDemo(); location.hash = ''; location.reload(); }; };
  $('#me', m).onclick = () => { const d = sheet(`<h2>تعديل بياناتي</h2><label class="f">الاسم الكامل<input type="text" id="n" value="${esc(u.name)}"></label><label class="f">الجوال<input type="tel" id="ph" value="${esc(u.phone)}" dir="ltr"></label><label class="f">الجهة / الشركة<input type="text" id="co" value="${esc(u.company)}"></label><button class="btn pri wide" id="sv">حفظ</button>`); $('#sv', d).onclick = e => busy(e.target, async () => { if (!$('#n', d).value.trim()) throw new AppError('اكتب الاسم'); await store.saveUser({ ...u, name: $('#n', d).value.trim(), phone: $('#ph', d).value.trim(), company: $('#co', d).value.trim() }); await session(); d.close(); toast('تم الحفظ'); viewMore(); }); };
}
const denied = () => shell({ title: 'غير متاح', back: '#/home', tab: '', body: '<p class="empty card">لا تملك صلاحية فتح هذه الصفحة.</p>' });

// ---------- التوجيه ----------
const R = { home: viewHome, projects: viewProjects, project: viewProject, 'project-edit': viewProjectEdit, update: viewUpdate, reports: viewReports, stages: viewStages, map: viewMap, view: id => viewPage(id), users: viewUsers, user: viewUser, perms: viewPerms, more: viewMore };
let seq = 0;
async function route() {
  if (!S.user) return viewLogin(); if (!S.user.active) return viewPending();
  const [name, ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent), my = ++seq;
  if ($('#sheet').open) $('#sheet').close();
  try { await (R[name] || viewHome)(...args); }
  catch (e) { if (my !== seq) return; oops(e); if (!$('.shell')) shell({ title: 'خطأ', tab: '', body: '<p class="empty card">تعذّر تحميل الصفحة. تحقق من الاتصال ثم أعد المحاولة.</p>' }); }
}
addEventListener('hashchange', () => /^#rt=/.test(location.hash) ? location.reload() : route());
function newPass() { const d = sheet('<h2>كلمة مرور جديدة</h2><p class="mut sm">اختر كلمة مرور لحسابك، 8 أحرف على الأقل.</p><label class="f">كلمة المرور الجديدة<input type="password" id="np" dir="ltr" minlength="8" maxlength="72" autocomplete="new-password"></label><label class="f">تأكيد كلمة المرور<input type="password" id="np2" dir="ltr" autocomplete="new-password"></label><button class="btn pri wide" id="sv">حفظ</button>'); $('#sv', d).onclick = e => busy(e.target, async () => { const a = $('#np', d).value; if (a.length < 8) throw new AppError('كلمة المرور 8 أحرف على الأقل'); if (a !== $('#np2', d).value) throw new AppError('الكلمتان غير متطابقتين'); await store.setPassword(a); store.mail?.('password'); d.close(); toast('تم تغيير كلمة المرور'); }); }
store.onRecovery?.(newPass);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // حين تصل نسخة جديدة من التطبيق تُحمَّل الصفحة مرة واحدة تلقائيًا، ويُفحص التحديث عند كل عودة إلى التطبيق
  const had = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded && !$('#sheet').open) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(r => addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => { }); })).catch(() => { });
}
// رابط تغيير كلمة المرور الذي يرسله مدير النظام: ‎#rt=الرمز‎ — يُزال من العنوان فورًا ثم يُطلب من صاحبه كلمة مرور جديدة
const rt = location.hash.match(/^#rt=([\w-]{20,200})$/); if (rt) history.replaceState(null, '', location.pathname + location.search);
try { await store.init(); let rec = 0; if (rt && store.recover) try { await store.recover(rt[1]); rec = 1; } catch (e) { console.error(e); rec = -1; } await enter(); if (rec > 0) newPass(); else if (rec < 0) toast('رابط تغيير كلمة المرور منتهٍ أو استُخدم من قبل. اطلب رابطًا جديدًا من مدير النظام', true); } catch (e) { console.error(e); $('#app').innerHTML = `<p class="boot">تعذّر تشغيل التطبيق: ${esc(e.message || e)}</p>`; }

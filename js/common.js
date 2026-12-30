// ثوابت ودوال مشتركة بين الواجهة وطبقتي البيانات
export const ROLES = {
  admin: 'مدير النظام', exec: 'الإدارة العليا', pm: 'مدير مشروع',
  engineer: 'مهندس موقع', contractor: 'مقاول / استشاري', viewer: 'مشاهد',
};
export const PERMS = [
  ['projects.view_all', 'رؤية كل المشاريع', 'بدونها يرى المستخدم المشاريع المسندة إليه فقط'],
  ['projects.edit', 'إدخال وتعديل بيانات المشاريع', 'إضافة مشروع، وتعديل المرحلة ونسبة الإنجاز والبيانات'],
  ['projects.delete', 'حذف المشاريع', ''],
  ['tasks.update', 'تحديث المهام اليومية', 'تغيير حالة المهمة ونسبتها وملاحظات الموقع'],
  ['costs.view', 'رؤية التكاليف', 'تكلفة البناء والمتبقي'],
  ['reports.view', 'عرض التقارير', 'اليومي والأسبوعي والشهري'],
  ['reports.export', 'طباعة وتصدير التقارير', ''],
  ['files.view', 'عرض ملفات المشاريع', ''],
  ['files.upload', 'رفع الملفات', ''],
  ['files.delete', 'حذف الملفات', ''],
  ['view.overview', 'صفحة الصورة العامة', 'صفحات العرض كلها تحتاج أيضًا صلاحية رؤية التكاليف'],
  ['map.view', 'صفحة الخريطة المجسّمة', ''],
  ['view.board', 'صفحة لوحة المشاريع', ''],
  ['view.groups', 'صفحة مقارنة المجموعات', ''],
  ['view.ranking', 'صفحة ترتيب المشاريع', ''],
  ['view.stages', 'صفحة المراحل', ''],
  ['view.table', 'صفحة الجدول الكامل', ''],
  ['view.print', 'صفحة طباعة A3', ''],
  ['users.manage', 'إدارة المستخدمين والصلاحيات', ''],
];
// صفحات العرض (أقسام ملف الخريطة): المعرّف داخل map.html، العنوان، الصلاحية، الأيقونة
export const VIEWS = [
  ['overview', 'الصورة العامة', 'view.overview', 'grid'],
  ['map', 'الخريطة', 'map.view', 'map'],
  ['board-view', 'لوحة المشاريع', 'view.board', 'board'],
  ['groups', 'مقارنة المجموعات', 'view.groups', 'bars'],
  ['ranking', 'ترتيب المشاريع', 'view.ranking', 'rank'],
  ['stages', 'المراحل', 'view.stages', 'layers'],
  ['table', 'الجدول الكامل', 'view.table', 'table'],
  ['print', 'طباعة A3', 'view.print', 'print'],
];
const VIEW_PERMS = VIEWS.map(v => v[2]).filter(p => p !== 'map.view');
export const DEFAULT_PERMS = {
  exec: ['projects.view_all', 'costs.view', 'reports.view', 'reports.export', 'files.view', 'map.view', ...VIEW_PERMS],
  pm: ['projects.edit', 'tasks.update', 'costs.view', 'reports.view', 'reports.export', 'files.view', 'files.upload', 'files.delete', 'map.view', ...VIEW_PERMS],
  engineer: ['tasks.update', 'reports.view', 'files.view', 'files.upload'],
  contractor: ['tasks.update', 'files.view', 'files.upload'],
  viewer: ['reports.view', 'files.view'],
};
// مراحل شاشة المراحل في ملف الخريطة (f)، ومقابلها في ألوان الخريطة (s)
export const STAGES = ['لم تُسجَّل مرحلة', 'الحفر', 'الخزانات', 'اللبشة', 'الأسقف والأعمدة', 'اللياسة والجبس', 'العزل والدهانات', 'التشطيبات النهائية'];
export const STAGE_TO_MAP = [0, 1, 1, 2, 3, 4, 4, 5];
export const STATUS = { todo: 'لم يبدأ', doing: 'قيد العمل', done: 'منتهي' };
export const FILE_CATS = ['مخططات', 'تراخيص وصكوك', 'عقود', 'صور الموقع', 'تقارير', 'أخرى'];
export const GROUPS = { 'مساب بلوك 6': 6, 'مساب أفينو': 5, 'مساب بريميوم': 37, 'مساب بلاتينيوم': 37, 'الخير': 35, 'مساب جاردن': 25, 'ربوة ريزيدينس': 22, 'ربوة الشرق': 22, 'مساب أبحر': 32 };

export const iso = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
// الأسبوع من السبت إلى الجمعة كما في ملف الإكسل
export const weekOf = s => { const d = new Date(s + 'T12:00:00'); const from = addDays(s, -((d.getDay() + 1) % 7)); return [from, addDays(from, 6)]; };
export const monthOf = s => { const [y, m] = s.split('-').map(Number); return [`${s.slice(0, 7)}-01`, iso(new Date(y, m, 0, 12))]; };
export const autoProgress = tasks => { const w = tasks.reduce((s, t) => s + t.dur, 0); return w ? Math.round(tasks.reduce((s, t) => s + t.dur * t.pr, 0) / w / 100 * 1e4) / 1e4 : 0; };
export const normPr = (st, pr) => st === 'done' ? 100 : st === 'todo' ? 0 : Math.max(0, Math.min(99, Math.round(+pr || 0)));
export class AppError extends Error {}

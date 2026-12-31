// دالة الخادم لتوثيق المراحل على Google Drive.
// هي الوحيدة التي تملك مفاتيح حساب Google. تنشئ المجلدات وتفتح جلسات الرفع فقط، ولا تحذف ولا تعدّل أي ملف.
//
// الأسرار المطلوبة (Edge Functions > Secrets):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, DRIVE_ROOT_ID
//
// الشجرة: المجلد الرئيسي / المشروع / العمارة / المرحلة الرئيسية / المهمة / الملفات
import { createClient } from "jsr:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

const FOLDER = "application/vnd.google-apps.folder";
const MAX_FILES = 20, MAX_IMAGE = 30 * 1024 * 1024, MAX_VIDEO = 200 * 1024 * 1024;

// خطأ يُعرض نصه للمستخدم كما هو
class Msg extends Error {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clean = (s: unknown) => String(s ?? "").replace(/[\\/\u0000-\u001f]/g, "-").replace(/\s+/g, " ").trim().slice(0, 150) || "بدون اسم";

// ---------- Google ----------
let tok = { v: "", exp: 0 };
async function token(): Promise<string> {
  if (tok.v && Date.now() < tok.exp) return tok.v;
  if (!env("GOOGLE_CLIENT_ID") || !env("GOOGLE_CLIENT_SECRET") || !env("GOOGLE_REFRESH_TOKEN") || !env("DRIVE_ROOT_ID")) throw new Msg("رفع الصور غير مفعّل بعد: إعدادات Google Drive ناقصة على الخادم");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), refresh_token: env("GOOGLE_REFRESH_TOKEN"), grant_type: "refresh_token" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { console.error("google token", r.status, j); throw new Msg(j.error === "invalid_grant" ? "انتهى ربط حساب Google Drive أو أُلغي. يحتاج إلى تجديد من مدير النظام" : "تعذّر الاتصال بحساب Google Drive مؤقتًا. أعد المحاولة بعد قليل"); }
  tok = { v: j.access_token, exp: Date.now() + (Math.max(300, +j.expires_in || 3600) - 120) * 1000 };
  return tok.v;
}
async function gd(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch("https://www.googleapis.com/drive/v3/" + path, { ...init, headers: { Authorization: "Bearer " + await token(), "Content-Type": "application/json; charset=UTF-8", ...(init.headers || {}) } });
}
async function gdJson(path: string, init: RequestInit = {}) {
  const r = await gd(path, init);
  if (!r.ok) { console.error("drive", path, r.status, await r.text().catch(() => "")); throw new Msg("تعذّر تنفيذ العملية على Google Drive. أعد المحاولة"); }
  return r.json();
}
// المجلد موجود وليس في سلة المحذوفات (ولا داخل مجلد محذوف)
async function alive(id: string): Promise<boolean> {
  const r = await gd(`files/${encodeURIComponent(id)}?fields=id,trashed,mimeType`);
  if (r.status === 404) return false;
  if (!r.ok) { console.error("drive get", id, r.status, await r.text().catch(() => "")); throw new Msg("تعذّر الوصول إلى Google Drive. أعد المحاولة"); }
  const j = await r.json();
  return !j.trashed && j.mimeType === FOLDER;
}
// مجلد بالاسم نفسه موجود مسبقًا تحت الأب (أُنشئ يدويًا أو في محاولة سابقة لم تكتمل): يُستخدم بدل إنشاء مكرر
async function findChild(parent: string, name: string): Promise<string | null> {
  const q = `'${parent}' in parents and name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and mimeType = '${FOLDER}' and trashed = false`;
  const j = await gdJson(`files?q=${encodeURIComponent(q)}&fields=files(id)&orderBy=createdTime&pageSize=1`);
  return j.files?.[0]?.id ?? null;
}
async function createFolder(parent: string, name: string): Promise<string> {
  return (await gdJson("files?fields=id", { method: "POST", body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }) })).id;
}

// ---------- سجل المجلدات: مجلد واحد لكل مفتاح ----------
const one = <T>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) { console.error("db", r.error.message); throw new Msg("تعذّر الوصول إلى قاعدة البيانات. أعد المحاولة"); } return r.data as T; };
type Row = { key: string; name: string; folder_id: string | null; claimed_at: string };

async function build(key: string, name: string, parent: string): Promise<string> {
  try {
    const id = (await findChild(parent, name)) ?? (await createFolder(parent, name));
    one(await db.from("drive_folders").update({ folder_id: id, name }).eq("key", key).select("key"));
    return id;
  } catch (e) {
    // فشل الإنشاء: يُرفع الحجز حتى لا تنتظر المحاولة التالية
    await db.from("drive_folders").delete().eq("key", key).is("folder_id", null);
    throw e;
  }
}
// يعيد رقم المجلد لهذا المفتاح، وينشئه مرة واحدة إن لم يوجد. عند تزامن طلبين ينشئ أحدهما وينتظر الآخر.
async function ensure(key: string, name: string, parent: string): Promise<string> {
  for (let i = 0; i < 80; i++) {
    const row = one(await db.from("drive_folders").select("*").eq("key", key).maybeSingle()) as Row | null;
    if (!row) {
      const ins = one(await db.from("drive_folders").upsert({ key, name }, { onConflict: "key", ignoreDuplicates: true }).select("key")) as unknown[];
      if (ins.length) return build(key, name, parent);
      continue;
    }
    if (row.folder_id) {
      if (await alive(row.folder_id)) {
        // تغيّر الاسم في التطبيق (مثل إعادة تسمية عمارة): يُحدَّث اسم المجلد نفسه بدل إنشاء مجلد جديد
        if (row.name !== name) { await gdJson(`files/${encodeURIComponent(row.folder_id)}?fields=id`, { method: "PATCH", body: JSON.stringify({ name }) }); one(await db.from("drive_folders").update({ name }).eq("key", key).select("key")); }
        return row.folder_id;
      }
      // المجلد حُذف يدويًا من Drive: يُحجز المفتاح من جديد ويُعاد إنشاؤه
      const rel = one(await db.from("drive_folders").update({ folder_id: null, claimed_at: new Date().toISOString() }).eq("key", key).eq("folder_id", row.folder_id).select("key")) as unknown[];
      if (rel.length) return build(key, name, parent);
      continue;
    }
    // طلب آخر ينشئ المجلد الآن: ننتظره. إن تعطّل أكثر من 30 ثانية نأخذ الحجز منه
    if (Date.now() - Date.parse(row.claimed_at) > 30000) {
      const take = one(await db.from("drive_folders").update({ claimed_at: new Date().toISOString() }).eq("key", key).is("folder_id", null).eq("claimed_at", row.claimed_at).select("key")) as unknown[];
      if (take.length) return build(key, name, parent);
      continue;
    }
    await sleep(500);
  }
  throw new Msg("تعذّر تجهيز مجلد الحفظ على Google Drive. أعد المحاولة");
}

type Task = { id: string; project_id: string; phase: string; description: string; projects: { name: string; group_name: string } | null };
// المسار الكامل لمهمة: المشروع / العمارة / المرحلة / المهمة
async function taskFolder(t: Task): Promise<string> {
  const root = env("DRIVE_ROOT_ID");
  const levels: [string, string][] = [
    ["g:" + clean(t.projects?.group_name), clean(t.projects?.group_name)],
    ["p:" + t.project_id, clean(t.projects?.name)],
    ["ph:" + t.project_id + ":" + clean(t.phase), clean(t.phase)],
    ["t:" + t.id, clean(t.description)],
  ];
  // الطريق السريع: كل المستويات مسجّلة بأسمائها الحالية والمجلد الأخير سليم (سلامته تعني سلامة ما فوقه)
  const rows = one(await db.from("drive_folders").select("*").in("key", levels.map((l) => l[0]))) as Row[];
  const by = new Map(rows.map((r) => [r.key, r]));
  const leaf = by.get(levels[3][0]);
  if (levels.every(([k, n]) => by.get(k)?.folder_id && by.get(k)!.name === n) && await alive(leaf!.folder_id!)) return leaf!.folder_id!;
  if (!await alive(root)) throw new Msg("المجلد الرئيسي على Google Drive غير موجود أو لا يمكن الوصول إليه");
  let parent = root;
  for (const [k, n] of levels) parent = await ensure(k, n, parent);
  return parent;
}

// ---------- الطلبات ----------
async function context(req: Request, taskId: unknown) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) throw new Msg("انتهت الجلسة. سجّل الدخول من جديد");
  if (typeof taskId !== "string" || !/^[0-9a-f-]{36}$/i.test(taskId)) throw new Msg("المهمة غير صحيحة");
  const t = one(await db.from("tasks").select("id,project_id,phase,description,projects(name,group_name)").eq("id", taskId).maybeSingle()) as Task | null;
  if (!t) throw new Msg("المهمة غير موجودة");
  if (!one(await db.rpc("drive_can_upload", { p_user: u.user.id, p_project: t.project_id }))) throw new Msg("لا تملك صلاحية الرفع على هذه العمارة");
  const prof = one(await db.from("profiles").select("full_name").eq("id", u.user.id).maybeSingle()) as { full_name: string } | null;
  return { uid: u.user.id, name: prof?.full_name || "", task: t };
}

type In = { name?: unknown; type?: unknown; size?: unknown };
async function start(req: Request, body: { task_id?: unknown; files?: unknown }) {
  const files = (Array.isArray(body.files) ? body.files : []) as In[];
  if (!files.length) throw new Msg("لم يتم اختيار ملفات");
  if (files.length > MAX_FILES) throw new Msg(`الحد الأقصى ${MAX_FILES} ملفًا في التحديث الواحد`);
  for (const f of files) {
    const type = String(f.type || ""), size = +(f.size as number);
    if (!/^(image|video)\/[\w.+-]+$/.test(type)) throw new Msg("يُسمح بالصور والفيديو فقط");
    if (!Number.isFinite(size) || size <= 0) throw new Msg("ملف فارغ أو غير صالح");
    if (size > (type.startsWith("video/") ? MAX_VIDEO : MAX_IMAGE)) throw new Msg(type.startsWith("video/") ? "حجم الفيديو أكبر من 200 ميجابايت" : "حجم الصورة أكبر من 30 ميجابايت");
  }
  const cx = await context(req, body.task_id);
  // فحص المساحة قبل البدء: رسالة واضحة بدل فشل الرفع في منتصفه
  const quota = (await gdJson("about?fields=storageQuota")).storageQuota;
  const need = files.reduce((s, f) => s + +(f.size as number), 0) + 50 * 1024 * 1024;
  if (quota?.limit && +quota.limit - +(quota.usage || 0) < need) throw new Msg("مساحة Google Drive ممتلئة أو تكاد تمتلئ. أبلغ مدير النظام لزيادة المساحة");
  const folder = await taskFolder(cx.task);
  // اسم الملف: التاريخ والوقت (توقيت الرياض) واسم المستخدم ورقم تسلسلي، فلا يتطابق اسمان
  const stamp = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 19).replace("T", "_").replace(/:/g, "-");
  const origin = req.headers.get("origin") || "";
  const uploads: { url: string; name: string }[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i], type = String(f.type);
    const ext = (String(f.name || "").match(/\.[A-Za-z0-9]{1,8}$/) || ["." + type.split("/")[1].replace(/[^a-z0-9]/gi, "").slice(0, 8)])[0].toLowerCase();
    const name = `${stamp}_${clean(cx.name) === "بدون اسم" ? "مستخدم" : clean(cx.name)}_${i + 1}${ext}`;
    // جلسة رفع تصلح لهذا الملف وحده: المتصفح يرفع بها مباشرة إلى Google دون أن يرى أي مفتاح
    const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size", {
      method: "POST",
      headers: { Authorization: "Bearer " + await token(), "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(+(f.size as number)), ...(origin ? { Origin: origin } : {}) },
      body: JSON.stringify({ name, parents: [folder] }),
    });
    const url = r.headers.get("location");
    if (!r.ok || !url) { console.error("drive session", r.status, await r.text().catch(() => "")); throw new Msg("تعذّر بدء الرفع على Google Drive. أعد المحاولة"); }
    uploads.push({ url, name });
  }
  return { folder_id: folder, uploads };
}

// بعد اكتمال الرفع: يُتحقق من كل ملف في Drive (أنه داخل مجلد هذه المهمة) ثم يُسجَّل
async function done(req: Request, body: { task_id?: unknown; file_ids?: unknown }) {
  const ids = (Array.isArray(body.file_ids) ? body.file_ids : []).filter((x) => typeof x === "string" && /^[\w-]{10,200}$/.test(x)).slice(0, MAX_FILES) as string[];
  if (!ids.length) throw new Msg("لا توجد ملفات للتسجيل");
  const cx = await context(req, body.task_id);
  const row = one(await db.from("drive_folders").select("folder_id").eq("key", "t:" + cx.task.id).maybeSingle()) as { folder_id: string | null } | null;
  if (!row?.folder_id) throw new Msg("مجلد المهمة غير موجود");
  const recs = [];
  for (const id of ids) {
    const j = await gdJson(`files/${encodeURIComponent(id)}?fields=id,name,mimeType,size,parents,trashed`);
    if (j.trashed || !(j.parents || []).includes(row.folder_id)) throw new Msg("ملف لا يتبع هذه المهمة");
    recs.push({ task_id: cx.task.id, project_id: cx.task.project_id, drive_file_id: j.id, folder_id: row.folder_id, name: j.name, mime: j.mimeType || "", size: +j.size || 0, user_id: cx.uid, user_name: cx.name });
  }
  one(await db.from("task_media").upsert(recs, { onConflict: "drive_file_id", ignoreDuplicates: true }).select("id"));
  return { count: recs.length };
}

// تجهيز مسبق لمجلدات المشاريع والعمائر (لمدير النظام). مجلدات المراحل والمهام تُنشأ عند أول رفع فيها.
// يعمل على دفعات حتى لا يتجاوز الطلب الواحد مهلة الخادم، وإعادته آمنة: الموجود لا يُنشأ مرة أخرى
const BATCH = 15;
async function seed(req: Request, body: { offset?: unknown }) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) throw new Msg("انتهت الجلسة. سجّل الدخول من جديد");
  const prof = one(await db.from("profiles").select("role,active").eq("id", u.user.id).maybeSingle()) as { role: string; active: boolean } | null;
  if (!prof?.active || prof.role !== "admin") throw new Msg("هذا الإجراء لمدير النظام فقط");
  const off = Math.max(0, Math.floor(+(body.offset as number) || 0)), root = env("DRIVE_ROOT_ID");
  if (!await alive(root)) throw new Msg("المجلد الرئيسي على Google Drive غير موجود أو لا يمكن الوصول إليه");
  const ps = one(await db.from("projects").select("id,name,group_name").order("code").range(off, off + BATCH - 1)) as { id: string; name: string; group_name: string }[];
  for (const p of ps) { const g = await ensure("g:" + clean(p.group_name), clean(p.group_name), root); await ensure("p:" + p.id, clean(p.name), g); }
  return { done: off + ps.length, more: ps.length === BATCH };
}

// إبقاء الربط مع Google حيًّا: Google يلغي الربط إذا لم يُستخدم ستة أشهر متصلة.
// التطبيق يستدعي هذا تلقائيًا مرة كل أسبوع عند فتحه، فيُستخدم الربط حتى لو لم يرفع أحد شيئًا
async function ping(req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) throw new Msg("انتهت الجلسة. سجّل الدخول من جديد");
  tok = { v: "", exp: 0 };
  await token();
  return { ok: true };
}

// تغيير كلمة مرور مستخدم من لوحة التحكم: لمدير النظام فقط، ولا يغيّر كلمة مرور مدير نظام آخر
async function resetLink(req: Request, body: { user_id?: unknown }) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) throw new Msg("انتهت الجلسة. سجّل الدخول من جديد");
  const me = one(await db.from("profiles").select("role,active").eq("id", u.user.id).maybeSingle()) as { role: string; active: boolean } | null;
  if (!me?.active || me.role !== "admin") throw new Msg("هذا الإجراء لمدير النظام فقط");
  const id = body.user_id;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new Msg("المستخدم غير صحيح");
  const target = one(await db.from("profiles").select("role").eq("id", id).maybeSingle()) as { role: string } | null;
  if (!target) throw new Msg("المستخدم غير موجود");
  if (target.role === "admin" && id !== u.user.id) throw new Msg("لا يمكن إنشاء رابط لمدير نظام آخر");
  const { data: tu } = await db.auth.admin.getUserById(id);
  const email = tu?.user?.email;
  if (!email) throw new Msg("المستخدم غير موجود");
  // رمز استعادة يعمل مرة واحدة؛ لا تُرسَل رسالة بريد، والرابط يبنيه التطبيق ويرسله مدير النظام بنفسه
  const { data, error } = await db.auth.admin.generateLink({ type: "recovery", email });
  const token = data?.properties?.hashed_token;
  if (error || !token) { console.error("reset link", error?.message); throw new Msg("تعذّر إنشاء الرابط. أعد المحاولة"); }
  return { token };
}

Deno.serve(async (req) => {
  const cors = { "Access-Control-Allow-Origin": req.headers.get("origin") || "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
  const send = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return send({ error: "طلب غير صحيح" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "start") return send(await start(req, body));
    if (body.action === "done") return send(await done(req, body));
    if (body.action === "seed") return send(await seed(req, body));
    if (body.action === "ping") return send(await ping(req));
    if (body.action === "reset_link") return send(await resetLink(req, body));
    return send({ error: "طلب غير صحيح" });
  } catch (e) {
    // أخطاء التطبيق تعود بحالة 200 مع نص عربي يُعرض للمستخدم
    if (e instanceof Msg) return send({ error: e.message });
    console.error(e);
    return send({ error: "حدث خطأ غير متوقع أثناء الرفع" });
  }
});

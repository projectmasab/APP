// ربط Google Drive بالتطبيق في خطوة واحدة: يستخرج إذن Google بمفاتيحك أنت، يتأكد أنه يعمل وأن المجلد الرئيسي
// مرئي، ثم يضع الأسرار الأربعة في Supabase بأسمائها الصحيحة. لا يحفظ أي سر في ملفات المشروع.
//
// قبل التشغيل (مرة واحدة):
//   1) في Google Cloud > Clients > Masab Drive Web > Authorized redirect URIs أضف:  http://localhost:53682
//   2) في الـ Terminal:  npx supabase login
// التشغيل:  node tools/drive-connect.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { spawn, spawnSync } from 'node:child_process';

const PROJECT_REF = 'qyxnrfrsdjppmesqzryn';
const ROOT_ID = '16PxOquVvFI5KWp_zEm8xM96_iSf7Hawp';
const PORT = 53682, REDIRECT = `http://localhost:${PORT}`;
const SCOPE = 'https://www.googleapis.com/auth/drive';

const stop = m => { console.error('\n✗ ' + m + '\n'); process.exit(1); };
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async q => (await rl.question(q)).trim().replace(/^["']|["']$/g, '');

console.log('\n=== ربط Google Drive ===\n');
const clientId = await ask('الصق Client ID ثم Enter:\n> ');
if (!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) stop('هذا ليس Client ID. يجب أن ينتهي بـ .apps.googleusercontent.com');
const clientSecret = await ask('\nالصق Client secret ثم Enter:\n> ');
if (!clientSecret || /\s/.test(clientSecret) || clientSecret.startsWith('1//') || clientSecret.endsWith('.com')) stop('هذا ليس Client secret. يبدأ عادة بـ GOCSPX-');
rl.close();

// 1) موافقة Google في المتصفح
const state = crypto.randomBytes(16).toString('hex');
const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: clientId, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', state });
const code = await new Promise((res, rej) => {
  const page = t => `<!doctype html><meta charset="utf-8"><body style="font-family:Tahoma;direction:rtl;text-align:center;padding:60px"><h2>${t}</h2><p>ارجع إلى نافذة VS Code.</p>`;
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, REDIRECT);
    if (!u.searchParams.has('code') && !u.searchParams.has('error')) { r.writeHead(404); return r.end(); }
    const ok = u.searchParams.get('state') === state && u.searchParams.has('code');
    r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(page(ok ? 'تمت الموافقة ✓' : 'لم تكتمل الموافقة'));
    srv.close(); ok ? res(u.searchParams.get('code')) : rej(new Error(u.searchParams.get('error') || 'رد غير متوقع من Google'));
  });
  srv.on('error', e => rej(new Error('تعذّر فتح المنفذ ' + PORT + ': ' + e.message)));
  srv.listen(PORT, 'localhost', () => {
    console.log('\nسيفتح المتصفح الآن. اختر الحساب المالك للمجلد، ثم «الانتقال إلى Masab Drive» ثم «متابعة».');
    console.log('إن لم يفتح المتصفح، انسخ هذا الرابط إليه:\n\n' + authUrl + '\n');
    try { process.platform === 'win32' ? spawn('rundll32', ['url.dll,FileProtocolHandler', authUrl], { detached: true, stdio: 'ignore' }).unref() : spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [authUrl], { detached: true, stdio: 'ignore' }).unref(); } catch { }
  });
  setTimeout(() => rej(new Error('انتهت المهلة (5 دقائق) دون موافقة')), 5 * 60e3).unref();
}).catch(e => stop(e.message === 'redirect_uri_mismatch' ? 'أضف http://localhost:53682 في Authorized redirect URIs ثم أعد التشغيل' : e.message));

// 2) تبديل الرمز بإذن دائم (Refresh token)
const post = async body => { const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) }); return { ok: r.ok, j: await r.json().catch(() => ({})) }; };
const ex = await post({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: REDIRECT, grant_type: 'authorization_code' });
if (!ex.ok) stop(ex.j.error === 'invalid_client' ? 'Google رفض Client ID أو Client secret: ' + (ex.j.error_description || '') : 'فشل الحصول على الإذن: ' + (ex.j.error || '') + ' ' + (ex.j.error_description || ''));
const refresh = ex.j.refresh_token;
if (!refresh) stop('Google لم يُرجع Refresh token. أعد التشغيل.');
console.log('✓ تم الحصول على الإذن من Google');

// 3) التحقق بنفس الطريقة التي تستخدمها دالة الخادم
const rf = await post({ client_id: clientId, client_secret: clientSecret, refresh_token: refresh, grant_type: 'refresh_token' });
if (!rf.ok) stop('الإذن لا يعمل عند التجديد: ' + (rf.j.error || ''));
const fr = await fetch(`https://www.googleapis.com/drive/v3/files/${ROOT_ID}?fields=id,name,mimeType,trashed`, { headers: { Authorization: 'Bearer ' + rf.j.access_token } });
const fj = await fr.json().catch(() => ({}));
if (!fr.ok) stop(fr.status === 404 ? 'هذا الحساب لا يرى المجلد الرئيسي. ادخل بالحساب المالك للمجلد وأعد التشغيل.' : 'تعذّر الوصول إلى Drive: ' + (fj.error?.message || fr.status));
if (fj.trashed || fj.mimeType !== 'application/vnd.google-apps.folder') stop('المجلد الرئيسي محذوف أو ليس مجلدًا.');
console.log(`✓ الإذن يعمل، والمجلد الرئيسي مرئي: «${fj.name}»`);

// 4) وضع الأسرار الأربعة في Supabase (ملف مؤقت خارج المشروع يُحذف فورًا)
const tmp = path.join(os.tmpdir(), `masab-drive-${crypto.randomBytes(6).toString('hex')}.env`);
fs.writeFileSync(tmp, `GOOGLE_CLIENT_ID=${clientId}\nGOOGLE_CLIENT_SECRET=${clientSecret}\nGOOGLE_REFRESH_TOKEN=${refresh}\nDRIVE_ROOT_ID=${ROOT_ID}\n`, { mode: 0o600 });
console.log('\nجارٍ وضع الأسرار في Supabase…');
let r;
try { r = spawnSync(`npx -y supabase secrets set --env-file "${tmp}" --remote=${PROJECT_REF} --yes`, { shell: true, stdio: 'inherit' }); }
finally { fs.rmSync(tmp, { force: true }); }
if (r.status !== 0) stop('لم تُحفظ الأسرار في Supabase. شغّل أولًا:  npx supabase login  ثم أعد تشغيل هذا الملف.');
console.log('\n✓ تم. الأسرار الأربعة محفوظة في Supabase.\nانتظر نصف دقيقة، ثم اضغط «تجهيز مجلدات المشاريع على Google Drive» في التطبيق.\n');
process.exit(0);

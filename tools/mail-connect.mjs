// ربط خدمة البريد Brevo بالتطبيق في خطوة واحدة: يتأكد أن المفتاح يعمل وأن عنوان المُرسِل موثّق،
// يرسل رسالة تجربة، ثم يضع السرّين في Supabase بأسمائهما الصحيحة. لا يحفظ أي سر في ملفات المشروع.
//
// قبل التشغيل (مرة واحدة):  npx supabase login
// التشغيل:  node tools/mail-connect.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';

const PROJECT_REF = 'qyxnrfrsdjppmesqzryn';
const stop = m => { console.error('\n✗ ' + m + '\n'); process.exit(1); };
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async q => (await rl.question(q)).trim().replace(/^["']|["']$/g, '');

console.log('\n=== ربط بريد Brevo ===\n');
const key = await ask('الصق مفتاح API من Brevo (يبدأ بـ xkeysib-) ثم Enter:\n> ');
if (!/^xkeysib-[\w-]{20,}$/.test(key)) stop(key.startsWith('xsmtpsib-') ? 'هذا مفتاح SMTP. المطلوب هنا مفتاح API من تبويب «API keys» ويبدأ بـ xkeysib-' : 'هذا ليس مفتاح API. يبدأ بـ xkeysib-');
const from = (await ask('\nاكتب عنوان البريد المُرسِل كما أضفته في Brevo ثم Enter:\n> ')).toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) stop('عنوان البريد غير صحيح');
rl.close();

const api = async (p, init = {}) => { const r = await fetch('https://api.brevo.com/v3/' + p, { ...init, headers: { 'api-key': key, accept: 'application/json', 'Content-Type': 'application/json' } }); return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) }; };

// 1) المفتاح يعمل
const acc = await api('account');
if (!acc.ok) stop(acc.status === 401 ? 'Brevo رفض المفتاح. انسخه كاملًا من جديد.' : 'تعذّر الاتصال بـ Brevo: ' + (acc.j.message || acc.status));
console.log('✓ المفتاح يعمل');

// 2) عنوان المُرسِل موجود وموثّق
const sn = await api('senders');
if (sn.ok) {
  const s = (sn.j.senders || []).find(x => (x.email || '').toLowerCase() === from);
  if (!s) stop('هذا العنوان غير مضاف في Brevo. أضفه من Senders, Domains & Dedicated IPs ← Senders ثم أعد التشغيل.');
  if (!s.active) stop('العنوان مضاف لكنه غير موثّق. افتح رسالة التوثيق التي أرسلها Brevo إلى هذا البريد ثم أعد التشغيل.');
  console.log('✓ عنوان المُرسِل موثّق');
}

// 3) رسالة تجربة إلى العنوان نفسه
const t = await api('smtp/email', { method: 'POST', body: JSON.stringify({ sender: { name: 'إدارة مشاريع مساب', email: from }, to: [{ email: from }], subject: 'تجربة بريد التطبيق', htmlContent: '<div dir="rtl" style="font-family:Tahoma">رسالة تجربة: بريد التطبيق يعمل.</div>' }) });
if (!t.ok) stop('Brevo لم يقبل إرسال رسالة التجربة: ' + (t.j.message || t.status));
console.log('✓ أُرسلت رسالة تجربة إلى ' + from);

// 4) وضع السرّين في Supabase (ملف مؤقت خارج المشروع يُحذف فورًا)
const tmp = path.join(os.tmpdir(), `masab-mail-${crypto.randomBytes(6).toString('hex')}.env`);
fs.writeFileSync(tmp, `BREVO_API_KEY=${key}\nMAIL_FROM=${from}\n`, { mode: 0o600 });
console.log('\nجارٍ وضع الأسرار في Supabase…');
let r;
try { r = spawnSync(`npx -y supabase secrets set --env-file "${tmp}" --remote=${PROJECT_REF} --yes`, { shell: true, stdio: 'inherit' }); }
finally { fs.rmSync(tmp, { force: true }); }
if (r.status !== 0) stop('لم تُحفظ الأسرار في Supabase. شغّل أولًا:  npx supabase login  ثم أعد تشغيل هذا الملف.');
console.log('\n✓ تم. بريد التطبيق مربوط. تحقق من وصول رسالة التجربة (وانظر مجلد الرسائل غير المرغوب فيها).\n');
process.exit(0);

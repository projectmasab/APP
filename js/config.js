// إعدادات الربط بقاعدة البيانات.
// اترك القيمتين فارغتين ليعمل التطبيق في «الوضع التجريبي» (البيانات تُحفظ على الجهاز نفسه فقط).
// للتشغيل الفعلي لكل المستخدمين: ضع رابط مشروع Supabase ومفتاحه العام (anon / publishable key) هنا.
export const CONFIG = {
  SUPABASE_URL: 'https://qyxnrfrsdjppmesqzryn.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_9jPwoRQSantuOGEkzZcAoA__A_Eq-is',
  APP_NAME: 'إدارة مشاريع مساب',
  // توثيق المراحل بالصور على Google Drive: اجعلها true بعد إتمام خطوات الربط في «دليل التشغيل»
  DRIVE_UPLOAD: true,
  // اسم دالة الخادم كما نُشرت في Supabase (Edge Functions)
  DRIVE_FUNCTION: 'rapid-worker',
};

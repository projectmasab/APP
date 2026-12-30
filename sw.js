// عامل الخدمة: يحفظ ملفات الواجهة ليفتح التطبيق بسرعة ويعمل هيكله دون اتصال. البيانات نفسها تأتي دائمًا من الخادم.
const V = 'masab-v59';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/fonts.css', 'js/app.js', 'js/common.js', 'js/config.js', 'js/seed.js', 'js/store-demo.js', 'js/store-supabase.js', 'vendor/supabase.js', 'img/logo.png', 'img/icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // طلبات قاعدة البيانات لا تُخزَّن
  // الشبكة أولًا حتى تصل التحديثات فورًا، والنسخة المحفوظة عند انقطاع الاتصال
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});

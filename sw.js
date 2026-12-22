// Keeps Docora working without a connection.
// The app's own code is fetched fresh when online, so updates arrive on the next open; the copy kept here is the fallback.
// Libraries, fonts and pictures rarely change and are served from the copy. When you change one of those, raise FIXED.
const APP = 'docora-app', FIXED = 'docora-fixed-1';
const CODE = ['./', 'css/app.css', 'css/shell.css', 'manifest.webmanifest', ...['core', 'settings', 'viewer', 'scan', 'tools', 'share', 'flow', 'files', 'main', 'install', 'ocr-worker'].map(f => `js/${f}.js`)];
const PARTS = ['lib/pdf.min.js', 'lib/pdf.worker.min.js', 'lib/pdf-lib.min.js', 'lib/jszip.min.js', 'lib/mammoth.browser.min.js', 'fonts/inter-400.woff2', 'fonts/inter-600.woff2', 'fonts/montserrat-700.woff2', 'img/docora.webp', 'img/icon-48.png', 'img/icon-192.png', 'img/icon-512.png', 'img/icon-maskable-512.png', 'img/apple-touch-icon.png'];
// About 11 MB for text recognition, fetched after the app is already usable
const READER = ['lib/tesseract.min.js', 'lib/tesseract.worker.min.js', 'lib/tesseract-core-simd-lstm.wasm.js', 'lib/ocr-english.js'];
const full = p => new URL(p, self.registration.scope).href;
async function keep(name, list, reload) {
  const c = await caches.open(name);
  for (const p of list) if (reload || !await c.match(full(p))) await c.add(new Request(full(p), { cache: 'reload' }));
}
self.addEventListener('install', e => e.waitUntil(Promise.all([keep(APP, CODE, true), keep(FIXED, PARTS)]).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('docora-') && k !== APP && k !== FIXED) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data !== 'keep-reader') return;
  e.waitUntil(keep(FIXED, READER).then(() => e.ports[0].postMessage(true), () => e.ports[0].postMessage(false)));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.href.startsWith(full('receive'))) return e.respondWith((async () => { // files sent from another app
    const files = (await e.request.formData()).getAll('files').filter(f => f.size), c = await caches.open('inbox-docora'); let n = 0;
    for (const f of files) await c.put(full('inbox/' + n++), new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'Shared file.pdf') } }));
    return Response.redirect(full('./?inbox=1'), 303);
  })());
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  const path = u.href.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (/^(lib|fonts|img)\//.test(path)) e.respondWith((async () => {
    const c = await caches.open(FIXED), hit = await c.match(u.href, { ignoreSearch: true }); if (hit) return hit;
    const r = await fetch(e.request); if (r.status === 200) e.waitUntil(c.put(full(path), r.clone())); return r;
  })());
  else e.respondWith((async () => {
    const c = await caches.open(APP), key = full(e.request.mode === 'navigate' || path === 'index.html' ? './' : path);
    const net = fetch(u.href, { cache: 'no-cache' }).then(async r => { if (r.status === 200) await c.put(key, r.clone()); return r; });
    e.waitUntil(net.catch(() => { }));
    const slow = new Promise(r => setTimeout(r, 4000)); // on a crawling connection, use the kept copy
    const first = await Promise.race([net.catch(() => null), slow]); if (first?.ok) return first;
    return await c.match(key) || net;
  })());
});

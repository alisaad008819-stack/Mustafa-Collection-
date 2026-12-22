// Mustafa Collection — offline support. Pages and files load fresh when online,
// and from the saved copy when offline. Data from Supabase is never cached.
const CACHE = "mc-v13";
const SHELL = ["./", "index.html", "styles.css", "config.js", "data.js", "hero.jpg", "icon-192.png", "icon-512.png", "manifestm.json"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;   // never touch Supabase or WhatsApp
  if (u.pathname.endsWith("admin.html")) return;                            // dashboard always live
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});

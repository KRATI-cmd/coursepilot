/* PrepPulse service worker: precache the app shell so it installs and works offline.
   Bump VERSION whenever you change any file, so installed copies pick up the update. */
const VERSION = "preppulse-v8";
const SHELL = ["./", "index.html", "styles.css", "data.js", "courses.js", "anim.js", "anim_os.js", "builder.js", "notes.js",
  "export.js", "fx.js", "reminders.js", "config.js", "sync.js", "auth.js", "tutor.js", "refs.js", "cards.js", "app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/_vercel/")) return;
  /* stale-while-revalidate: instant from cache, refresh in the background */
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await net) || (req.mode === "navigate" ? cache.match("index.html") : Response.error());
  }));
});

/* Tapping a notification focuses the app (or opens it). */
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "./index.html#/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) { if ("focus" in c) { c.navigate && c.navigate(target); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});

/* PrepPulse service worker: precache the app shell so it installs and works offline.
   On Vercel the VERSION below is replaced with the commit id at build time (scripts/stamp-sw.js), so you never need to bump it. */
const VERSION = "preppulse-v14";
const SHELL = ["./", "index.html", "styles.css", "data.js", "courses.js", "anim.js", "anim_os.js", "builder.js", "notes.js",
  "export.js", "fx.js", "reminders.js", "config.js", "sync.js", "auth.js", "localbot.js", "glossary.js", "tutor.js", "abbr.js", "refs.js", "cards.js", "app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png"];

/* A service worker may not answer a page load with a *redirected* response (Chrome shows "This site can't be reached",
   ERR_FAILED). Vercel redirects /index.html -> / (cleanUrls), so every response is rebuilt without the redirect flag. */
async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await Promise.all(SHELL.map(async u => {
      try { const r = await fetch(u, { cache: "reload" }); if (r.ok) await c.put(u === "./" ? "./" : u, await clean(r)); } catch (_) {}
    }));
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* network-first: when online you always get the newest files (so a push shows up on the next open);
   if the network is slow (4 s) or offline, the saved copy is used so the app still works. */
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/_vercel/") || url.pathname.startsWith("/api/")) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const net = req.mode === "navigate" ? fetch(req.url, { credentials: "same-origin" }) : fetch(req);
      const res = await clean(await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), 4000))]));
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || (req.mode === "navigate" ? (await cache.match("index.html")) || (await cache.match("./")) || Response.error() : Response.error());
    }
  })());
});

/* Tapping a notification focuses the app (or opens it). */
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "./#/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) { if ("focus" in c) { c.navigate && c.navigate(target); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});

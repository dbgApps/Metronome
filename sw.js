// Service worker: guarda la app para usarla sin conexión.
// Con conexión pide siempre la versión más reciente a la red (esperando como máximo 4 s);
// sin conexión (o con red muy lenta) usa la copia guardada.
const CACHE = "beeps-v2";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(f =>
        fetch(new Request(f, { cache: "reload" })).then(r => {
          if (!r.ok) throw new Error(f);
          return c.put(f, r);
        })
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("timeout")), 4000);
      fetch(e.request, { cache: "no-cache" }).then(
        r => { clearTimeout(t); resolve(r); },
        err => { clearTimeout(t); reject(err); }
      );
    })
      .then(r => {
        if (r && r.ok) {
          const copy = r.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return r;
      })
      .catch(() =>
        caches.match(e.request, { ignoreSearch: true }).then(hit =>
          hit || (e.request.mode === "navigate" ? caches.match("index.html") : undefined)
        )
      )
  );
});

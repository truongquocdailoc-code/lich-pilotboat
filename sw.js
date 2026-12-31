const CACHE_NAME = "pilotboat-v143";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./tra-cuu.html",
  "./assets/css/common.css",
  "./assets/css/index.css",
  "./assets/css/gio-hd.css",
  "./assets/css/tra-cuu.css",
  "./assets/css/thoi-tiet.css",
  "./assets/js/common.js",
  "./assets/js/index.js",
  "./assets/js/gio-hd.js",
  "./assets/js/lich-truc.js",
  "./assets/js/tra-cuu.js",
  "./assets/js/thoi-tiet.js",
  "./manifest.json",
  "./logo-pilotboat.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./data.json"
];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        STATIC_ASSETS.map((asset) => {
          const req = asset === "./data.json"
            ? new Request(asset, { cache: "no-store" })
            : asset;
          return cache.add(req).catch((err) => {
            console.warn("[SW] Khong the precache:", asset, err);
            return null;
          });
        })
      )
    )
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  const isSameOrigin = url.origin === self.location.origin;
  const isAllowedCdn = url.hostname === "cdn.jsdelivr.net";
  if (!isSameOrigin && !isAllowedCdn) return;

  const isBypassCache = url.searchParams.has("_nocache") || url.searchParams.has("_t");

  if (isSameOrigin && url.pathname.endsWith("/data.json")) {
    const cleanDataUrl = url.origin + url.pathname;
    e.respondWith(
      fetch(e.request.url, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cleanDataUrl, copy));
            return res;
          }
          if (isBypassCache) return res;
          return caches.match(cleanDataUrl).then((cached) => cached || res);
        })
        .catch(() => {
          if (isBypassCache) {
            return new Response('{"error":"offline"}', {
              status: 503,
              headers: { "Content-Type": "application/json" }
            });
          }
          return caches.match(cleanDataUrl).then(
            (cached) =>
              cached ||
              new Response('{"error":"offline"}', {
                status: 503,
                headers: { "Content-Type": "application/json" }
              })
          );
        })
    );
    return;
  }

  if (isBypassCache) return;

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
          return res;
        }
        return caches.match(e.request, { ignoreSearch: true }).then((cached) => cached || res);
      })
      .catch(() =>
        caches.match(e.request, { ignoreSearch: true }).then(
          (cached) =>
            cached ||
            new Response("Offline", {
              status: 503,
              statusText: "Service Unavailable",
              headers: { "Content-Type": "text/plain; charset=utf-8" }
            })
        )
      )
  );
});
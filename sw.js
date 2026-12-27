/* سرویس‌کار: کش کامل برنامه برای کار آفلاین */
const CACHE = "kurdi-sorani-v11";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("message", function (event) {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        /* از حافظهٔ موقت مرورگر رد شو تا نسخهٔ تازه گرفته شود. */
        return cache.addAll(ASSETS.map(function (u) {
          return new Request(u, { cache: "reload" });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function isHtml(response) {
  return !!(response && response.ok && (response.headers.get("content-type") || "").indexOf("text/html") !== -1);
}

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  /* صفحه‌ها: اول شبکه، بعد کش. پس نسخهٔ تازه فوراً دیده می‌شود
     و بدون اینترنت نسخهٔ کش‌شده باز می‌شود. */
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request.url, { cache: "no-store" }).then(function (response) {
        if (isHtml(response)) {
          const copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        }
        return response;
      }).catch(function () {
        return caches.open(CACHE).then(function (cache) {
          return cache.match("./index.html").then(function (cached) {
            return cached || cache.match("./") || new Response("برنامه آفلاین است.", { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
          });
        });
      })
    );
    return;
  }

  /* فایل‌های ثابت (manifest، آیکون‌ها و...): اول کش، بعد شبکه */
  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(event.request).then(function (cached) {
        if (cached) return cached;
        return fetch(event.request).then(function (response) {
          if (response && response.ok && response.type === "basic") cache.put(event.request, response.clone());
          return response;
        }).catch(function () {
          return new Response("", { status: 503, statusText: "Offline" });
        });
      });
    })
  );
});

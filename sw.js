const CACHE_VERSION = "trails-of-gods-pwa-v14";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/logo-emblem.png",
  "./src/audio.js",
  "./src/data.js",
  "./src/map.js",
  "./src/world.js",
  "./src/abilities.js",
  "./src/zonai.js",
  "./src/entities.js",
  "./src/renderer.js",
  "./src/gl3d.js",
  "./src/rigs3d.js",
  "./src/renderer3d.js",
  "./src/cloud.js",
  "./src/multiplayer.js",
  "./src/ui.js",
  "./src/game.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Never intercept cloud API calls or external Google OAuth endpoints
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) {
    return;
  }

  // Network-first so dev updates always arrive immediately, with full offline PWA fallback
  event.respondWith(
    fetch(req)
      .then((netRes) => {
        if (netRes && netRes.status === 200) {
          const copy = netRes.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
        }
        return netRes;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))
      )
  );
});

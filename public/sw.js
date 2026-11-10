// Minimal offline support for the installed web app (never registered inside
// the desktop build). Pages are network-first so a new deploy shows up
// immediately; Vite's content-hashed assets are cache-first.
const CACHE = "stretch-desk-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  const store = (res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  };

  if (new URL(req.url).pathname.includes("/assets/")) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(store)));
  } else {
    event.respondWith(
      fetch(req)
        .then(store)
        .catch(() => caches.match(req).then((hit) => hit || caches.match("./"))),
    );
  }
});

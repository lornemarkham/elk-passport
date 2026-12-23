// Rail Jam pilot's service worker (M2283): pages opened once keep working with
// no signal, which is the bottom of a terrain park. Scoped to /rail-jam.
// Network first for pages and data, so nobody sees a stale screen while there
// is signal; the cached copy only answers when the network doesn't. Hashed
// build files (/_next/static) never change, so they are served from cache.
// Scores never go through here: they live in the browser's own storage.
const CACHE = "rail-jam-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("rail-jam-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);

const keep = (req, res) => {
  if (res && res.ok && res.type === "basic") {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
};

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches
        .match(req)
        .then((hit) => hit || fetch(req).then((res) => keep(req, res))),
    );
    return;
  }
  const page = req.mode === "navigate";
  if (!page && !url.pathname.startsWith("/rail-jam")) return;
  event.respondWith(
    fetch(req)
      .then((res) => keep(req, res))
      .catch(() =>
        caches
          .match(req, { ignoreSearch: page })
          .then(
            (hit) =>
              hit ||
              (page ? caches.match("/rail-jam", { ignoreSearch: true }) : null),
          )
          .then((hit) => hit || Response.error()),
      ),
  );
});

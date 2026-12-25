// Schwarm's service worker (built into sw.js by scripts/vite-sw.ts, which puts VERSION and
// PRECACHE in front). It keeps the app shell for when qBittorrent can't be reached, and never
// touches the API: torrents, settings and the login always come from qBittorrent.
//
// qBittorrent serves the folder under any path (src/webui/webapplication.cpp), so every URL is
// resolved against the worker's scope. Service workers need a secure context (HTTPS or
// localhost); over plain http the app works the same, just without this.

/* global VERSION, PRECACHE */
const CACHE = `schwarm-${VERSION}`;
const scope = self.registration.scope;
const url = (path) => new URL(path, scope).href;
const shell = new Set(PRECACHE.map(url));
const index = url("index.html");

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([...shell]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith("schwarm-") && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

// "Download finished" on Android, where only the worker may show notifications
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => (windows[0] ? windows[0].focus() : self.clients.openWindow(scope))),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  // the API is qBittorrent's: never from a cache
  if (request.url.startsWith(url("api/"))) return;

  // the page: from qBittorrent while it answers, so an update shows at once; the copy offline and
  // when a reverse proxy says that it can't reach qBittorrent (502 to 504, Cloudflare 520 to 530)
  if (request.mode === "navigate" || request.url === index || request.url === scope) {
    const down = ({ status }) => (status >= 502 && status <= 504) || (status >= 520 && status <= 530);
    event.respondWith(
      fetch(request).then(
        async (response) => (down(response) && (await caches.match(index))) || response,
        async () => (await caches.match(index)) ?? Response.error(),
      ),
    );
    return;
  }

  // assets have hashed names: the copy is always right
  const plain = request.url.split(/[?#]/)[0];
  if (shell.has(plain)) {
    event.respondWith(caches.match(plain).then((hit) => hit ?? fetch(request)));
  }
});

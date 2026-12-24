// Two jobs: open the app with no signal, and let Android Chrome show
// notifications (it rejects `new Notification()` without a registration).
//
// The build fills in the next line (see `offline()` in vite.config.ts) with
// every file it produced, so one version of the app is cached whole. In dev it
// stays empty and everything goes to the network.
const BUILD = { version: "dev", files: [] };

const CACHE = `zenith-${BUILD.version}`;
const SHELL = "/index.html";

self.addEventListener("install", (e) => {
  if (BUILD.files.length === 0) { self.skipWaiting(); return; }
  e.waitUntil((async () => {
    const older = (await caches.keys()).some((name) => name.startsWith("zenith-") && name !== CACHE);
    // `reload` skips the HTTP cache, or a new version could be built out of old files.
    await (await caches.open(CACHE)).addAll(BUILD.files.map((f) => new Request(f, { cache: "reload" })));
    // An older version may still be on screen and need its own files, so this one
    // waits: the app asks for the switch (lib/offline.ts), or it happens once
    // it's closed. With no older files around there's nothing to wait for.
    if (!older) await self.skipWaiting();
  })());
});

self.addEventListener("message", (e) => { if (e.data === "update") self.skipWaiting(); });

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith("zenith-") && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (BUILD.files.length === 0 || request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/_vercel")) return;
  // Every route is the same page; the router takes it from there.
  const key = request.mode === "navigate" ? SHELL : url.pathname;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit ?? fetch(request)));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) =>
    cs.length ? cs[0].focus() : self.clients.openWindow("/")));
});

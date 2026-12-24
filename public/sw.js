/*
 * Answers a page load that fails for lack of network with the offline page, and does nothing else. Never store or
 * serve a page, an API answer, a Server Action or an RSC payload here: they carry personal data and session state.
 */
const PREFIX = "aso-offline-";
// Raise the version when offline.html changes: that is what makes installed browsers fetch it again.
const CACHE = `${PREFIX}v1`;
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
  // "reload" skips the HTTP cache, which could still hold the previous version.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE_PAGE, { cache: "reload" }))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)))),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate" || event.request.method !== "GET") return;

  event.respondWith(fetch(event.request).catch(offlinePage));
});

async function offlinePage() {
  const cache = await caches.open(CACHE);

  // The browser may have cleared the storage; then its own error page is the answer.
  return (await cache.match(OFFLINE_PAGE)) ?? Response.error();
}

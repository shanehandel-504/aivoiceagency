/* ===== AVA HQ · service worker v2 (scope /hq/ only) · Dec 16 2026 ======
   Keeps the lock screen and app shell opening when the phone is offline.
   Network first, so a new build shows on the next open. It only handles
   GET requests for files under /hq/. Everything else (the API, videos,
   audio, the command board) goes straight to the network, untouched.
   No private data is ever cached. ====================================== */
var CACHE = "ava-hq-v17";
var SHELL = ["/hq/", "/hq/hq-app.css", "/hq/hq-app.js", "/hq/hq-sow.css", "/hq/hq-sow.js", "/hq/manifest.webmanifest", "/hq/icon-180.png", "/hq/icon-192.png", "/hq/icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }).catch(function () {}));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var u = new URL(req.url);
  if (u.origin !== self.location.origin || u.pathname.indexOf("/hq/") !== 0) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.status === 200 && res.type === "basic") {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
    }
    return res;
  }).catch(function () { return caches.match(req, { ignoreSearch: true }); }));
});

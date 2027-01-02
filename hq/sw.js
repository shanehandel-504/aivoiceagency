/* ===== AVA HQ · service worker v3 (scope /hq/ only) · Jan 1 2027 ======
   Keeps the lock screen, the voice recorder and the app shell opening when
   the phone is offline. Network first, so a new build shows on the next
   open. When the signal is there but too weak to answer in 4 seconds, the
   saved copy opens instead and the new one is kept for next time. It only handles
   GET requests for files under /hq/. Everything else (the API, videos,
   audio, the command board) goes straight to the network, untouched.
   No private data is ever cached. ====================================== */
var CACHE = "ava-hq-v20", WAIT = 4000;
var SHELL = ["/hq/", "/hq/hq-app.css", "/hq/hq-recorder.js", "/hq/hq-app.js", "/hq/hq-sow.css", "/hq/hq-sow.js", "/hq/manifest.webmanifest", "/hq/icon-180.png", "/hq/icon-192.png", "/hq/icon-512.png"];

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
  /* The very same address first, so a page and its files always match. Any saved copy of that file after that. */
  function saved() { return caches.match(req).then(function (hit) { return hit || caches.match(req, { ignoreSearch: true }); }); }
  e.respondWith(new Promise(function (ok, no) {
    var t = setTimeout(function () { saved().then(function (hit) { if (hit) ok(hit); }, function () {}); }, WAIT);
    fetch(req).then(function (res) {
      clearTimeout(t);
      if (res && res.status === 200 && res.type === "basic") {
        var copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {}));
      }
      ok(res);
    }, function (err) { clearTimeout(t); saved().then(function (hit) { if (hit) ok(hit); else no(err); }, no); });
  }));
});

/* sw.js: offline support. Network first for everything same-origin, so fresh code always wins
   when there is a connection. The cache is only a fallback for when the network fails. */
var CACHE = 'finders-givers-v10';

self.addEventListener('install', function () { self.skipWaiting(); });

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function fromNetwork(req) {
  // 'no-cache' makes the browser revalidate with the server instead of trusting its HTTP cache.
  return Promise.resolve()
    .then(function () { return fetch(req, { cache: 'no-cache' }); })
    .catch(function () { return fetch(req); });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // never touch other hosts

  event.respondWith(
    fromNetwork(req)
      .then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {});
        }
        return res;
      })
      .catch(function () {
        return caches.open(CACHE).then(function (c) {
          return c.match(req).then(function (hit) {
            if (hit) return hit;
            if (req.mode === 'navigate') {
              return c.match('./index.html').then(function (page) {
                return page || c.match('./').then(function (root) { return root || Response.error(); });
              });
            }
            return Response.error();
          });
        });
      })
  );
});

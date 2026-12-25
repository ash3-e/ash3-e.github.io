/* Keeps the game on the phone so it opens without a connection. Made by tools/release.mjs. */
const V = 'full-tree-8440c45620', FILES = ["./","css/base.css","css/deck.css","css/game.css","css/lobby.css","css/ui.css","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/mask-512.png","js/audio.js","js/cal.js","js/carkit.js","js/carmodels.js","js/cars.js","js/cars3d/camaro.js","js/cars3d/challenger.js","js/cars3d/chevelle.js","js/cars3d/magnum.js","js/cars3d/nova.js","js/cars3d/regal.js","js/cats.js","js/config.js","js/deck.js","js/economy.js","js/fx.js","js/gl.js","js/lobby.js","js/main.js","js/net.js","js/physics.js","js/px.js","js/race.js","js/rules.js","js/trackkit.js","js/tracks/keystone.js","js/tracks/moroso.js","js/tracks/quaker.js","js/ui.js","js/view.js","manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => Promise.all(FILES.map(f => fetch(f, { cache: 'reload' }).then(r => { if (!r.ok) throw new Error(f); return c.put(f, r); })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('full-tree-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.open(V).then(c => c.match('./'))));      // online: always the newest page
  else e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});

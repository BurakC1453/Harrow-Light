// Lets the game run without a connection. It always asks the network first, so a new version is never held back,
// and falls back to the last copy it saw.
'use strict';
const CACHE = 'harrow-light-1';
const FILES = ['./', 'index.html', 'sim.js', 'story.js', 'chart.js', 'light.js', 'sound.js', 'game.js', 'manifest.json', 'icon.svg', 'icon-192.png'];
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(n => n.startsWith('harrow-light-') && n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || (url.origin !== location.origin && !FONTS.includes(url.hostname))) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try { const r = await fetch(e.request); if (r.ok || r.type === 'opaque') await c.put(e.request, r.clone()); return r; }
    catch (err) { const old = await c.match(e.request, { ignoreSearch: true }); if (old) return old; throw err; }
  })());
});

// WISMIR service worker: lets Dashboard and POS open even when the internet is down.
// Pages are always fetched fresh when online (network first); the saved copy is only a fallback.
// Google Apps Script (Sheets sync) requests are never touched here.
const CACHE = 'wismir-v2';
const IMG = 'wismir-img-v1'; // product photos of wismir.id: kept on the tablet so Audit / Request open at once (owner 2026-11-29)
const IMG_MAX = 400, IMG_FRESH = 24 * 3600 * 1000, IMG_FRESH_FULL = 7 * 24 * 3600 * 1000; // small pictures (foto/t/) 1 day; full pictures (loaded now for the sharp Audit photos) 7 days
const CORE = ['./', './index.html', './pos.html', './dashboard.html', './jsqr.min.js', './pos.webmanifest', './dashboard.webmanifest',
  './icons/pos-192.png', './icons/pos-512.png', './icons/dash-192.png', './icons/dash-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== IMG).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// photos: saved copy first (instant), refreshed quietly when older than a day; a CORS fetch keeps the saved copy small (no opaque 7 MB quota entries)
async function photo(req) {
  const c = await caches.open(IMG);
  const hit = await c.match(req.url);
  const get = () => fetch(new Request(req.url, { mode: 'cors', credentials: 'omit' })).then(res => {
    if (res && res.ok) { c.put(req.url, res.clone()).then(() => trim(c)).catch(() => {}); }
    return res;
  });
  if (hit) {
    const d = Date.parse(hit.headers.get('date') || '');
    const age = d ? Date.now() - d : 0;
    if (age > (req.url.indexOf('/foto/t/') >= 0 ? IMG_FRESH : IMG_FRESH_FULL)) get().catch(() => {});
    return hit;
  }
  return get().catch(() => fetch(req));
}
async function trim(c) { const ks = await c.keys(); if (ks.length > IMG_MAX) for (const k of ks.slice(0, ks.length - IMG_MAX)) await c.delete(k); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname === 'wismir.id' && u.pathname.startsWith('/foto/')) { e.respondWith(photo(req)); return; }
  const font = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (u.origin !== self.location.origin && !font) return;
  if (u.searchParams.has('pin') || u.searchParams.has('tok')) return; // data requests (Google Sheets sync) are never cached
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: u.origin === self.location.origin });
    // slow shop wifi: if a saved copy exists, do not wait more than 4 s for the network
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return res;
    });
    if (!cached) return net;
    const timeout = new Promise(r => setTimeout(() => r(cached), 4000));
    return Promise.race([net.catch(() => cached), timeout]);
  })());
});

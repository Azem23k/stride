/* Offline support: the store and the last catalog stay available without internet.
   - catalog (Supabase API): network first, falls back to the saved copy.
   - page files: served from cache, refreshed in the background.
   - product photos (Supabase Storage / QuickSell CDN): cached as you browse. */
const SHELL = 'stride-shell-v7', DATA = 'stride-data', IMGS = 'stride-imgs';
const FILES = ['./', 'index.html', 'tallas.html', 'modelos.html', 'gorras.html', 'contacto.html', 'styles.css', 'app.js', 'config.js', 'catalog.js', 'img/local-interior.jpg', 'img/local-exterior.jpg', 'img/tiles/tallas.jpg', 'img/tiles/modelos.jpg', 'img/tiles/gorras.jpg', 'fonts/OldLondon.ttf', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('stride-shell') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const networkFirst = (req, key) => fetch(req).then(r => {
  if (r.ok) { const copy = r.clone(); caches.open(DATA).then(c => c.put(key, copy)); }
  return r;
}).catch(() => caches.open(DATA).then(c => c.match(key)));

const cacheFirst = req => caches.open(IMGS).then(async c => {
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') c.put(req, r.clone());
  return r;
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname.endsWith('.supabase.co')) {
    if (url.pathname.startsWith('/rest/v1/')) {           // catalog data
      const key = url.pathname + (url.pathname.includes('products') ? '?products' : '?chart');
      e.respondWith(networkFirst(req, key)); return;
    }
    if (url.pathname.startsWith('/storage/v1/object/public/')) { e.respondWith(cacheFirst(req)); return; }
    return;
  }
  if (url.hostname.endsWith('quicksell.co')) { e.respondWith(cacheFirst(req)); return; }

  // panel, punto de venta, video y reconocimiento: siempre directo de internet (nunca una copia vieja)
  if (url.origin === location.origin && /\/(admin|venta|video)\/|vision\.js$/.test(url.pathname)) return;
  if (url.origin === location.origin) {
    e.respondWith(caches.open(SHELL).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});

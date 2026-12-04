// Service worker di Gallo Trophy Show: dopo la prima visita il gioco parte anche senza rete.
// Cambia VERSION quando pubblichi una versione nuova, per svuotare la vecchia cache.
const VERSION = 'gallo-trophy-show-v1';
const SHELL = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

// Scarica subito la pagina e i file che richiama (script, stili): così il gioco parte offline già dalla prima visita.
async function precache() {
  const cache = await caches.open(VERSION);
  await cache.addAll(SHELL);
  try {
    const html = await (await cache.match('./')).text();
    const urls = [...html.matchAll(/(?:src|href)="([^"#?]+\.(?:js|css|png|webmanifest))"/g)].map(m => new URL(m[1], self.registration.scope).href);
    await cache.addAll([...new Set(urls)]);
  } catch {
    // se non riesce, i file vengono messi in cache comunque alla prima apertura
  }
}

self.addEventListener('install', event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Risponde subito dalla cache e intanto aggiorna la copia dalla rete (così la volta dopo c'è la versione nuova).
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async cache => {
      const cached = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
      const network = fetch(req)
        .then(res => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => undefined);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      const res = await network;
      if (res) return res;
      // offline e file mai visto: per le pagine ripiega sulla home del gioco
      if (req.mode === 'navigate') return (await cache.match('./')) || Response.error();
      return Response.error();
    }),
  );
});

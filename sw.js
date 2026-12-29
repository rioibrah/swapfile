const CACHE_NAME = 'swapfile-v10';
const OCR_CACHE = 'swapfile-ocr-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './vendor/pdf.min.mjs',
  './vendor/pdf.worker.min.mjs',
  './vendor/jspdf.umd.min.js',
  './vendor/mammoth.browser.min.js',
  './vendor/xlsx.full.min.js',
  './vendor/jszip.min.js',
  './vendor/html2canvas.min.js',
  './vendor/markdown-it.umd.min.js',
  './vendor/ocr/tesseract.min.js'
].map(path => {
  return new URL(path, self.registration.scope).href;
});

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME && key !== OCR_CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !['http:', 'https:'].includes(url.protocol)) return;

  const isPreparedOcrAsset = url.pathname.includes('/vendor/ocr/') && !url.pathname.endsWith('/tesseract.min.js');
  event.respondWith((async () => {
    if (isPreparedOcrAsset) {
      const ocrCache = await caches.open(OCR_CACHE);
      const cachedOcr = await ocrCache.match(request, { ignoreSearch: true });
      if (cachedOcr) return cachedOcr;
      return fetch(request);
    }

    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const appShell = await caches.match(new URL('./index.html', self.registration.scope), { ignoreSearch: true });
        if (appShell) return appShell;
      }
      throw error;
    }
  })());
});

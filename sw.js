/* 서원 SR 영어 마스터 — 오프라인 캐시 서비스워커 */
const CACHE = 'seowon-sr-v4';
const ASSETS = [
  './',
  'index.html',
  'manifest.json',
  'audio/words.mp3',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png'
];
for (let u = 1; u <= 20; u++) ASSETS.push('img/s' + u + '.webp');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 한 파일이 실패해도 나머지는 담아 둡니다.
    await Promise.all(ASSETS.map(url => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 발음 오디오는 한 번 받으면 계속 캐시에서 (부분 요청도 그대로 처리)
  if (url.pathname.endsWith('/audio/words.mp3')) {
    event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
    return;
  }

  // 화면(index.html)은 네트워크 우선 — 새 버전이 바로 반영되고, 오프라인일 때만 캐시로 엽니다.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put('index.html', res.clone()).catch(() => {});
        return res;
      } catch (e) {
        const hit = await cache.match('index.html');
        return hit || new Response('오프라인 상태예요. 한 번 열어 두면 이 화면은 그대로 열립니다.',
          { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (e) {
      return new Response('', { status: 504 });
    }
  })());
});

/* 상하이 소통카드 — 오프라인 캐시
   페이지(문서)는 네트워크 우선 + 3.5초 타임아웃 후 캐시로 폴백:
   온라인이면 항상 최신, 중국처럼 느리거나 막혀도 저장된 화면으로 바로 뜹니다. */
const CACHE = 'shanghai-talk-v38';
const ASSETS = [
  './', './index.html', './manifest.json', './icon.svg',
  './assets/banner.webp',
  './assets/banner.png',
  /* 🚇 추천 동선 · 지하철 사진 가이드 (오프라인에서도 열리도록 미리 캐시) */
  './assets/metro/01-t2-terminal2.jpg',
  './assets/metro/02-metro-gate.jpg',
  './assets/metro/03-line2-platform.jpg',
  './assets/metro/04-line2-train.jpg',
  './assets/metro/05-century-ave-concourse.jpg',
  './assets/metro/06-line6-platform.jpg',
  './assets/metro/07-scmc-platform.jpg',
  './assets/metro/08-exit3-scmc.jpg',
  './assets/metro/09-exit1-scmc.jpg',
  './assets/metro/10-pvg-metro-sign.jpg',
  './assets/metro/11-century-transfer-sign.jpg',
  './assets/metro/12-line2-platform-2026.jpg',
  './assets/metro/13-line6-platform-2025.jpg',
  './assets/metro/14-psq-exit9.jpg',
  /* 📍 12/16 동선 · 사진 13장 (오프라인에서도 열리도록 미리 캐시) */
  './images/t2-arrival-hall.jpg',
  './images/t2-arrival-2f.jpg',
  './images/t2-departure-hall.jpg',
  './images/t2-3f-checkin.jpg',
  './images/t2-3f-map.jpg',
  './images/maglev-pvg-station.jpg',
  './images/maglev-2024.jpg',
  './images/maglev-arrive.jpg',
  './images/longyang-line2.jpg',
  './images/njxl-exit1.jpg',
  './images/renji-campus-map.jpg',
  './images/renji-building.jpg'
];
const TIMEOUT = 3500;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ASSETS.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req, {cache: 'no-store'}).then(res => {
    if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
    return res;
  }).catch(() => null);
  const timeout = new Promise(r => setTimeout(() => r('TIMEOUT'), TIMEOUT));
  const first = await Promise.race([net, timeout]);
  if (first && first !== 'TIMEOUT') return first;
  const hit = (await cache.match(req, {ignoreSearch: true})) ||
              (await cache.match('./index.html', {ignoreSearch: true})) ||
              (await cache.match('./'));
  return hit || new Response('오프라인 상태입니다. 한 번 열었던 화면은 저장되어 있어야 합니다.', {
    status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}
  });
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, {ignoreSearch: true});
  if (hit) {
    fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()).catch(() => {}); }).catch(() => {});
    return hit;
  }
  const res = await fetch(req).catch(() => null);
  if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
  return res || new Response('', {status: 504});
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isDoc = req.mode === 'navigate' || req.destination === 'document' ||
                url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  e.respondWith(isDoc ? networkFirst(req) : cacheFirst(req));
});

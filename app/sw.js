const CACHE = 'spain-pocket-__BUILD_ID__';
const BUILD = CACHE.slice('spain-pocket-'.length);
const BASE = new URL('./', self.location).pathname;
const FILES = ['./', './index.html', './styles.css', './app.js', './time.js', './presentation.js', './storage.js', './updates.js', './daily-map.js', './map-data.js', './map-places.js', './vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css', './version.json', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './data/share.json', './data/wishlist.json', './wishlist.js', './world/world.js', './world/geo.js', './world/spain-map.js', './world/city-builder.js', './world/life.js', './world/quiz.js', './tools.js', './sync.js', './zip.js', './memories.js', './memory-ui.js', './search.js', './search-data.js', './finale.js', './finale-ui.js', './recap.js', './recap-video.js', './mp4.js', './audio/recap.aac', './world/trophy.js', './img/recap/madrid.jpg', './img/recap/sevilla.jpg', './img/recap/granada.jpg', './img/recap/barcelona.jpg', './img/recap/night.jpg', './img/recap/trophy.png', './img/recap/chest0.png', './img/recap/chest1.png', './img/recap/p0.png', './img/recap/p0-crown.png', './img/recap/p1.png', './img/recap/p1-crown.png', './img/recap/p2.png', './img/recap/p2-crown.png', './img/recap/p3.png', './img/recap/p3-crown.png', './search-ui.js', './world/memories3d.js', './navigation.js', './lodging-data.js', './place-guide.js', './cp-data.js', './cp.js', './cp-photos.js', './world/kit.js', './world/detail.js', './world/layout.js', './world/models.js', './world/party.js', './world/team.js', './world/nav.js', './world/controls.js', './world/sfx.js', './vendor/three/three.module.min.js'];
const acknowledged = new Set();
self.addEventListener('message', event => {
  if (event.data?.type === 'CLIENT_VERSION' && event.source?.id) acknowledged.add(event.source.id);
});
// Product photos for the CP值達人 list, cached up front so they work in shops without signal.
const CP_IMAGES = ['./img/cp/cp-01.jpg', './img/cp/cp-02.jpg', './img/cp/cp-03.jpg', './img/cp/cp-04.jpg', './img/cp/cp-05.jpg', './img/cp/cp-06.jpg', './img/cp/cp-07.jpg', './img/cp/cp-08.jpg', './img/cp/cp-09.jpg', './img/cp/cp-10.jpg', './img/cp/cp-11.jpg', './img/cp/cp-12.jpg', './img/cp/cp-13.jpg', './img/cp/cp-14.jpg', './img/cp/cp-15.jpg', './img/cp/cp-16.jpg', './img/cp/cp-17.jpg', './img/cp/cp-18.jpg', './img/cp/cp-19.jpg', './img/cp/cp-20.jpg', './img/cp/cp-21.jpg', './img/cp/cp-22.jpg', './img/cp/cp-23.jpg', './img/cp/cp-24.jpg', './img/cp/cp-25.jpg', './img/cp/cp-26.jpg', './img/cp/cp-27.jpg', './img/cp/cp-28.jpg', './img/cp/cp-29.jpg', './img/cp/cp-30.jpg', './img/cp/cp-31.jpg', './img/cp/cp-32.jpg', './img/cp/cp-33.jpg', './img/cp/cp-34.jpg', './img/cp/cp-35.jpg', './img/cp/cp-36.jpg', './img/cp/cp-37.jpg', './img/cp/cp-38.jpg', './img/cp/cp-39.jpg', './img/cp/cp-40.jpg', './img/cp/cp-41.jpg', './img/cp/cp-42.jpg', './img/cp/cp-43.jpg', './img/cp/cp-44.jpg', './img/cp/cp-45.jpg', './img/cp/cp-46.jpg', './img/cp/cp-47.jpg', './img/cp/cp-48.jpg'];
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(cache => cache.addAll(FILES.concat(CP_IMAGES))).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith('spain-pocket-') && key !== CACHE).map(key => caches.delete(key)));
  await self.clients.claim();
  const windows = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
  const clients = windows.filter(client => new URL(client.url).pathname.startsWith(BASE));
  for (const client of clients) client.postMessage({ type:'APP_VERSION', build:BUILD });
  // Legacy clients have no update listener; refresh them once after caching the new shell.
  // Current clients acknowledge and can defer while importing a companion pack.
  await new Promise(resolve => setTimeout(resolve,700));
  // Navigation requests wait for activation to finish, so do not await them here.
  for (const client of clients.filter(client => !acknowledged.has(client.id))) client.navigate(client.url).catch(() => {});
})()));
async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (!response.ok) throw new Error('Server unavailable');
    await (await caches.open(CACHE)).put(request,response.clone());
    return response;
  } catch {
    const cached = await caches.match(request) || (request.mode === 'navigate' ? await caches.match('./index.html') : null);
    if (!cached) return Response.error();
    const headers = new Headers(cached.headers);
    headers.set('X-Spain-Offline','1');
    return new Response(cached.body,{status:cached.status,statusText:cached.statusText,headers});
  }
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE) || url.pathname.includes('/api/')) return;
  if (event.request.mode === 'navigate' || url.pathname.endsWith('/data/share.json') || url.pathname.endsWith('/data/wishlist.json') || url.pathname.endsWith('/version.json')) event.respondWith(networkFirst(event.request));
  else event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});

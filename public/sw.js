const ROOT = new URL('./', self.registration.scope);
const PREFIX = `weiter-${ROOT.pathname}-`;
const CACHE = `${PREFIX}v8`;
const local = (file = '') => new URL(file, ROOT).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([local(), local('icon-192.png'), local('icon-180.png'), local('icon-512.png'), local('icon-maskable-512.png'), local('manifest.webmanifest')])));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request);
        if (response.ok) {const cache = await caches.open(CACHE); await cache.put(local(), response.clone());}
        return response;
      } catch {return await caches.match(local()) || Response.error();}
    })()); return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(event.request); if (cached) return cached;
    const response = await fetch(event.request);
    if (response.ok) {const cache = await caches.open(CACHE); await cache.put(event.request, response.clone());}
    return response;
  })());
});
self.addEventListener('push', event => {
  let payload = {title:'Pause vorbei',body:'Bereit für den nächsten Satz.'};
  try {payload = {...payload, ...event.data.json()};} catch {}
  event.waitUntil(self.registration.showNotification(payload.title, {body:payload.body,icon:local('icon-192.png'),tag:payload.kind==='inactivity'?'weiter-inactivity':'weiter-rest',data:{url:local()}}));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients => {
    const client = clients.find(client => client.url.startsWith(ROOT.href));
    return client ? client.focus() : self.clients.openWindow(local());
  }));
});

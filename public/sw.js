// Service worker do Nucleus: por enquanto só notificações (Web Push). Offline chega nas fases que precisarem.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Nucleus', {
    body: d.corpo || '', tag: d.tag, icon: '/icon/192', badge: '/icon/192', data: { url: d.url || '/' },
  }))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL(e.notification.data.url, self.location.origin).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(janelas => {
    const aberta = janelas.find(j => j.url.startsWith(self.location.origin))
    return aberta ? aberta.navigate(url).then(j => (j || aberta).focus()) : self.clients.openWindow(url)
  }))
})

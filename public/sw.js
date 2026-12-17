// Service worker do Nucleus: notificações (Web Push) e o primeiro offline (fase 3): as Compras (lista de mercado), a Casa e o Início abrem sem internet.
// Páginas: rede primeiro, cópia do aparelho se a rede falhar. Arquivos do app (/_next/static, com nome único por versão): cópia primeiro.
// As marcações feitas sem rede ficam numa fila no aparelho (localStorage) e sobem quando a página volta a ter internet (o Safari não tem Background Sync).
const CACHE = 'nucleus-v1'
// O Diário e as Notas (fase 5) também abrem sem internet; os dados deles vêm do IndexedDB (lib/loja.ts).
const PAGINAS = ['/', '/casa', '/compras', '/diario']

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const nome of await caches.keys()) if (nome !== CACHE) await caches.delete(nome)
  await self.clients.claim()
})()))

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  // ponytail: arquivos de versões antigas acumulam no cache; trocar CACHE (v2) limpa tudo se crescer demais.
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(req).then(c => c || fetch(req).then(r => { if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(x => x.put(req, copia)) } return r })))
    return
  }
  if (req.mode === 'navigate' && PAGINAS.includes(url.pathname)) e.respondWith(pagina(req, url.pathname))
})

async function pagina(req, chave) {
  const cache = await caches.open(CACHE)
  const rede = fetch(req).then(r => { if (r.ok && !r.redirected) cache.put(chave, r.clone()); return r })
  // Rede lenta (sinal ruim no mercado): depois de 4 s, usa a cópia se houver.
  const espera = new Promise(ok => setTimeout(ok, 4000)).then(() => cache.match(chave))
  try {
    const r = await Promise.race([rede, espera])
    return r || await rede
  } catch {
    return (await cache.match(chave)) || new Response('<h1>Sem internet</h1><p>Abra esta página uma vez com internet para ela ficar guardada.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }
}

// Todo push vira um aviso visível (o iPhone corta a inscrição de quem recebe push sem mostrar nada).
// badge: número de pendências no ícone do app (iOS 16.4+, app instalado); 0 apaga o número.
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : {}
  const numero = typeof d.badge === 'number' && self.navigator.setAppBadge
    ? (d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => null) : null
  e.waitUntil(Promise.all([numero, self.registration.showNotification(d.titulo || 'Nucleus', {
    body: d.corpo || '', tag: d.tag, icon: '/icon/192', badge: '/icon/192', data: { url: d.url || '/' },
  })]))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL(e.notification.data.url, self.location.origin).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(janelas => {
    const aberta = janelas.find(j => j.url.startsWith(self.location.origin))
    return aberta ? aberta.navigate(url).then(j => (j || aberta).focus()) : self.clients.openWindow(url)
  }))
})

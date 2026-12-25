// Loaded by the generated service worker. Shows a friend's gift and opens it on tap.
self.addEventListener('push', (event) => {
  let note = {}
  try {
    note = event.data ? event.data.json() : {}
  } catch {
    note = {}
  }
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(note.title || 'هداية', {
        body: note.body || '',
        tag: note.tag,
        icon: '/icon-192.png',
        lang: 'ar',
        dir: 'rtl',
        data: { url: typeof note.url === 'string' && note.url.startsWith('/') ? note.url : '/' },
      }),
      // An open window shows the gift now instead of at its next look.
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => windows.forEach((w) => w.postMessage({ type: 'news' }))),
    ]),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin)
  if (url.origin !== self.location.origin) return
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows[0]
      if (!open) return self.clients.openWindow(url.href)
      await open.focus()
      open.postMessage({ type: 'open', path: url.pathname })
    }),
  )
})

// Versions before 2.7 reload by themselves once a new worker takes over, and they wait for it to do so.
// From 2.7 on the page decides when, and says so by leaving this mark.
self.addEventListener('install', (event) => {
  event.waitUntil(self.caches.has('own-updates').then((own) => (own ? undefined : self.skipWaiting())))
})

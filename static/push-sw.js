// Loaded by the generated service worker. Shows a friend's gift and opens it on tap.
self.addEventListener('push', (event) => {
  let note = {}
  try {
    note = event.data ? event.data.json() : {}
  } catch {
    note = {}
  }
  event.waitUntil(
    self.registration.showNotification(note.title || 'هداية', {
      body: note.body || '',
      tag: note.tag,
      icon: '/icon-192.png',
      lang: 'ar',
      dir: 'rtl',
      data: { url: typeof note.url === 'string' && note.url.startsWith('/') ? note.url : '/' },
    }),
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

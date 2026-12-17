// Shows order notifications, also when the site is closed.
self.addEventListener('push', event => {
  const { title = 'Order update', body = '' } = event.data ? event.data.json() : {}
  event.waitUntil(self.registration.showNotification(title, { body, icon: '/favicon.svg' }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(open => open[0] ? open[0].focus() : self.clients.openWindow('/')))
})

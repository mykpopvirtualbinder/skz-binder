/* My K-pop Binder — service worker (PWA install + Web Push). */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  // Red primero; no cacheamos agresivo para no servir HTML viejo.
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(event.request).then((hit) => hit || Response.error()),
    ),
  );
});

self.addEventListener("push", (event) => {
  let data = {
    title: "My K-pop Binder",
    body: "Tienes un aviso nuevo",
    url: "/me?tab=notices",
    tag: "mkb-notice",
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    }
  } catch {
    try {
      const text = event.data && event.data.text();
      if (text) data.body = text;
    } catch {
      /* ignore */
    }
  }

  event.waitUntil(
    self.registration.showNotification(String(data.title || "My K-pop Binder"), {
      body: String(data.body || ""),
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: String(data.tag || "mkb-notice"),
      data: { url: String(data.url || "/me?tab=notices") },
      renotify: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/me?tab=notices";
  const abs = new URL(target, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate?.(abs);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(abs);
      return undefined;
    }),
  );
});

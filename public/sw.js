/* My K-pop Binder — service worker (PWA install + Web Push + app badge). */

async function syncAppBadge() {
  try {
    if (!("setAppBadge" in self.navigator) || !("clearAppBadge" in self.navigator)) return;
    const notes = await self.registration.getNotifications();
    if (notes.length > 0) await self.navigator.setAppBadge(notes.length);
    else await self.navigator.clearAppBadge();
  } catch {
    /* Badging API no disponible o sin permiso de notificaciones */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      await syncAppBadge();
    })(),
  );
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
    tag: "",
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

  // Tags únicos = varias notificaciones apiladas → burbuja con número.
  const tag = String(data.tag || `mkb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(String(data.title || "My K-pop Binder"), {
        body: String(data.body || ""),
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag,
        data: { url: String(data.url || "/me?tab=notices") },
        renotify: true,
      });
      await syncAppBadge();
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/me?tab=notices";
  const abs = new URL(target, self.location.origin).href;

  event.waitUntil(
    (async () => {
      await syncAppBadge();
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate?.(abs);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(abs);
      return undefined;
    })(),
  );
});

self.addEventListener("notificationclose", (event) => {
  event.waitUntil(syncAppBadge());
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "sync-app-badge") {
    event.waitUntil(syncAppBadge());
  } else if (type === "clear-app-badge") {
    event.waitUntil(
      (async () => {
        try {
          if ("clearAppBadge" in self.navigator) await self.navigator.clearAppBadge();
        } catch {
          /* ignore */
        }
      })(),
    );
  }
});

/* My K-pop Binder — service worker (PWA install + Web Push + app badge). */
/* rev: 2026-12-15-badge-unread */

function badgeApis() {
  const setBadge =
    self.registration.setAppBadge?.bind(self.registration) ||
    self.navigator?.setAppBadge?.bind(self.navigator) ||
    null;
  const clearBadge =
    self.registration.clearAppBadge?.bind(self.registration) ||
    self.navigator?.clearAppBadge?.bind(self.navigator) ||
    null;
  return { setBadge, clearBadge };
}

async function listNotifications() {
  try {
    return await self.registration.getNotifications({ includeTriggered: true });
  } catch {
    try {
      return await self.registration.getNotifications();
    } catch {
      return [];
    }
  }
}

async function closeSystemNotifications() {
  try {
    const notes = await listNotifications();
    await Promise.all(notes.map((note) => note.close()));
  } catch {
    /* ignore */
  }
}

async function setBadgeCount(count) {
  const n = Math.max(0, Math.min(99, Math.floor(Number(count) || 0)));
  try {
    await closeSystemNotifications();
  } catch {
    /* ignore */
  }
  try {
    const { setBadge, clearBadge } = badgeApis();
    if (n > 0 && setBadge) await setBadge(n);
    else if (clearBadge) await clearBadge();
  } catch {
    /* Badging API no disponible */
  }
}

async function syncAppBadge() {
  try {
    const { setBadge, clearBadge } = badgeApis();
    const notes = await listNotifications();
    if (notes.length > 0 && setBadge) await setBadge(Math.min(99, notes.length));
    else if (clearBadge) await clearBadge();
  } catch {
    /* Badging API no disponible o sin permiso de notificaciones */
  }
}

/** Quita bolita y cierra avisos del sistema. */
async function clearBadgeOnForeground() {
  await setBadgeCount(0);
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
      await clearBadgeOnForeground();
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
  if (type === "set-app-badge") {
    event.waitUntil(setBadgeCount(event.data && event.data.count));
  } else if (type === "sync-app-badge") {
    event.waitUntil(syncAppBadge());
  } else if (type === "close-system-notifications") {
    event.waitUntil(closeSystemNotifications());
  } else if (type === "clear-app-badge" || type === "app-visible") {
    event.waitUntil(clearBadgeOnForeground());
  }
});

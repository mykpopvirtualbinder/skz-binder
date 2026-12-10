"use client";

import { supabase } from "@/lib/supabase";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register("/sw.js");
  } catch {
    return null;
  }
}

/** Sincroniza la burbuja del icono PWA con las notificaciones pendientes. */
export async function syncAppBadge(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const reg = await ensureServiceWorker();
    const ready = reg || (await navigator.serviceWorker.ready.catch(() => null));
    if (ready?.active) {
      ready.active.postMessage({ type: "sync-app-badge" });
    }
    if (!("setAppBadge" in navigator) || !("clearAppBadge" in navigator)) return;
    const notes = ready ? await ready.getNotifications() : [];
    if (notes.length > 0) await navigator.setAppBadge(notes.length);
    else await navigator.clearAppBadge();
  } catch {
    /* ignore */
  }
}

export async function clearAppBadge(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const reg = await ensureServiceWorker();
    const ready = reg || (await navigator.serviceWorker.ready.catch(() => null));
    if (ready?.active) ready.active.postMessage({ type: "clear-app-badge" });
    if ("clearAppBadge" in navigator) await navigator.clearAppBadge();
  } catch {
    /* ignore */
  }
}

export function notificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function getPushSubscription(): Promise<PushSubscription | null> {
  const reg = await ensureServiceWorker();
  if (!reg) return null;
  try {
    return (await reg.pushManager.getSubscription()) || null;
  } catch {
    return null;
  }
}

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Pide permiso, suscribe al push manager y guarda en el servidor. */
export async function enableWebPush(): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === "undefined") return { ok: false, error: "unsupported" };
  if (!("Notification" in window) || !("PushManager" in window)) {
    return { ok: false, error: "unsupported" };
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (!publicKey) return { ok: false, error: "missing_vapid" };

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, error: "denied" };

  const reg = await ensureServiceWorker();
  if (!reg) return { ok: false, error: "sw" };

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  }

  const json = sub.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) return { ok: false, error: "keys" };

  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeader()),
    },
    body: JSON.stringify({
      endpoint,
      keys: { p256dh, auth },
      userAgent: navigator.userAgent.slice(0, 240),
    }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: body.error || "server" };
  }
  return { ok: true };
}

export async function disableWebPush(): Promise<{ ok: boolean }> {
  const sub = await getPushSubscription();
  if (sub) {
    try {
      await sub.unsubscribe();
    } catch {
      /* ignore */
    }
  }

  const endpoint = sub?.endpoint;
  if (endpoint) {
    await fetch("/api/push/subscribe", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        ...(await authHeader()),
      },
      body: JSON.stringify({ endpoint }),
    }).catch(() => null);
  }
  await clearAppBadge();
  return { ok: true };
}

/** Avisa a otros usuarios (tras crear notificaciones in-app). */
export async function dispatchWebPush(input: {
  userIds: string[];
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<void> {
  const ids = [...new Set((input.userIds || []).filter(Boolean))].slice(0, 80);
  if (!ids.length || !input.title?.trim() || !input.body?.trim()) return;
  try {
    await fetch("/api/push/dispatch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(await authHeader()),
      },
      body: JSON.stringify({
        userIds: ids,
        title: input.title.slice(0, 80),
        body: input.body.slice(0, 180),
        url: input.url || "/me?tab=notices",
        tag: input.tag,
      }),
    });
  } catch {
    /* no bloquear la UX */
  }
}

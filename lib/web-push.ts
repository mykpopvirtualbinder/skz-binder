import * as webpush from "web-push";
import { createServiceRoleClient } from "@/lib/supabase-admin";

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

type SubRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

function configureVapid(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:info@mykpopbinder.com";
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export function getVapidPublicKey(): string | null {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null;
}

async function deleteGoneSubscription(id: string) {
  try {
    const admin = createServiceRoleClient();
    await admin.from("push_subscriptions").delete().eq("id", id);
  } catch {
    /* ignore */
  }
}

async function sendOne(sub: SubRow, payload: PushPayload): Promise<boolean> {
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || "/me?tab=notices",
        // Tag único por push para apilar avisos y alimentar la burbuja del icono.
        tag: payload.tag || `mkb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }),
      { TTL: 60 * 60 * 12 },
    );
    return true;
  } catch (err: unknown) {
    const status = typeof err === "object" && err && "statusCode" in err ? Number((err as { statusCode?: number }).statusCode) : 0;
    if (status === 404 || status === 410) {
      await deleteGoneSubscription(sub.id);
    }
    return false;
  }
}

/** Envía push a todos los dispositivos de uno o varios usuarios. */
export async function sendWebPushToUsers(
  userIds: string[],
  payload: PushPayload,
): Promise<{ sent: number; failed: number }> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (!unique.length) return { sent: 0, failed: 0 };
  if (!configureVapid()) return { sent: 0, failed: 0 };

  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("user_id", unique);

  if (error || !data?.length) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;
  await Promise.all(
    (data as SubRow[]).map(async (sub) => {
      const ok = await sendOne(sub, payload);
      if (ok) sent += 1;
      else failed += 1;
    }),
  );
  return { sent, failed };
}

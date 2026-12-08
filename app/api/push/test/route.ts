import { NextResponse } from "next/server";
import { userFromBearer } from "@/lib/auth-bearer";
import { sendWebPushToUsers } from "@/lib/web-push";

/** Envía una notificación de prueba al propio usuario. */
export async function POST(req: Request) {
  const user = await userFromBearer(req);
  if (!user) return NextResponse.json({ error: "Authorization required" }, { status: 401 });

  const result = await sendWebPushToUsers([user.id], {
    title: "My K-pop Binder",
    body: "Las notificaciones push están activas ✨",
    url: "/me?tab=notices",
    tag: "mkb-test",
  });

  if (!result.sent) {
    return NextResponse.json(
      { error: "No active subscription", ...result },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, ...result });
}

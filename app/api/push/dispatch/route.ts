import { NextResponse } from "next/server";
import { userFromBearer } from "@/lib/auth-bearer";
import { sendWebPushToUsers } from "@/lib/web-push";

/** Tras crear avisos in-app, el cliente autenticado dispara push a destinatarios. */
export async function POST(req: Request) {
  const user = await userFromBearer(req);
  if (!user) return NextResponse.json({ error: "Authorization required" }, { status: 401 });

  let body: {
    userIds?: string[];
    title?: string;
    body?: string;
    url?: string;
    tag?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const userIds = [...new Set((body.userIds || []).map(String).filter(Boolean))]
    .filter((id) => id !== user.id)
    .slice(0, 80);
  const title = String(body.title || "").trim().slice(0, 80);
  const text = String(body.body || "").trim().slice(0, 180);
  if (!userIds.length || !title || !text) {
    return NextResponse.json({ error: "userIds, title and body required" }, { status: 400 });
  }

  const result = await sendWebPushToUsers(userIds, {
    title,
    body: text,
    url: String(body.url || "/me?tab=notices").slice(0, 300),
    tag: String(body.tag || "mkb-notice").slice(0, 64),
  });

  return NextResponse.json({ ok: true, ...result });
}

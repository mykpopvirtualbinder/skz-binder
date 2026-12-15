import { NextResponse } from "next/server";
import { userFromBearer } from "@/lib/auth-bearer";
import { buildCollectionYearbook } from "@/lib/collection-yearbook";
import { createServiceRoleClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const user = await userFromBearer(req);
  if (!user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const payload = await buildCollectionYearbook(createServiceRoleClient(), user.id);
    return NextResponse.json({ ok: true, ...payload });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "yearbook_failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

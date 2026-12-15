import { NextResponse } from "next/server";
import { userFromBearer } from "@/lib/auth-bearer";
import { buildCollectionRecap } from "@/lib/collection-recap";
import { createServiceRoleClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const user = await userFromBearer(req);
  if (!user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const admin = createServiceRoleClient();
    const { slides, empty, isoCandidates } = await buildCollectionRecap(admin, user.id);
    return NextResponse.json({ ok: true, slides, empty, isoCandidates });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "recap_failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/admin-bearer-auth";
import { refreshItemHolderCounts } from "@/lib/item-holder-counts";
import { createServiceRoleClient } from "@/lib/supabase-admin";

export const maxDuration = 60;
export const runtime = "nodejs";

function allowed(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  if (!allowed(req)) {
    const gate = await requireAdminFromRequest(req);
    if (gate instanceof NextResponse) return gate;
  }
  try {
    const result = await refreshItemHolderCounts(createServiceRoleClient());
    return NextResponse.json({ ok: true, ...result });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "No se pudo refrescar la rareza.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  return GET(req);
}

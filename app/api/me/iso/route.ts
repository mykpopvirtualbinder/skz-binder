import { NextResponse } from "next/server";
import { userFromBearer } from "@/lib/auth-bearer";
import { createServiceRoleClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";

/** Guarda la photocard ISO destacada (cartel WANTED) del usuario. */
export async function PATCH(req: Request) {
  const user = await userFromBearer(req);
  if (!user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { itemId?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const itemId = body.itemId == null || body.itemId === "" ? null : Number(body.itemId);
  if (itemId != null && (!Number.isFinite(itemId) || itemId <= 0)) {
    return NextResponse.json({ error: "invalid_item" }, { status: 400 });
  }

  const admin = createServiceRoleClient();

  if (itemId != null) {
    const { data: item, error: itemErr } = await admin
      .from("items")
      .select("id, image_url")
      .eq("id", itemId)
      .maybeSingle();
    if (itemErr || !item?.image_url) {
      return NextResponse.json({ error: "item_not_found" }, { status: 404 });
    }
  }

  const { error } = await admin.from("profiles").update({ iso_item_id: itemId }).eq("user_id", user.id);
  if (error) {
    const msg = error.message || "update_failed";
    if (/iso_item_id/i.test(msg) || /column/i.test(msg)) {
      return NextResponse.json(
        { error: "migration_required", hint: "Run scripts/add-profiles-iso-item-id.sql" },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  return NextResponse.json({ ok: true, itemId });
}

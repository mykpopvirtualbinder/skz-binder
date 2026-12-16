import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ITEM_SELECT =
  "id, name, image_url, back_image_url, group_id, album_id, type, version, version_name, member";

const MAX_LIMIT = 2000;

/** Public catalog rows for Biblioteca — server-side pagination (avoids browser Supabase crawl stalls). */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const admin = createServiceRoleClient();

    if (url.searchParams.get("meta") === "1") {
      const { count, error } = await admin.from("items").select("id", { count: "exact", head: true });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json(
        { count: count ?? 0 },
        { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" } }
      );
    }

    const from = Math.max(0, Math.floor(Number(url.searchParams.get("from") || 0) || 0));
    const limitRaw = Number(url.searchParams.get("limit") || 1000) || 1000;
    const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limitRaw)));

    const { data, error } = await admin
      .from("items")
      .select(ITEM_SELECT)
      .order("id", { ascending: true })
      .range(from, from + limit - 1);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const rows = data ?? [];
    return NextResponse.json(
      {
        rows,
        from,
        nextFrom: rows.length < limit ? null : from + rows.length,
      },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" } }
    );
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "library catalog error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

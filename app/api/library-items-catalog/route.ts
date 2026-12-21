import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-admin";
import { peekScanCache, setScanCache } from "@/lib/server-catalog-cache";
import { alignLibraryCatalogRows, cleanFolderTreeReady } from "@/lib/clean-folder-align";
import { libraryPageCount, libraryVisibleCount } from "@/lib/library-visible-count";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ITEM_SELECT =
  "id, name, image_url, back_image_url, group_id, album_id, type, version, version_name, member";

const MAX_LIMIT = 2000;
const ALL_CACHE_KEY = "library-items-catalog-all-v3";
const CACHE_HEADERS = process.env.VERCEL
  ? { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=600" }
  : { "Cache-Control": "no-store" };

async function fetchAllItemRows() {
  const cached = peekScanCache<any[]>(ALL_CACHE_KEY, 60_000);
  if (cached) return cached;

  const admin = createServiceRoleClient();
  const PAGE = 1000;
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from("items")
      .select(ITEM_SELECT)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  setScanCache(ALL_CACHE_KEY, rows);
  return rows;
}

async function alignedRows(rows: any[], appendMissing: boolean) {
  if (!cleanFolderTreeReady()) return rows;
  const admin = createServiceRoleClient();
  const albums: { id: number; name: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("albums").select("id, name").range(from, from + 999);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    albums.push(...batch.map((a) => ({ id: Number(a.id), name: String(a.name || "") })));
    if (batch.length < 1000) break;
  }
  const { data: group } = await admin.from("groups").select("id").eq("slug", "stray-kids").limit(1).maybeSingle();
  const groupId = Number(group?.id) || 21;
  return alignLibraryCatalogRows(rows, albums, groupId, { appendMissing });
}

/** Public catalog rows for Biblioteca — server-side (avoids browser Supabase crawl stalls). */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const admin = createServiceRoleClient();

    if (url.searchParams.get("meta") === "1") {
      const rows = await alignedRows(await fetchAllItemRows(), true);
      const photocards = libraryVisibleCount(rows, "photocards");
      const inclusions = libraryVisibleCount(rows, "inclusions");
      return NextResponse.json(
        {
          count: rows.length,
          photocards,
          inclusions,
          photocardsPages: libraryPageCount(photocards),
          inclusionsPages: libraryPageCount(inclusions),
        },
        { headers: CACHE_HEADERS },
      );
    }

    // One response for the whole catalog (~3.5MB). Prefer this from the library client.
    if (url.searchParams.get("all") === "1") {
      const rows = await alignedRows(await fetchAllItemRows(), true);
      return NextResponse.json({ rows, count: rows.length }, { headers: CACHE_HEADERS });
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

    const page = data ?? [];
    const rows = await alignedRows(page, false);
    return NextResponse.json(
      {
        rows,
        from,
        nextFrom: page.length < limit ? null : from + limit,
      },
      { headers: CACHE_HEADERS }
    );
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "library catalog error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { scanFolderTreeCatalog, type FolderTreeCatalog } from "@/lib/folder-tree-catalog";
import { hideRemovedFolders, readCatalogTombstones } from "@/lib/catalog-removal-tombstones";
import { compactFolderKey, mergeFolderTreeCatalogs } from "@/lib/folder-tree-catalog-shared";
import { createServiceRoleClient } from "@/lib/supabase-admin";
import { CATALOG_HTTP_CACHE, peekScanCache, setScanCache } from "@/lib/server-catalog-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readCommitted(cwd: string): FolderTreeCatalog {
  try {
    const p = path.join(cwd, "public", "folder-tree-catalog.json");
    if (!fs.existsSync(p)) return { albums: [] };
    const parsed = JSON.parse(fs.readFileSync(p, "utf8")) as unknown;
    if (parsed && typeof parsed === "object" && Array.isArray((parsed as FolderTreeCatalog).albums)) {
      return parsed as FolderTreeCatalog;
    }
  } catch {
    /* ignore */
  }
  return { albums: [] };
}

function refreshInBackground(cwd: string) {
  queueMicrotask(() => {
    try {
      const committed = readCommitted(cwd);
      const scanned = scanFolderTreeCatalog(cwd);
      const catalog = mergeFolderTreeCatalogs(committed, scanned);
      if (catalog.albums.length > 0) setScanCache("folder-tree-catalog", catalog);
    } catch {
      /* ignore */
    }
  });
}

async function liveAlbumKeys(admin: ReturnType<typeof createServiceRoleClient>) {
  const keys = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("albums").select("name, slug").range(from, from + 999);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    for (const row of batch) {
      const name = compactFolderKey(String(row.name || ""));
      const slug = compactFolderKey(String(row.slug || ""));
      if (name) keys.add(name);
      if (slug) keys.add(slug);
    }
    if (batch.length < 1000) break;
  }
  return keys;
}

async function withoutRemoved(tree: FolderTreeCatalog) {
  try {
    const admin = createServiceRoleClient();
    const stones = await readCatalogTombstones(admin);
    return hideRemovedFolders(tree, stones, await liveAlbumKeys(admin));
  } catch {
    return tree;
  }
}

export async function GET() {
  try {
    const cwd = process.cwd();
    const committed = readCommitted(cwd);
    const cached = peekScanCache<FolderTreeCatalog>("folder-tree-catalog");
    if (cached) {
      const catalog = process.env.VERCEL ? mergeFolderTreeCatalogs(committed, cached) : cached;
      return NextResponse.json(await withoutRemoved(catalog), { headers: { "Cache-Control": CATALOG_HTTP_CACHE } });
    }
    // Local disk has the organized folders. The committed JSON is the production index.
    if (!process.env.VERCEL) {
      const scanned = scanFolderTreeCatalog(cwd);
      const catalog = scanned.albums.length > 0 ? scanned : committed;
      setScanCache("folder-tree-catalog", catalog);
      return NextResponse.json(await withoutRemoved(catalog), { headers: { "Cache-Control": "no-store" } });
    }
    if (committed.albums.length > 0) {
      setScanCache("folder-tree-catalog", committed);
      refreshInBackground(cwd);
      return NextResponse.json(await withoutRemoved(committed), { headers: { "Cache-Control": CATALOG_HTTP_CACHE } });
    }

    const scanned = scanFolderTreeCatalog(cwd);
    const catalog = scanned.albums.length > 0 ? scanned : committed;
    setScanCache("folder-tree-catalog", catalog);
    return NextResponse.json(await withoutRemoved(catalog), { headers: { "Cache-Control": CATALOG_HTTP_CACHE } });
  } catch {
    return NextResponse.json({ albums: [] });
  }
}

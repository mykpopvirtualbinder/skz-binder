import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { isStrayKidsPlaceholderMerchAlbumRow } from "@/lib/collection-filters";
import { merchAlbumIdentityKey, scanMerchAlbumsFromPublicAlbums } from "@/lib/merch-albums-catalog-scan";
import { peekScanCache, setScanCache } from "@/lib/server-catalog-cache";
import { loadStoredAlbumCatalogRows } from "@/lib/stored-merch-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readCommittedCatalog(cwd: string): unknown[] {
  try {
    const p = path.join(cwd, "public", "merch-albums-catalog.json");
    if (!fs.existsSync(p)) return [];
    const raw = fs.readFileSync(p, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function localPublicImageExists(cwd: string, imageUrl: string): boolean {
  const raw = String(imageUrl || "").trim().split("?")[0];
  if (!raw) return false;
  if (/^https?:\/\//i.test(raw)) return !/placehold\.co/i.test(raw);
  if (!raw.startsWith("/")) return false;
  const decoded = raw
    .split("/")
    .map((seg) => {
      if (!seg) return seg;
      try {
        return decodeURIComponent(seg);
      } catch {
        return seg;
      }
    })
    .join("/");
  const abs = path.join(cwd, "public", decoded.replace(/^\/+/, ""));
  if (fs.existsSync(abs)) return true;
  const dir = path.dirname(abs);
  const base = path.basename(abs);
  const stem = base.replace(/\.[^.]+$/, "");
  if (!fs.existsSync(dir)) return false;
  try {
    return fs.readdirSync(dir).some((name) => name.replace(/\.[^.]+$/, "").toLowerCase() === stem.toLowerCase());
  } catch {
    return false;
  }
}

function buildAlbumsCatalog(cwd: string) {
  const scanned = scanMerchAlbumsFromPublicAlbums(cwd);
  const seenIds = new Set(scanned.map((r) => r.id));
  const seenIdentity = new Set(scanned.map((r) => merchAlbumIdentityKey(r)));
  const merged = [...scanned];
  if (scanned.length === 0) {
    for (const row of readCommittedCatalog(cwd)) {
      if (row && typeof row === "object" && "id" in row) {
        const typed = row as (typeof scanned)[number];
        const id = String(typed.id ?? "");
        if (!id || seenIds.has(id)) continue;
        const identity = merchAlbumIdentityKey(typed);
        if (seenIdentity.has(identity)) continue;
        merged.push(typed);
        seenIds.add(id);
        seenIdentity.add(identity);
      }
    }
  }
  return merged.filter(
    (r) =>
      !isStrayKidsPlaceholderMerchAlbumRow(r.group_name, r.album_title) &&
      localPublicImageExists(cwd, String((r as { image_url?: unknown }).image_url ?? "")),
  );
}

export async function GET() {
  try {
    const cwd = process.cwd();
    let disk = peekScanCache<ReturnType<typeof buildAlbumsCatalog>>("merch-albums-disk-v4");
    if (!disk) {
      disk = buildAlbumsCatalog(cwd);
      setScanCache("merch-albums-disk-v4", disk);
    }
    const seenIds = new Set(disk.map((row) => row.id));
    const seenIdentity = new Set(disk.map((row) => merchAlbumIdentityKey(row)));
    const merged = [...disk];
    for (const row of await loadStoredAlbumCatalogRows()) {
      if (seenIds.has(row.id)) continue;
      if (seenIdentity.has(merchAlbumIdentityKey(row))) continue;
      if (isStrayKidsPlaceholderMerchAlbumRow(row.group_name, row.album_title)) continue;
      merged.push(row);
      seenIds.add(row.id);
      seenIdentity.add(merchAlbumIdentityKey(row));
    }
    merged.sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
    return NextResponse.json(merged, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("[merch-albums-catalog]", err);
    return NextResponse.json([]);
  }
}

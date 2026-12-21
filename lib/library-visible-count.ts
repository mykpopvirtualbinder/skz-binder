import { dedupeCatalogTwins } from "@/lib/catalog-twins";
import { itemIsMerchNotPhotocard } from "@/lib/folder-tree-catalog-shared";
import { isMockPcBackPath } from "@/lib/mock-pc-url";

export const LIBRARY_ITEMS_PER_PAGE = 75;

type CatalogRow = {
  id?: number | null;
  image_url?: string | null;
  back_image_url?: string | null;
  album_id?: number | null;
  type?: string | null;
  version?: string | null;
  version_name?: string | null;
  member?: string | null;
};

function isInclusionRow(row: CatalogRow) {
  const typeRaw = String(row.type ?? "").trim().toLowerCase();
  const frontRaw = String(row.image_url ?? "").toLowerCase();
  return typeRaw.startsWith("inclusions") || frontRaw.includes("/inclusions/");
}

/** Cartas que la biblioteca enseña de verdad: sin reversos, merch ni gemelas. */
export function libraryVisibleCount(rows: CatalogRow[], catalog: "photocards" | "inclusions") {
  const mapped = [];
  for (const row of rows) {
    if (String(row.version || "") === "personal") continue;
    const inclusion = isInclusionRow(row);
    if (catalog === "photocards" && inclusion) continue;
    if (catalog === "photocards" && itemIsMerchNotPhotocard(row)) continue;
    if (catalog === "inclusions" && !inclusion) continue;
    if (isMockPcBackPath(row.image_url)) continue;
    const id = Number(row.id);
    if (!Number.isFinite(id)) continue;
    mapped.push({
      id,
      album_id: row.album_id ?? null,
      version: row.version ?? null,
      version_name: row.version_name ?? null,
      member: row.member ?? null,
      image_url: row.image_url ?? null,
      source_image_url: row.image_url ?? null,
      back_image_url: row.back_image_url ?? null,
      type: row.type ?? null,
    });
  }
  return dedupeCatalogTwins(mapped, () => 0).length;
}

export function libraryPageCount(visible: number) {
  return Math.max(1, Math.ceil(Math.max(0, visible) / LIBRARY_ITEMS_PER_PAGE));
}

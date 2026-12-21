import {
  extractCollectionYear,
  isSeasonsGreetings,
  seasonsGreetingsRegionHint,
} from "@/lib/collection-filters";
import { itemLibraryCollectionKind, LIBRARY_COLLECTION_KIND_ORDER } from "@/lib/folder-tree-catalog-shared";

type OrderRow = {
  id: number;
  album_id?: number | null;
  album_name?: string | null;
  version?: string | null;
  member?: string | null;
  type?: string | null;
  image_url?: string | null;
  source_image_url?: string | null;
  catalog_sort_id?: number;
};

type AlbumMeta = { name: string; release_date: string | null };

/** Álbumes de Stray Kids, coreanos y japoneses, de más antiguo a más moderno. */
const STRAY_KIDS_CHRONOLOGY: RegExp[] = [
  /(?:^|[\s/._-])mix[\s._-]*tape(?:[\s.:_-]|$)|^mixtape$/i,
  /i[\s._-]*am[\s._-]*not/i,
  /i[\s._-]*am[\s._-]*who/i,
  /i[\s._-]*am[\s._-]*you/i,
  /cl[eé][\s._-]*1|cl[eé][\s._-]*:[\s._-]*1|mirr?oh/i,
  /yellow[\s._-]*wood|cl[eé][\s._-]*2|cl[eé][\s._-]*:[\s._-]*2/i,
  /levanter|cl[eé][\s._-]*:?[\s._-]*levanter/i,
  /skz[\s._-]*2020|2020[\s._-]*skz/i,
  /^top$/i,
  /go[\s._-]*live/i,
  /in[\s._-]*life/i,
  /all[\s._-]*in/i,
  /noeasy/i,
  /scars?/i,
  /christmas[\s._-]*evel/i,
  /oddinary/i,
  /circus/i,
  /maxident/i,
  /the[\s._-]*sound/i,
  /^5[\s._-]*star$|no\.?\s*5/i,
  /social[\s._-]*path|super[\s._-]*bowl/i,
  /rock[\s._-]*star/i,
  /^ate$/i,
  /giant/i,
  /^hop$/i,
  /hollow/i,
  /karma/i,
  /do[\s._-]*it/i,
  /this[\s._&-]*(?:%26[\s._-]*)?that(?![\s._-]*pop)/i,
];

function pathCollectionTitle(row: OrderRow) {
  const raw = String(row.source_image_url || row.image_url || "");
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    /* keep */
  }
  const sg = path.match(/seasons-greetings\/(?:korean|japanese|taiwanese)\/([^/]+)/i);
  if (sg?.[1]) return sg[1];
  const album = path.match(/(?:albums\/(?:korean|japanese|taiwanese)|(?:korean|japanese|taiwanese)-albums?)\/([^/]+)/i);
  if (album?.[1]) return album[1];
  return "";
}

function albumTitle(row: OrderRow, albumById: Record<number, AlbumMeta>) {
  if (row.album_name) return row.album_name;
  if (row.album_id != null && albumById[row.album_id]?.name) return albumById[row.album_id].name;
  return pathCollectionTitle(row);
}

function chronologyIndex(name: string) {
  const n = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (let i = 0; i < STRAY_KIDS_CHRONOLOGY.length; i++) {
    if (STRAY_KIDS_CHRONOLOGY[i].test(n)) return i;
  }
  return null;
}

function kindRank(row: OrderRow, albumById: Record<number, AlbumMeta>) {
  const kind = itemLibraryCollectionKind({
    type: row.type,
    version: row.version,
    image_url: row.source_image_url || row.image_url,
  });
  if (kind === "albums") {
    const title = albumTitle(row, albumById);
    if (title && isSeasonsGreetings(title) && !/skz[\s._-]*2020/i.test(title)) return 1;
  }
  const index = LIBRARY_COLLECTION_KIND_ORDER.indexOf(kind === "personal" ? "other" : kind);
  return index < 0 ? LIBRARY_COLLECTION_KIND_ORDER.length : index;
}

function fileNumber(url: string | null | undefined) {
  const file = String(url || "").split("/").pop() || "";
  const match = file.match(/^(\d+)/);
  return match ? Number(match[1]) : 9999;
}

export function compareLibraryCatalogOrder(
  a: OrderRow,
  b: OrderRow,
  albumById: Record<number, AlbumMeta>,
) {
  const kind = kindRank(a, albumById) - kindRank(b, albumById);
  if (kind) return kind;

  const aTitle = albumTitle(a, albumById);
  const bTitle = albumTitle(b, albumById);
  const aKind = kindRank(a, albumById);

  if (aKind === 0) {
    const ai = chronologyIndex(aTitle);
    const bi = chronologyIndex(bTitle);
    if (ai != null && bi != null && ai !== bi) return ai - bi;
    if (ai != null && bi == null) return -1;
    if (ai == null && bi != null) return 1;
  }

  if (aKind === 1 || isSeasonsGreetings(aTitle) || isSeasonsGreetings(bTitle)) {
    const ay = extractCollectionYear(aTitle, a.album_id != null ? albumById[a.album_id]?.release_date : null);
    const by = extractCollectionYear(bTitle, b.album_id != null ? albumById[b.album_id]?.release_date : null);
    if (ay != null && by != null && ay !== by) return ay - by;
    if (ay != null && by == null) return -1;
    if (ay == null && by != null) return 1;
    const regionRank = (title: string) => {
      const region = seasonsGreetingsRegionHint(title);
      if (region === "korea") return 0;
      if (region === "japan") return 1;
      if (region === "taiwan") return 2;
      return 3;
    };
    const region = regionRank(aTitle) - regionRank(bTitle);
    if (region) return region;
  }

  const aDate = a.album_id != null ? albumById[a.album_id]?.release_date : null;
  const bDate = b.album_id != null ? albumById[b.album_id]?.release_date : null;
  const da = aDate ? new Date(aDate).getTime() : Number.POSITIVE_INFINITY;
  const db = bDate ? new Date(bDate).getTime() : Number.POSITIVE_INFINITY;
  if (da !== db) return da - db;

  const titleCmp = aTitle.localeCompare(bTitle, "es", { sensitivity: "base", numeric: true });
  if (titleCmp) return titleCmp;

  const versionCmp = String(a.version || "").localeCompare(String(b.version || ""), "es", {
    sensitivity: "base",
    numeric: true,
  });
  if (versionCmp) return versionCmp;

  const fileCmp = fileNumber(a.source_image_url || a.image_url) - fileNumber(b.source_image_url || b.image_url);
  if (fileCmp) return fileCmp;

  const memberCmp = String(a.member || "").localeCompare(String(b.member || ""), "es", { sensitivity: "base" });
  if (memberCmp) return memberCmp;

  return (a.catalog_sort_id ?? a.id) - (b.catalog_sort_id ?? b.id);
}

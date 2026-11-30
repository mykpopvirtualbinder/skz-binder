import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { pathHasLibraryPcsUnderMerch } from "./folder-tree-catalog-shared";
import { merchGoodsCollectionName, merchPathLooksLikeLibraryPhotocard } from "./merch-collection-meta";

export type MerchAlbumCatalogRow = {
  id: string;
  name: string;
  category: string;
  group_name: string;
  image_url: string;
  rarity: string;
  album_title: string;
  album_type: string | null;
  album_version: string;
};

function normalizeAlbumIdentityPart(value: string | null | undefined): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[&]/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Same logical album cover (group + title + packaging + version + region). */
export function merchAlbumIdentityKey(
  r: Pick<MerchAlbumCatalogRow, "group_name" | "album_title" | "album_type" | "album_version" | "image_url">,
): string {
  const p = String(r.image_url || "").toLowerCase();
  let region = "";
  if (/(?:\/|^)(korean|korean-albums)(?:\/|$)/.test(p)) region = "korea";
  else if (/(?:\/|^)(japanese|japanese-albums)(?:\/|$)/.test(p)) region = "japan";
  else if (/(?:\/|^)(taiwan|taiwanese|taiwanese-albums)(?:\/|$)/.test(p)) region = "taiwan";
  const typ = String(r.album_type || "").toLowerCase();
  if (!region) {
    if (/^(korean|korea)(\/|$)/.test(typ)) region = "korea";
    else if (/^(japanese|japan)(\/|$)/.test(typ)) region = "japan";
    else if (/^(taiwan|taiwanese)(\/|$)/.test(typ)) region = "taiwan";
  }
  return [
    normalizeAlbumIdentityPart(r.group_name),
    normalizeAlbumIdentityPart(r.album_title),
    region,
    normalizeAlbumIdentityPart(r.album_type),
    normalizeAlbumIdentityPart(r.album_version),
  ].join("|");
}

const ALBUM_CATEGORY = "Álbumes";

function isAlbumBucket(name: string) {
  return /-albums?$/i.test(name) || /^(korean|japanese|taiwanese|taiwan)$/i.test(name);
}

function isPackagingFolderName(name: string) {
  const n = String(name || "").toLowerCase();
  if (!n) return false;
  if (/^fan-?club$/i.test(n)) return true;
  return /^(accordion|digipack|vinyl|paper-case|jewel-case|postcard|platform|compact|skzoo)$/i.test(n);
}

const ACCORDION_PACKAGING_FOLDERS = new Set([
  "digipack",
  "jewel-case",
  "paper-case",
  "postcard",
  "fan-club",
  "fanclub",
  "compact",
]);

function isPortadasDirName(name: string) {
  const n = String(name || "").trim().toLowerCase();
  if (!n) return false;
  return (
    n === "portadas-album" ||
    n === "portadas album" ||
    n === "portadas de albums" ||
    n === "portadas de album" ||
    n === "album-covers" ||
    /^portadas[- ]+(de[- ]+)?albums?$/.test(n)
  );
}

function isKindFolderName(name: string) {
  const n = String(name || "").trim().toLowerCase();
  return /^(regular|accordion|vinyl|skzoo|platform)$/.test(n);
}

function humanizeSlug(s: string) {
  return s
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(" ");
}

/** Filename is a PC/merch back (`-back-ot8`, `-back-bang-chan`), not a front. */
function isBackFilename(name: string) {
  const base = name.replace(/\.[^.]+$/, "").toLowerCase();
  if (/-front-/.test(base)) return false;
  return /(?:^|[-_ ])back(?:[-_ ]|$)/.test(base);
}

function uuidFromPath(key: string) {
  const hash = createHash("sha256").update(key, "utf8").digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = bytes.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function listImageFronts(dir: string) {
  const files = fs.readdirSync(dir);
  return files
    .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
    .filter((f) => !isBackFilename(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
}

function walkDirs(root: string) {
  const out: string[] = [];
  const stack = [root];
  while (stack.length) {
    const current = stack.pop();
    if (!current) break;
    if (!fs.existsSync(current)) break;
    out.push(current);
    for (const name of fs.readdirSync(current, { withFileTypes: true })) {
      if (name.isDirectory()) stack.push(path.join(current, name.name));
    }
  }
  return out;
}

function buildName(album_title: string, album_type: string, album_version: string) {
  if (album_type) return `${album_title} — ${album_type.replace(/\//g, " · ")} · ${album_version}`;
  return `${album_title} — ${album_version}`;
}

/**
 * Escanea un árbol bajo `rootAbs`.
 * `mapRel` convierte relativo a rootAbs → ruta lógica grupo/región/álbum (ej. stray-kids/korean/5star).
 * `publicDir` es `.../public` para construir image_url con la ruta real en disco.
 */
function scanTree(
  rootAbs: string,
  mapRel: (rel: string) => string,
  publicDir: string,
): MerchAlbumCatalogRow[] {
  const rows: MerchAlbumCatalogRow[] = [];

  function toPublicImageUrl(publicRelFile: string) {
    const relUrl = publicRelFile
      .split("/")
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    return `/${relUrl}`;
  }

  function publicRelFor(dir: string, file: string) {
    return path.relative(publicDir, path.join(dir, file)).replace(/\\/g, "/");
  }

  function pushRow(args: {
    groupName: string;
    albumSlug: string;
    album_type: string | null;
    album_version: string;
    dir: string;
    file: string;
  }) {
    const { groupName, albumSlug, album_type, album_version, dir, file } = args;
    const album_title = humanizeSlug(albumSlug);
    const publicRelFile = publicRelFor(dir, file);
    const id = uuidFromPath(`merch-album:${publicRelFile}`);
    const image_url = toPublicImageUrl(publicRelFile);
    rows.push({
      id,
      name: buildName(album_title, album_type ?? "", album_version),
      category: ALBUM_CATEGORY,
      group_name: groupName,
      image_url,
      rarity: "Común",
      album_title,
      album_type: album_type && String(album_type).trim() ? album_type : null,
      album_version,
    });
  }

  if (!fs.existsSync(rootAbs)) return [];

  const dirs = walkDirs(rootAbs);

  for (const dir of dirs) {
    const rawRel = path.relative(rootAbs, dir).replace(/\\/g, "/");
    if (!rawRel || rawRel === ".") continue;
    const rel = mapRel(rawRel);
    const parts = rel.split("/").filter(Boolean);
    if (parts.length !== 3) continue;
    if (!isAlbumBucket(parts[1]!)) continue;

    const groupName = parts[0]!;
    const albumSlug = parts[2]!;
    const files = listImageFronts(dir);
    for (const f of files) {
      const stem = f.replace(/\.(png|jpe?g|webp)$/i, "");
      pushRow({
        groupName,
        albumSlug,
        album_type: null,
        album_version: humanizeSlug(stem),
        dir,
        file: f,
      });
    }
  }

  for (const dir of dirs) {
    const rawRel = path.relative(rootAbs, dir).replace(/\\/g, "/");
    if (!rawRel || rawRel === ".") continue;
    const rel = mapRel(rawRel);
    const parts = rel.split("/").filter(Boolean);
    if (parts.length < 4) continue;
    if (!isAlbumBucket(parts[1]!)) continue;

    const files = listImageFronts(dir);
    if (files.length === 0) continue;

    const groupName = parts[0]!;
    const albumSlug = parts[2]!;
    const tail = parts.slice(3);

    if (tail.length >= 2) {
      const versionSlug = tail[tail.length - 1]!;
      const middle = tail.slice(0, -1);
      const album_type = middle.join("/");
      const folderVersion = humanizeSlug(versionSlug);
      for (const f of files) {
        const stem = f.replace(/\.(png|jpe?g|webp)$/i, "");
        const album_version = files.length > 1 ? humanizeSlug(stem) : folderVersion;
        pushRow({
          groupName,
          albumSlug,
          album_type,
          album_version,
          dir,
          file: f,
        });
      }
      continue;
    }

    const leaf = tail[0]!;
    if (isPackagingFolderName(leaf)) {
      for (const f of files) {
        const stem = f.replace(/\.(png|jpe?g|webp)$/i, "");
        pushRow({
          groupName,
          albumSlug,
          album_type: leaf,
          album_version: humanizeSlug(stem),
          dir,
          file: f,
        });
      }
    } else {
      for (const f of files) {
        const stem = f.replace(/\.(png|jpe?g|webp)$/i, "");
        const album_version = files.length > 1 ? humanizeSlug(stem) : humanizeSlug(leaf);
        pushRow({
          groupName,
          albumSlug,
          album_type: null,
          album_version,
          dir,
          file: f,
        });
      }
    }
  }

  return rows;
}

/**
 * Árbol actual:
 * `groups/<grupo>/albums/<región>/<álbum>/portadas-album/{regular|accordion|skzoo|vinyl}/…`
 *
 * Legado (grupo):
 * `groups/<grupo>/portadas de albums/<región>/<álbum>/…`
 */
function scanPortadasTreeForAlbum(args: {
  groupName: string;
  albumSlug: string;
  portadasAbs: string;
  publicDir: string;
}): MerchAlbumCatalogRow[] {
  const { groupName, albumSlug, portadasAbs, publicDir } = args;
  const rows: MerchAlbumCatalogRow[] = [];
  if (!fs.existsSync(portadasAbs)) return rows;

  function toPublicImageUrl(publicRelFile: string) {
    const relUrl = publicRelFile
      .split("/")
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    return `/${relUrl}`;
  }

  function pushFromDir(dir: string, album_type: string | null) {
    const files = listImageFronts(dir);
    if (files.length === 0) return;
    for (const file of files) {
      const stem = file.replace(/\.(png|jpe?g|webp)$/i, "");
      const album_version = humanizeSlug(stem);
      const publicRelFile = path.relative(publicDir, path.join(dir, file)).replace(/\\/g, "/");
      const id = uuidFromPath(`merch-album:${publicRelFile}`);
      const album_title = humanizeSlug(albumSlug);
      rows.push({
        id,
        name: buildName(album_title, album_type ?? "", album_version),
        category: ALBUM_CATEGORY,
        group_name: groupName,
        image_url: toPublicImageUrl(publicRelFile),
        rarity: "Común",
        album_title,
        album_type: album_type && String(album_type).trim() ? album_type : null,
        album_version,
      });
    }
  }

  const dirs = walkDirs(portadasAbs);
  for (const dir of dirs) {
    const rel = path.relative(portadasAbs, dir).replace(/\\/g, "/");
    const parts = rel && rel !== "." ? rel.split("/").filter(Boolean) : [];
    const files = listImageFronts(dir);
    if (files.length === 0) continue;

    if (parts.length === 0) {
      pushFromDir(dir, null);
      continue;
    }

    const top = parts[0]!.toLowerCase();
    if (top === "regular") {
      pushFromDir(dir, null);
      continue;
    }
    if (top === "accordion") {
      const nested = parts.slice(1);
      if (nested.length === 0) {
        pushFromDir(dir, "accordion");
        continue;
      }
      const packaging = nested[0]!.toLowerCase();
      const album_type = ACCORDION_PACKAGING_FOLDERS.has(packaging)
        ? packaging === "fanclub"
          ? "fan-club"
          : packaging
        : nested.join("/");
      pushFromDir(dir, album_type);
      continue;
    }
    if (isKindFolderName(top) || isPackagingFolderName(top)) {
      const album_type = top === "fanclub" ? "fan-club" : top;
      pushFromDir(dir, album_type);
      continue;
    }

    pushFromDir(dir, parts.join("/"));
  }

  return rows;
}

function scanAlbumsEmbeddedPortadas(cwd: string, publicDir: string): MerchAlbumCatalogRow[] {
  const groupsRoot = path.join(cwd, "public", "mock-pcs", "groups");
  if (!fs.existsSync(groupsRoot)) return [];
  const rows: MerchAlbumCatalogRow[] = [];

  for (const groupEntry of fs.readdirSync(groupsRoot, { withFileTypes: true })) {
    if (!groupEntry.isDirectory()) continue;
    const albumsRoot = path.join(groupsRoot, groupEntry.name, "albums");
    if (!fs.existsSync(albumsRoot)) continue;

    for (const regionEntry of fs.readdirSync(albumsRoot, { withFileTypes: true })) {
      if (!regionEntry.isDirectory()) continue;
      if (!isAlbumBucket(regionEntry.name)) continue;
      const regionDir = path.join(albumsRoot, regionEntry.name);

      for (const albumEntry of fs.readdirSync(regionDir, { withFileTypes: true })) {
        if (!albumEntry.isDirectory()) continue;
        const albumDir = path.join(regionDir, albumEntry.name);
        let names: string[] = [];
        try {
          names = fs.readdirSync(albumDir);
        } catch {
          continue;
        }
        for (const name of names) {
          if (!isPortadasDirName(name)) continue;
          const portadasAbs = path.join(albumDir, name);
          if (!fs.statSync(portadasAbs).isDirectory()) continue;
          rows.push(
            ...scanPortadasTreeForAlbum({
              groupName: groupEntry.name,
              albumSlug: albumEntry.name,
              portadasAbs,
              publicDir,
            }),
          );
        }
      }
    }
  }

  return rows;
}

function scanMockPcsGroupLevelPortadas(cwd: string, publicDir: string): MerchAlbumCatalogRow[] {
  const groupsRoot = path.join(cwd, "public", "mock-pcs", "groups");
  if (!fs.existsSync(groupsRoot)) return [];
  const rows: MerchAlbumCatalogRow[] = [];
  for (const entry of fs.readdirSync(groupsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    let names: string[] = [];
    try {
      names = fs.readdirSync(path.join(groupsRoot, entry.name));
    } catch {
      continue;
    }
    for (const coversName of names) {
      if (!isPortadasDirName(coversName)) continue;
      const root = path.join(groupsRoot, entry.name, coversName);
      if (!fs.statSync(root).isDirectory()) continue;
      rows.push(
        ...scanTree(
          root,
          (r) => {
            const cleaned = String(r || "").replace(/^other\//i, "");
            return cleaned ? `${entry.name}/${cleaned}` : entry.name;
          },
          publicDir,
        ),
      );
    }
  }
  return rows;
}

/**
 * Escanea álbumes para merch:
 * - `public/mock-pcs/groups/<grupo>/albums/<región>/<álbum>/portadas-album/…`
 * - `public/mock-pcs/groups/<grupo>/portadas de albums/<región>/<álbum>/…` (legado)
 * - `public/albums/<grupo>/korean|japanese|taiwan/<álbum>/…` (legado)
 * - `public/stray-kids/korean/…` si albums está vacío
 */
export function scanMerchAlbumsFromPublicAlbums(cwd: string = process.cwd()): MerchAlbumCatalogRow[] {
  const publicDir = path.join(cwd, "public");
  const fromEmbedded = scanAlbumsEmbeddedPortadas(cwd, publicDir);
  const fromGroupLevel = fromEmbedded.length > 0 ? [] : scanMockPcsGroupLevelPortadas(cwd, publicDir);
  const fromPortadas = fromEmbedded.length > 0 ? fromEmbedded : fromGroupLevel;
  const primary = path.join(cwd, "public", "albums");
  const legacyStrayKids = path.join(cwd, "public", "stray-kids");

  const fromPrimary = fs.existsSync(primary) ? scanTree(primary, (r) => r, publicDir) : [];
  let fromLegacy: MerchAlbumCatalogRow[] = [];
  if (fromPortadas.length === 0 && fromPrimary.length === 0 && fs.existsSync(legacyStrayKids)) {
    fromLegacy = scanTree(legacyStrayKids, (r) => (r ? `stray-kids/${r}` : "stray-kids"), publicDir);
  }

  const preferPublicAlbumsUrl = (url: string) => {
    const raw = String(url || "").trim().split("?")[0];
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw.replace(/\+/g, " "));
    } catch {
      decoded = raw;
    }
    const m = decoded.match(
      /^\/mock-pcs\/groups\/([^/]+)\/albums\/(korean|japanese|taiwanese|taiwan)\/([^/]+)\/portadas-album\/(.*)$/i,
    );
    if (!m) return url;
    const region = m[2].toLowerCase() === "taiwanese" ? "taiwan" : m[2].toLowerCase();
    let rest = m[4] || "";
    if (/^regular\//i.test(rest)) rest = rest.replace(/^regular\//i, "");
    const mapped = `/albums/${m[1]}/${region}/${m[3]}/${rest}`
      .split("/")
      .map((seg) => (seg ? encodeURIComponent(decodeURIComponent(seg)) : ""))
      .join("/");
    const abs = path.join(publicDir, mapped.replace(/^\/+/, "").split("/").map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    }).join("/"));
    return fs.existsSync(abs) ? mapped : url;
  };

  const seen = new Map<string, MerchAlbumCatalogRow>();
  const take = (row: MerchAlbumCatalogRow) => {
    const r = { ...row, image_url: preferPublicAlbumsUrl(row.image_url) };
    const k = merchAlbumIdentityKey(r);
    const prev = seen.get(k);
    if (!prev) {
      seen.set(k, r);
      return;
    }
    const prevPublic = /^\/albums\//i.test(prev.image_url);
    const nextPublic = /^\/albums\//i.test(r.image_url);
    if (nextPublic && !prevPublic) seen.set(k, r);
  };
  for (const r of fromPrimary) take(r);
  for (const r of fromLegacy) take(r);
  for (const r of fromPortadas) take(r);
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
}

export type MerchProductCatalogRow = {
  id: string;
  name: string;
  category: string;
  group_name: string;
  image_url: string;
  rarity: string;
  album_title: string | null;
};

const MERCH_SKIP_DIR = /^(templates|\.ds_store|desktop\.ini)$/i;
const MERCH_LIBRARY_LEAF_DIR = /^(pobs?|inclusions|portadas-album|polaroid-sets?|photocard-sets?|photo-card-sets?)$/i;
const MERCH_BRIDGE_DIR =
  /^(photocards|events|eventos|tours?|japanese-albums|korean-album|japanese-md|albums|others|korean|japanese|taiwanese)$/i;
const MERCH_GOODS_DIR = /^(merch|pop-ups?|popups)$/i;

function merchProductCategory(rel: string, file: string): string {
  const b = `${rel} ${file}`.toLowerCase();
  if (/\bplush|\bpuppy-m|\bskzoo/.test(b) && /plush|doll/.test(b)) return "Peluches";
  if (/t-shirt|hoodie|sleeve|shorts|bandana|\bcap\b|towel|\bshirt\b/.test(b)) return "Ropa";
  if (/\/events?\/|\/eventos\/|\/tour\/|pop[\s_%-]*up/.test(b)) return "Tour Merch";
  return "Accesorios";
}

function merchProductDedupeKey(rel: string): string {
  return rel
    .replace(/\\/g, "/")
    .toLowerCase()
    .replace(/\/albums\/japanese\//g, "/photocards/japanese-albums/")
    .replace(/\/albums\/korean\//g, "/photocards/korean-album/")
    .replace(/\/groups\/([^/]+)\/events\/pop-ups\//g, "/groups/$1/photocards/events/pop-ups/")
    .replace(/\/groups\/([^/]+)\/others\/seasons-greetings\//g, "/groups/$1/photocards/seasons-greetings/")
    .replace(
      /\/events\/tours\/stray-kids-world-tour-run-it-in\/japan\//g,
      "/photocards/events/tour/run-it/stray-kids-world-tour-run-it-in-japan/",
    )
    .replace(
      /\/events\/tours\/stray-kids-world-tour-run-it-in\/seoul\//g,
      "/photocards/events/tour/run-it/stray-kids-world-tour-run-it-in-seoul/",
    )
    .replace(
      /\/photocards\/events\/tour\/run-it\/stray-kids-world-tour-run-it-in-japan\//g,
      "/photocards/events/tours/stray-kids-world-tour-run-it-in/japan/",
    )
    .replace(
      /\/photocards\/events\/tour\/run-it\/stray-kids-world-tour-run-it-in-seoul\//g,
      "/photocards/events/tours/stray-kids-world-tour-run-it-in/seoul/",
    );
}

function merchPublicRelPriority(rel: string): number {
  if (/\/photocards\//i.test(rel)) return 0;
  if (/\/albums\//i.test(rel)) return 1;
  return 2;
}

function isMerchProductRel(rel: string): boolean {
  const n = rel.replace(/\\/g, "/");
  if (/(^|\/)merch(\/|$)/i.test(n)) {
    if (pathHasLibraryPcsUnderMerch(n)) return false;
    return true;
  }
  if (merchPathLooksLikeLibraryPhotocard(n)) return false;
  if (/pop[\s_%-]*ups?/i.test(n)) return true;
  if (/(^|\/)(tours?|tour)(\/|$)/i.test(n)) return true;
  return false;
}

type MerchWalkKind = "open" | "album" | "nested" | "goods";

function walkMerchProductFiles(root: string, acc: string[] = [], kind: MerchWalkKind = "open"): string[] {
  if (!fs.existsSync(root)) return acc;
  let entries: fs.Dirent[] = [];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const ent of entries) {
    if (MERCH_SKIP_DIR.test(ent.name) || /^silvia/i.test(ent.name)) continue;
    const abs = path.join(root, ent.name);
    if (ent.isDirectory()) {
      if (MERCH_LIBRARY_LEAF_DIR.test(ent.name)) continue;
      if (MERCH_GOODS_DIR.test(ent.name) || kind === "goods") {
        walkMerchProductFiles(abs, acc, "goods");
        continue;
      }
      if (kind === "nested") continue;
      if (kind === "album") {
        if (/^(events|eventos|tours?)$/i.test(ent.name)) {
          walkMerchProductFiles(abs, acc, "open");
        } else {
          walkMerchProductFiles(abs, acc, "nested");
        }
        continue;
      }
      walkMerchProductFiles(abs, acc, MERCH_BRIDGE_DIR.test(ent.name) ? "open" : "album");
      continue;
    }
    if (kind !== "goods") continue;
    if (!/\.(png|jpe?g|webp)$/i.test(ent.name)) continue;
    if (isBackFilename(ent.name)) continue;
    if (/captura de pantalla/i.test(ent.name)) continue;
    acc.push(abs);
  }
  return acc;
}

/** Playing cards, album merch, pop-up goods — catálogo de /merch. Polaroid-set y photocard-set van a Library. */
export function scanMerchProductsFromMockPcs(cwd: string = process.cwd()): MerchProductCatalogRow[] {
  const publicDir = path.join(cwd, "public");
  const groupsRoot = path.join(publicDir, "mock-pcs", "groups");
  if (!fs.existsSync(groupsRoot)) return [];
  const rows: MerchProductCatalogRow[] = [];
  const seen = new Set<string>();

  for (const groupEnt of fs.readdirSync(groupsRoot, { withFileTypes: true })) {
    if (!groupEnt.isDirectory() || MERCH_SKIP_DIR.test(groupEnt.name) || /^silvia/i.test(groupEnt.name)) continue;
    const groupName = humanizeSlug(groupEnt.name);
    const files = walkMerchProductFiles(path.join(groupsRoot, groupEnt.name)).sort((a, b) => {
      const ra = path.relative(publicDir, a).replace(/\\/g, "/");
      const rb = path.relative(publicDir, b).replace(/\\/g, "/");
      const pa = merchPublicRelPriority(ra) - merchPublicRelPriority(rb);
      if (pa !== 0) return pa;
      return ra.localeCompare(rb);
    });
    for (const abs of files) {
      const publicRel = path.relative(publicDir, abs).replace(/\\/g, "/");
      if (!isMerchProductRel(publicRel)) continue;
      const dedupe = merchProductDedupeKey(publicRel);
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      const file = path.basename(abs);
      const parent = path.basename(path.dirname(abs));
      const albumGuess = publicRel.split("/").find((s, i, a) => {
        const prev = (a[i - 1] || "").toLowerCase();
        return /^(korean|japanese|taiwanese|korean-album|japanese-albums|taiwanese-albums)$/i.test(prev);
      });
      const image_url = `/${publicRel
        .split("/")
        .filter(Boolean)
        .map((seg) => encodeURIComponent(seg))
        .join("/")}`;
      const collectionName = merchGoodsCollectionName({
        image_url,
        album_title: albumGuess ? humanizeSlug(albumGuess) : null,
      });
      rows.push({
        id: uuidFromPath(`merch-product:${dedupe}`),
        name: humanizeSlug(parent) + " — " + humanizeSlug(file.replace(/\.[^.]+$/, "")),
        category: merchProductCategory(publicRel, file),
        group_name: groupName,
        image_url,
        rarity: "Común",
        album_title: collectionName || (albumGuess ? humanizeSlug(albumGuess) : null),
      });
    }
  }

  return rows.sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
}

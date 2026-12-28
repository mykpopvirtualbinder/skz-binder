import fs from "fs";
import path from "path";
import { memoScan } from "@/lib/server-catalog-cache";

const GROUP = "stray-kids";
const CLEAN_TOPS = ["albums", "events", "others", "inclusions"];
const IMAGE_RE = /\.(png|jpe?g|webp|gif|jfif|jpeg)$/i;

const DROP = new Set([
  "albums",
  "album",
  "photocards",
  "photocard",
  "pobs",
  "pob",
  "inclusions",
  "inclusion",
  "others",
  "otros",
  "events",
  "eventos",
  "korean",
  "japanese",
  "taiwanese",
  "koreanalbum",
  "koreanalbums",
  "japanesealbum",
  "japanesealbums",
  "taiwanesealbum",
  "taiwanesealbums",
  "seasonsgreetings",
  "portadasalbum",
  "japan",
  "korea",
  "tour",
  "tours",
  "meetgreet",
]);

const GENERIC_FOLDER = /^(a|b|c|d|e|regular|set|album|unit|ver|version)$/;

export type CatalogAlbumRef = { id: number; name: string };

export type LibraryCatalogRow = {
  id: number;
  name?: string | null;
  image_url?: string | null;
  back_image_url?: string | null;
  group_id?: number | null;
  album_id?: number | null;
  type?: string | null;
  version?: string | null;
  version_name?: string | null;
  member?: string | null;
};

type CleanIndex = {
  files: string[];
  byKey: Map<string, string[]>;
};

function compact(s: string) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

function sortMembers(file: string) {
  return file.replace(
    /^(\d+-(?:front|back)-)(.+?)(\.[^.]+)$/i,
    (_m, prefix: string, members: string, ext: string) => {
      const parts = members.split("+").map((p) => p.trim()).filter(Boolean);
      if (parts.length < 2) return `${prefix}${members}${ext}`;
      parts.sort((a, b) => a.localeCompare(b));
      return `${prefix}${parts.join("+")}${ext}`;
    },
  );
}

function stemKey(file: string) {
  return compact(sortMembers(file).replace(/\.[^.]+$/, ""));
}

function decodePath(url: string) {
  let p = String(url || "").split("?")[0];
  try {
    p = decodeURIComponent(p);
  } catch {
    /* keep */
  }
  return p.replace(/\\/g, "/");
}

function groupRel(url: string) {
  const p = decodePath(url);
  const marker = `/groups/${GROUP}/`;
  const i = p.toLowerCase().indexOf(marker);
  if (i >= 0) return p.slice(i + marker.length);
  return p.replace(/^\/+/, "");
}

function publicUrl(rel: string) {
  const encoded = rel
    .split("/")
    .map((seg) => encodeURIComponent(seg).replace(/%2B/gi, "+"))
    .join("/");
  return `/mock-pcs/groups/${GROUP}/${encoded}`;
}

function tokensOf(rel: string) {
  const parts = groupRel(rel).split("/").filter(Boolean);
  if (!parts.length) return { dirs: [] as string[], stem: "", file: "", raw: "" };
  const file = parts[parts.length - 1]!;
  const dirs: string[] = [];
  for (const raw of parts.slice(0, -1)) {
    let c = compact(raw);
    if (!c) continue;
    if (c.startsWith("pob") && c !== "pob" && c !== "pobs") c = c.replace(/^pobs?/, "");
    if (!c || DROP.has(c)) continue;
    dirs.push(c);
  }
  return { dirs, stem: stemKey(file), file, raw: groupRel(rel) };
}

function keysOf(rel: string) {
  const { dirs, stem, raw } = tokensOf(rel);
  const keys: string[] = [];
  if (!stem) return keys;
  const joined = dirs.join("/");
  if (joined) keys.push(`full:${joined}::${stem}`);
  if (dirs.length >= 2) keys.push(`ends:${dirs[0]}/${dirs[dirs.length - 1]}::${stem}`);
  if (dirs.length >= 3) {
    keys.push(`tail:${dirs[0]}/${dirs[dirs.length - 2]}/${dirs[dirs.length - 1]}::${stem}`);
  }
  const last = dirs[dirs.length - 1] || "";
  if (last && !GENERIC_FOLDER.test(last) && last.length >= 4) {
    keys.push(`last:${last}::${stem}`);
  }
  const blob = compact(raw);
  if (blob.includes("runit") && last) {
    const venue = blob.includes("japan") ? "japan" : blob.includes("seoul") ? "seoul" : "";
    keys.push(`runit:${venue}/${last}::${stem}`);
    keys.push(`runit:${last}::${stem}`);
  }
  if (blob.includes("skz2020hightouch") || blob.includes("hightouchvenue")) {
    keys.push(`skz2020touch::${stem}`);
  }
  if (blob.includes("highfiveevent") && blob.includes("hitouch")) {
    keys.push(`tophitouch::${stem}`);
  }
  return [...new Set(keys)];
}

function walkClean(dir: string, acc: string[], root: string) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith(".") || name === "templates" || name.startsWith("silvia")) continue;
    const abs = path.join(dir, name);
    const st = fs.statSync(abs);
    if (st.isDirectory()) walkClean(abs, acc, root);
    else if (st.isFile() && IMAGE_RE.test(name) && !/(^|[-_])back([-_.]|$)/i.test(name)) {
      acc.push(path.relative(root, abs).replace(/\\/g, "/"));
    }
  }
}

function groupRoot() {
  return path.join(process.cwd(), "public", "mock-pcs", "groups", GROUP);
}

export function cleanFolderTreeReady() {
  // Production does not ship albums/, events/ or others/. Aligning there would
  // point the library at folders Vercel does not serve.
  if (process.env.VERCEL) return false;
  const root = groupRoot();
  return fs.existsSync(path.join(root, "albums"));
}

function buildIndex(): CleanIndex {
  const root = groupRoot();
  const files: string[] = [];
  for (const top of CLEAN_TOPS) walkClean(path.join(root, top), files, root);
  const byKey = new Map<string, string[]>();
  for (const rel of files) {
    for (const key of keysOf(rel)) {
      const bucket = byKey.get(key);
      if (bucket) {
        if (!bucket.includes(rel)) bucket.push(rel);
      } else byKey.set(key, [rel]);
    }
  }
  return { files, byKey };
}

function getIndex() {
  return memoScan("clean-folder-index-v2", buildIndex, 60_000);
}

function fileExists(rel: string) {
  const abs = path.join(groupRoot(), rel);
  return fs.existsSync(abs) && fs.statSync(abs).isFile();
}

function rewriteCandidates(url: string) {
  const rel = groupRel(url);
  const out: string[] = [];
  const push = (v: string) => {
    const n = v.replace(/\/+/g, "/").replace(/^\/+/, "");
    if (n && !out.includes(n)) out.push(n);
  };
  push(rel);
  push(rel.replace(/^otros\//, "others/"));
  push(rel.replace(/^album\//, "albums/"));
  push(rel.replace(/^eventos\/events\//, "events/"));
  push(rel.replace(/^eventos\//, "events/"));
  push(rel.replace(/^photocards\/seasons-greetings\//, "others/seasons-greetings/"));
  push(
    rel.replace(
      /^photocards\/(korean|japanese|taiwanese)-albums?\/([^/]+)\/inclusions\//,
      "albums/$1/$2/inclusions/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/(korean|japanese|taiwanese)-albums?\/([^/]+)\/inclusions\//,
      "inclusions/$1-album/$2/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/(korean|japanese|taiwanese)-albums?\/([^/]+)\/pobs?\//,
      "albums/$1/$2/pobs/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/(korean|japanese|taiwanese)-albums?\/([^/]+)\/pob-([^/]+)\//,
      "albums/$1/$2/pobs/$3/",
    ),
  );
  push(rel.replace(/\/pob\/online-lottery\//, "/pobs/japan-fan-club-online-lottery/"));
  push(rel.replace(/\/Polaroid-pob\//i, "/pobs/polaroid/"));
  push(
    rel.replace(
      /^photocards\/japanese-md\/2026-force\/photocard-set\//,
      "others/seasons-greetings/japanese/2026-force/pop up force 2026 items/photocard-set/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/korean-album\/christmas-evel\/preorder\//,
      "albums/korean/christmas-evel/photocards/limited/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/korean-album\/mixtape\/pob\//,
      "albums/korean/mixtape/photocards/limited/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/korean-album\/rock-star\/postcard\//,
      "albums/korean/rock-star/photocards/accordion/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/korean-album\/rock-star\/postcard-pob\//,
      "albums/korean/rock-star/photocards/accordion-pob/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/seasons-greetings\/japanese\/2023-s318\/clear-photocard-set\//,
      "others/seasons-greetings/japanese/2023-s318/photocards/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/seasons-greetings\/japanese\/2024-airful-japan\/lenticular-photocard-set\//,
      "others/seasons-greetings/japanese/2024-airful-japan/photocards/",
    ),
  );
  push(
    rel.replace(
      /^eventos\/tour\/run-it\/stray-kids-world-tour-run-it-in-(seoul|japan)\//,
      "events/tours/stray-kids-world-tour-run-it-in/$1/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/events\/tour\/run-it\/stray-kids-world-tour-run-it-in-(seoul|japan)\//,
      "events/tours/stray-kids-world-tour-run-it-in/$1/",
    ),
  );
  push(rel.replace(/^eventos\/pop-ups\/this-&-that-pop-up\//, "events/pop-ups/this-&-that-pop-ups/"));
  push(
    rel.replace(
      /^photocards\/(korean|japanese|taiwanese)-albums?\/([^/]+)\/album\//,
      "albums/$1/$2/photocards/",
    ),
  );
  push(
    rel.replace(
      /^photocards\/(korean|japanese|taiwanese)-albums?\/([^/]+)\//,
      "albums/$1/$2/photocards/",
    ),
  );
  push(rel.replace(/^albums?\/(korean|japanese|taiwanese)\/([^/]+)\/album\//, "albums/$1/$2/photocards/"));
  push(
    rel.replace(
      /^photocards\/korean-album\/in-life\/unit\/008-front-seungmin\.jpeg$/i,
      "albums/korean/in-life/photocards/unit/008-front-seungmin+in.jpeg",
    ),
  );
  push(
    rel.replace(
      /^photocards\/korean-album\/in-life\/unit\/009-front-seungmin\.png$/i,
      "albums/korean/in-life/photocards/unit/009-front-seungmin+in.png",
    ),
  );
  push(
    rel.replace(
      /^photocards\/korean-album\/in-life\/pob\/mecina\/01-front-in\.png$/i,
      "albums/korean/in-life/pobs/mecina/008-front-in.png",
    ),
  );
  push(
    rel.replace(
      /^albums\/korean\/in-life\/pobs\/mecina\/01-front-in\.png$/i,
      "albums/korean/in-life/pobs/mecina/008-front-in.png",
    ),
  );
  push(rel.replace(/^photocards\/events\//, "events/"));
  // SKZ2020 album units were also imported as the high-five event copies.
  const highFive = rel.match(
    /^photocards\/events\/(?:japan\/)?skz2020\/skz2020-high-five-event\/(.+)$/i,
  );
  if (highFive) {
    push(`albums/japanese/skz2020/photocards/${highFive[1]}`);
    push(`albums/japanese/skz2020/photocards/${sortMembers(highFive[1]!)}`);
  }
  const highTouch = rel.match(
    /^photocards\/events\/(?:japan\/)?skz2020\/skz2020-high-touch-venue\/(.+)$/i,
  );
  if (highTouch) push(`events/meet-&-greet/skz2020-high-touch-venue/${highTouch[1]}`);
  push(rel.replace(/\/$/, ""));
  // Folder names on disk sometimes keep a trailing space.
  for (const cand of [...out]) {
    push(cand.replace(/\/(2023-szks-mini-world)\//, "/$1 /"));
    push(cand.replace(/\/photocard-set\//, "/photocards/"));
    push(cand.replace(/\/photo-card-set\//, "/photocards/"));
    push(cand.replace(/\/set\//, "/photocards/"));
    const sgRoot = cand.match(/^(others\/seasons-greetings\/(?:korean|japanese|taiwanese)\/[^/]+)\/([^/]+\.[^.]+)$/);
    if (sgRoot) push(`${sgRoot[1]}/photocards/${sgRoot[2]}`);
    push(
      cand.replace(
        /^photocards\/(korean|japanese|taiwanese)-albums?\/([^/]+)\/pobs?\//,
        "albums/$1/$2/pobs/",
      ),
    );
    push(
      cand.replace(
        /^photocards\/(korean|japanese|taiwanese)-albums?\/([^/]+)\//,
        "albums/$1/$2/photocards/",
      ),
    );
  }
  return out;
}

function hitScore(hit: string, query: string) {
  const q = groupRel(query).toLowerCase();
  const h = hit.toLowerCase();
  let score = 0;
  const qIncl = q.includes("/inclusions/") || q.startsWith("inclusions/");
  const hIncl = h.startsWith("inclusions/") || h.includes("/inclusions/");
  if (qIncl === hIncl) score += 8;
  if (!qIncl && h.startsWith("others/")) score += 4;
  if (!qIncl && h.startsWith("albums/")) score += 4;
  if (!qIncl && h.startsWith("events/")) score += 4;
  if (hIncl && !qIncl) score -= 6;
  const qFile = q.split("/").pop() || "";
  const hFile = h.split("/").pop() || "";
  if (qFile && qFile === hFile) score += 3;
  if (stemKey(qFile) === stemKey(hFile)) score += 2;
  const qDirs = new Set(tokensOf(query).dirs);
  for (const dir of tokensOf(hit).dirs) {
    if (qDirs.has(dir)) score += 3;
  }
  return score;
}

function uniqueHit(index: CleanIndex, relOrUrl: string) {
  for (const cand of rewriteCandidates(relOrUrl)) {
    if (!CLEAN_TOPS.includes(cand.split("/")[0] || "")) continue;
    if (fileExists(cand)) return cand;
    const dir = path.dirname(cand);
    const want = stemKey(path.basename(cand));
    const absDir = path.join(groupRoot(), dir);
    if (!want || !fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) continue;
    const found = fs.readdirSync(absDir).find((name) => IMAGE_RE.test(name) && stemKey(name) === want);
    if (found) return `${dir}/${found}`.replace(/\\/g, "/");
    const parent = path.dirname(absDir);
    const wantDir = compact(path.basename(dir));
    if (!wantDir || !fs.existsSync(parent)) continue;
    const siblings = fs.readdirSync(parent).filter((name) => {
      if (name === path.basename(dir)) return false;
      const key = compact(name);
      return key === wantDir || key === `${wantDir}1`;
    });
    for (const sibling of siblings) {
      const sibDir = path.join(parent, sibling);
      if (!fs.statSync(sibDir).isDirectory()) continue;
      const sibFound = fs.readdirSync(sibDir).find((name) => IMAGE_RE.test(name) && stemKey(name) === want);
      if (sibFound) return `${path.dirname(dir)}/${sibling}/${sibFound}`.replace(/\\/g, "/");
    }
  }
  for (const key of keysOf(relOrUrl)) {
    const hits = index.byKey.get(key) || [];
    if (!hits.length) continue;
    if (hits.length === 1) return hits[0]!;
    const ranked = [...hits].sort((a, b) => hitScore(b, relOrUrl) - hitScore(a, relOrUrl));
    const best = ranked[0]!;
    const second = ranked[1]!;
    if (hitScore(best, relOrUrl) > hitScore(second, relOrUrl)) return best;
  }
  return null;
}

function folderSlugOf(rel: string) {
  const parts = rel.split("/");
  if (parts[0] === "albums") return parts[2] || "";
  if (parts[0] === "events") return parts[2] || "";
  if (parts[0] === "others") return parts[3] || parts[2] || "";
  if (parts[0] === "inclusions") return parts[3] || parts[2] || "";
  return "";
}

function versionOf(rel: string) {
  const parts = rel.split("/");
  if (parts.length < 2) return null;
  const parent = parts[parts.length - 2] || "";
  if (!parent || /^(photocards|pobs|pob|inclusions|album)$/i.test(parent)) return null;
  return parent;
}

function memberOf(rel: string) {
  const file = rel.split("/").pop() || "";
  const m = file.match(/^\d+-front-(.+)\.[^.]+$/i);
  if (!m) return null;
  return m[1]!.replace(/\.[^.]+$/, "");
}

function typeOf(rel: string) {
  if (/\/inclusions\//i.test(rel) || rel.startsWith("inclusions/")) return "inclusions";
  if (/\/pobs?\//i.test(rel)) return "pob";
  return null;
}

function albumIdFor(rel: string, current: number | null | undefined, albums: CatalogAlbumRef[], unsortedIds: Set<number>) {
  const slug = compact(folderSlugOf(rel));
  if (!slug) return current ?? null;
  const eventOrOther = rel.startsWith("events/") || rel.startsWith("others/");
  const matches = albums.filter((a) => {
    const name = compact(a.name);
    if (!name) return false;
    if (name === slug) return true;
    // Album folders can differ by punctuation (5-star / 5star). Event folders
    // must not inherit an album just because the slug contains its name.
    if (eventOrOther) return false;
    return name.includes(slug) || slug.includes(name);
  });
  const preferred = matches.find((a) => !unsortedIds.has(a.id) && !/^unsorted$/i.test(a.name));
  if (current && !unsortedIds.has(current)) {
    const currentName = compact(albums.find((a) => a.id === current)?.name || "");
    if (currentName && currentName === slug) return current;
    if (!eventOrOther && currentName && (currentName.includes(slug) || slug.includes(currentName))) return current;
  }
  if (preferred) return preferred.id;
  if (eventOrOther) return null;
  return current ?? null;
}

function localOnlyId(rel: string) {
  let h = 2166136261;
  for (let i = 0; i < rel.length; i++) {
    h ^= rel.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n = h | 0;
  return n < 0 ? n : -n - 1;
}

function shouldAppend(rel: string) {
  const file = rel.split("/").pop() || "";
  if (/\d{2,3}-front-/i.test(file)) return true;
  if (/\/(photocards|pobs|pob)\//i.test(rel)) return true;
  return false;
}

function backBeside(rel: string) {
  const absDir = path.join(groupRoot(), path.dirname(rel));
  if (!fs.existsSync(absDir)) return null;
  const member = memberOf(rel);
  const names = fs.readdirSync(absDir);
  const backs = names.filter((n) => IMAGE_RE.test(n) && /(^|[-_])back([-_.]|$)/i.test(n));
  const memberBack = member
    ? backs.find((n) => compact(n).includes(compact(member.split("+")[0] || "")))
    : null;
  const ot8 = backs.find((n) => /ot8/i.test(n));
  const pick = memberBack || ot8 || backs[0];
  if (!pick) return null;
  return publicUrl(`${path.dirname(rel)}/${pick}`.replace(/\\/g, "/"));
}

export function alignLibraryCatalogRows(
  rows: LibraryCatalogRow[],
  albums: CatalogAlbumRef[],
  groupId: number,
  opts?: { appendMissing?: boolean },
): LibraryCatalogRow[] {
  if (!cleanFolderTreeReady()) return rows;
  const index = getIndex();
  const unsortedIds = new Set(albums.filter((a) => /^unsorted$/i.test(a.name)).map((a) => a.id));
  const used = new Set<string>();
  const out: LibraryCatalogRow[] = [];

  for (const row of rows) {
    const hit = uniqueHit(index, String(row.image_url || ""));
    if (!hit) {
      out.push(row);
      continue;
    }
    used.add(hit);
    const hitKey = `${compact(folderSlugOf(hit))}::${stemKey(hit.split("/").pop() || "")}::${compact(versionOf(hit) || "")}`;
    used.add(hitKey);
    const nextAlbum = albumIdFor(hit, row.album_id, albums, unsortedIds);
    out.push({
      ...row,
      image_url: publicUrl(hit),
      album_id: nextAlbum,
      version: row.version || versionOf(hit),
      member: row.member || memberOf(hit),
      type: row.type || typeOf(hit),
    });
  }

  if (opts?.appendMissing === false) return out;

  for (const rel of index.files) {
    const relKey = `${compact(folderSlugOf(rel))}::${stemKey(rel.split("/").pop() || "")}::${compact(versionOf(rel) || "")}`;
    if (used.has(rel) || used.has(relKey) || !shouldAppend(rel)) continue;
    // If any DB row already mapped here via a weaker later pass, skip.
    out.push({
      id: localOnlyId(rel),
      name: null,
      image_url: publicUrl(rel),
      back_image_url: backBeside(rel),
      group_id: groupId,
      album_id: albumIdFor(rel, null, albums, unsortedIds),
      type: typeOf(rel),
      version: versionOf(rel),
      version_name: null,
      member: memberOf(rel),
    });
  }

  return out;
}

/** Same physical card imported twice (album folder and pobs folder, or two inclusion scans). */

type TwinRow = {
  id: number;
  album_id?: number | null;
  album_name?: string | null;
  version?: string | null;
  version_name?: string | null;
  member?: string | null;
  image_url?: string | null;
  back_image_url?: string | null;
  /** Raw DB path before resolveMockPcImageUrl — required so URL fixes do not fake-collapse distinct cards. */
  source_image_url?: string | null;
  type?: string | null;
  /** Stable order key: id of the catalog twin used for labels, independent of which id holds stock. */
  catalog_sort_id?: number;
};

function fileStem(imageUrl: string | null | undefined) {
  let path = String(imageUrl || "");
  try {
    path = decodeURIComponent(path);
  } catch {
    /* keep raw */
  }
  const file = path.split("/").pop() || "";
  return file.replace(/\.(apng|png|jpe?g|jfif|pjpeg|webp|gif|bmp|avif|svg|hei[cf])$/i, "");
}

function canonicalTwinFileName(fileName: string) {
  return fileName
    .trim()
    .replace(/\s+(\.[^.]+)$/, "$1")
    .replace(/\+(\.[^.]+)$/, "$1")
    .toLowerCase()
    .replace(/(^|[+-])bangchan(?=[+.]|$)/g, "$1bang-chan")
    .replace(/(^|[+-])leeknow(?=[+.]|$)/g, "$1lee-know")
    .replace(/(^|[+-])chang-bin(?=[+.]|$)/g, "$1changbin")
    .replace(/(^|[+-])seung-min(?=[+.]|$)/g, "$1seungmin")
    .replace(/(^|[+-])hyun-jin(?=[+.]|$)/g, "$1hyunjin");
}

function sortUnitMemberTokens(fileName: string) {
  return fileName.replace(
    /^(\d+-(?:front|back)-)(.+?)(\.[^.]+)$/i,
    (_m, prefix: string, members: string, ext: string) => {
      const parts = members.split("+").map((p) => p.trim()).filter(Boolean);
      if (parts.length < 2) return `${prefix}${members}${ext}`;
      parts.sort((a, b) => a.localeCompare(b));
      return `${prefix}${parts.join("+")}${ext}`;
    },
  );
}

/** I Am You reimported each unit photo with the member names reversed and a new file number. */
function ignoreIAmYouUnitFileNumber(path: string) {
  if (!/^korean-album\/iamyou\/(?:photocards\/)?unit\//.test(path)) return path;
  return path.replace(/\/\d+-(front|back)-/i, "/$1-");
}

function twinSourceUrl(it: TwinRow) {
  return String(it.source_image_url || it.image_url || "");
}

/** Prefer path fingerprint over album_id so albums/ vs photocards/ twins collapse in the UI. */
export function catalogTwinKey(it: TwinRow) {
  // Never fingerprint the post-resolve display URL: resolveMockPcImageUrl can map many DB
  // rows onto one path and then hide ~30% of the library (the "76 pages" bug).
  const url = twinSourceUrl(it).split("?")[0].toLowerCase();
  let path = url;
  try {
    path = decodeURIComponent(url);
  } catch {
    /* keep */
  }
  path = path.replace(/^.*\/mock-pcs\/groups\/[^/]+\//, "");
  path = path
    .replace(/^albums?\/(korean|japanese|taiwanese)\/([^/]+)\/photocards\//, "$1-album/$2/")
    .replace(/^albums?\/(korean|japanese|taiwanese)\/([^/]+)\//, "$1-album/$2/")
    .replace(/^album\/(korean|japanese|taiwanese)\/([^/]+)\//, "$1-album/$2/")
    .replace(/^photocards\/(korean|japanese|taiwanese)-albums?\//, "$1-album/")
    .replace(/^(korean|japanese|taiwanese)-album\/([^/]+)/, (_m, region: string, album: string) => {
      const slug = album.toLowerCase().replace(/[^a-z0-9]+/g, "");
      return `${region}-album/${slug || album}`;
    })
    .replace(/^(?:photocards|others|otros)\//, "")
    .replace(/^eventos\/events\//, "events/")
    .replace(/^eventos\//, "events/")
    .replace(/^events\/events\//, "events/")
    .replace(/\/tour\//g, "/tours/")
    .replace(/\/photocard\//g, "/photocards/")
    .replace(/\/pobs\//g, "/pob/")
    .replace(/\/pob\/(pob-[^/]+)\//g, "/$1/")
    .replace(/\/pob\/([^/]*pob[^/]*)\//g, "/$1/")
    .replace(/(^|\/)(seasons-greetings\/(?:korean|japanese|taiwanese)\/[^/]+)\/photocards\//g, "$1$2/")
    .replace(/\/(?:clear-photocard-set|lenticular-photocard-set)\//g, "/")
    .replace(/\/korean\/2021\/photocard-set\//g, "/korean/2021/")
    .replace(/\/japanese\/2025-your-hero\/photocard-set\//g, "/japanese/2025-your-hero/")
    .replace(/\/korean\/2025-the-street-kids\/set\//g, "/korean/2025-the-street-kids/")
    .replace(/^(korean|japanese|taiwanese)-album\/([^/]+)\/album\//, "$1-album/$2/");

  // Byte-identical reimports of the same SKZ2020 / TOP unit cards under events/.
  path = path.replace(/^events\/(?:japan\/)?skz2020\/skz2020-high-five-event\//, "japanese-album/skz2020/");
  path = path.replace(
    /^(?:events\/(?:meet-?&?-?greet|japan)\/)?skz2020(?:\/skz2020)?-high-touch-venue\//,
    "events/skz2020-high-touch-venue/",
  );
  path = path.replace(/^events\/meet-&-greet\/skz2020-high-touch-venue\//, "events/skz2020-high-touch-venue/");
  path = path.replace(
    /^events\/(?:japan\/)?top\/high-five-event(?:-pc)?-hi-touch(?:-event)?\//,
    "japanese-album/top/high-five-event-hi-touch-event/",
  );
  path = path.replace(
    /^japanese-album\/top\/(?:album\/)?high-five-event-hi-touch-event\//,
    "japanese-album/top/high-five-event-hi-touch-event/",
  );
  path = path.replace(
    /^events\/meet-&-greet\/high-five-event-pc-hi-touch\//,
    "japanese-album/top/high-five-event-hi-touch-event/",
  );

  // Same card stored once as the album benefit and again under pobs/.
  path = path.replace(
    /^japanese-album\/scars\/pob\/fan-club-benefit\//,
    "japanese-album/scars/fan-club-benefit/",
  );

  // Run It Seoul imported under two event folder names.
  path = path.replace(
    /^events\/tours\/run-it\/stray-kids-world-tour-run-it-in-seoul\//,
    "events/tours/stray-kids-world-tour-run-it-in/seoul/",
  );

  // Japanese Season's Greetings copies that differ only by the pob/ folder or the pop-up path.
  path = path.replace(
    /^seasons-greetings\/japanese\/2024-airful-japan\/pob\/lucky-card\//,
    "seasons-greetings/japanese/2024-airful-japan/lucky-card/",
  );
  path = path.replace(
    /^seasons-greetings\/japanese\/2026-force\/pob\/photo-card-fanclub-only\//,
    "seasons-greetings/japanese/2026-force/photo-card-fanclub-only/",
  );
  path = path.replace(
    /^seasons-greetings\/japanese\/2026-force\/pop up force 2026 items\/photocard-set\//,
    "japanese-md/2026-force/photocard-set/",
  );

  // In Life mecina imported In once as 01 and again as 008. The two files are the same scan.
  path = path.replace(
    /^(korean-album\/inlife\/(?:pob\/)?mecina\/)01-front-in\.png$/,
    "$1008-front-in.png",
  );
  // Unit folder copies whose filename dropped I.N., while the image is the Seungmin + I.N. card.
  path = path.replace(
    /^korean-album\/inlife\/unit\/008-front-seungmin\.jpe?g$/,
    "korean-album/inlife/unit/008-front-in+seungmin.jpeg",
  );
  path = path.replace(
    /^korean-album\/inlife\/unit\/009-front-seungmin\.png$/,
    "korean-album/inlife/unit/009-front-in+seungmin.png",
  );

  const slash = path.lastIndexOf("/");
  if (slash >= 0) {
    const file = canonicalTwinFileName(path.slice(slash + 1));
    path = path.slice(0, slash + 1) + sortUnitMemberTokens(file);
    path = ignoreIAmYouUnitFileNumber(path);
  }

  if (path && path.includes("/")) return path;
  return [it.version ?? "", it.member ?? "", fileStem(twinSourceUrl(it)) || it.id].join("|");
}

function isPobRow(it: TwinRow) {
  const url = twinSourceUrl(it);
  return /pob/i.test(String(it.type || "")) || /\/pobs?\//i.test(url) || /\/pob-[^/]+\//i.test(url);
}

function albumLayoutScore(it: TwinRow) {
  const url = twinSourceUrl(it).toLowerCase();
  if (/\/(events|eventos)\//.test(url)) return 0;
  if (
    /\/(korean|japanese|taiwanese)[-_]?albums?\//.test(url) ||
    /\/albums?\/(korean|japanese|taiwanese)\//.test(url)
  ) {
    return 2;
  }
  return 1;
}

function namedAlbumScore(it: TwinRow) {
  const name = String(it.album_name || "").trim();
  if (!name || /^unsorted$/i.test(name)) return 0;
  return 1;
}

function cleanLayoutScore(it: TwinRow) {
  const url = twinSourceUrl(it).toLowerCase();
  if (/\/groups\/[^/]+\/(albums|events|others|inclusions)\//.test(url)) return 2;
  if (/\/groups\/[^/]+\/(photocards|album|eventos|otros)\//.test(url)) return 0;
  return 1;
}

function albumFolderVersionScore(it: TwinRow) {
  const url = twinSourceUrl(it).toLowerCase();
  if (!/\/albums\/.+\/photocards\//.test(url)) return 0;
  const version = String(it.version || "").trim();
  if (!version || /^default$/i.test(version)) return 2;
  if (/event|high-five|high-touch|meet/i.test(version)) return 0;
  return 1;
}

function displayScore(it: TwinRow) {
  const url = twinSourceUrl(it).toLowerCase();
  // These twins include a missing or misnamed file. Show the scan that is actually on disk.
  const existingScan =
    /\/in-life\/(?:pobs|pob)\/mecina\/008-front-in\.png$/.test(url) ||
    /\/in-life\/(?:photocards\/)?unit\/00[89]-front-(?:in\+seungmin|seungmin\+in)\.(?:jpe?g|png)$/.test(url)
      ? 100
      : 0;
  return (
    existingScan +
    cleanLayoutScore(it) * 20 +
    albumFolderVersionScore(it) * 12 +
    namedAlbumScore(it) * 10 +
    albumLayoutScore(it) * 3 +
    (isPobRow(it) ? 1 : 0)
  );
}

function pickBetter(prev: TwinRow, next: TwinRow, stockOf: (id: number) => number) {
  const nextStock = stockOf(next.id);
  const prevStock = stockOf(prev.id);
  if (nextStock !== prevStock) return nextStock > prevStock ? next : prev;
  const nextNamed = namedAlbumScore(next);
  const prevNamed = namedAlbumScore(prev);
  if (nextNamed !== prevNamed) return nextNamed > prevNamed ? next : prev;
  const nextAlbum = albumLayoutScore(next);
  const prevAlbum = albumLayoutScore(prev);
  if (nextAlbum !== prevAlbum) return nextAlbum > prevAlbum ? next : prev;
  const nextPob = isPobRow(next);
  const prevPob = isPobRow(prev);
  if (nextPob !== prevPob) return nextPob ? next : prev;
  return next.id < prev.id ? next : prev;
}

function withDisplayFrom<T extends TwinRow>(keeper: T, display: T): T {
  const catalog_sort_id = display.id;
  if (keeper.id === display.id) return { ...keeper, catalog_sort_id };
  return {
    ...keeper,
    catalog_sort_id,
    album_id: display.album_id ?? keeper.album_id,
    album_name: display.album_name ?? keeper.album_name,
    version: display.version ?? keeper.version,
    version_name: display.version_name ?? keeper.version_name,
    member: display.member ?? keeper.member,
    image_url: display.image_url ?? keeper.image_url,
    source_image_url: display.source_image_url ?? keeper.source_image_url,
    back_image_url: display.back_image_url ?? keeper.back_image_url,
  };
}

/** Keeps one row per file. Prefers stock, then a named album, then album layout, then POB, then lower id.
 *  The kept id stays the stocked row so inventory still matches; labels/images come from the best catalog twin. */
export function dedupeCatalogTwins<T extends TwinRow>(list: T[], stockOf: (id: number) => number): T[] {
  const groups = new Map<string, T[]>();
  for (const it of list) {
    const key = catalogTwinKey(it);
    const bucket = groups.get(key);
    if (bucket) bucket.push(it);
    else groups.set(key, [it]);
  }

  const chosen = new Map<number, T>();
  for (const rows of groups.values()) {
    let keeper = rows[0]!;
    let display = rows[0]!;
    for (let i = 1; i < rows.length; i++) {
      keeper = pickBetter(keeper, rows[i]!, stockOf) as T;
      if (displayScore(rows[i]!) > displayScore(display) || (displayScore(rows[i]!) === displayScore(display) && rows[i]!.id < display.id)) {
        display = rows[i]!;
      }
    }
    chosen.set(keeper.id, withDisplayFrom(keeper, display));
  }

  return list.filter((it) => chosen.has(it.id)).map((it) => chosen.get(it.id)!);
}

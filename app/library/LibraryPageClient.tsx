
"use client";
import Footer from "../components/footer";
import Header from "../components/header";
import AdRailLayout from "../components/AdRailLayout";
import ImageWithExtensionFallback from "../components/ImageWithExtensionFallback";
import { isMockPcBackPath, resolveMockPcBackUrl, resolveMockPcImageUrl } from "@/lib/mock-pc-url";
import { memberIsIn, prettyMemberLabel as formatMemberLabel, queryLooksLikeIn } from "@/lib/member-labels";
import { catalogTwinKey, dedupeCatalogTwins } from "@/lib/catalog-twins";

import { hasComplimentaryAccess } from "@/lib/equipo-vip";
import PhotoPageImport from "../binder/PhotoPageImport";
import { useGlobal } from "../context/GlobalContext";
import { requireLoggedIn } from "@/lib/auth-gate";
import {
  formatCollectionOptionLabel,
  isNonAlbumCollectionTitle,
  collectionOptionDedupeKey,
  formatSeasonsGreetingsLabel,
  isSeasonsGreetings,
  isStrayKidsGroupName,
  sortCollectionEntries,
} from "@/lib/collection-filters";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { avisarFavoritos } from "@/lib/avisos";
import { pingAdminInbox } from "@/lib/ping-admin-inbox";
import { withWtsKoinsMark } from "@/lib/wts-koins-mark";
import { stockStatusRank } from "@/lib/catalog-sort";
import { compareLibraryCatalogOrder } from "@/lib/library-catalog-order";
import { LIBRARY_ITEMS_PER_PAGE } from "@/lib/library-visible-count";
import { deriveAlbumRegionKey } from "@/lib/merch-album-filter-meta";
import BindersShortcut from "../components/BindersShortcut";
import CatalogLoadingFun from "../components/CatalogLoadingFun";
import { supabase } from "@/lib/supabase";
import { findUserItemSlot, type BinderSlotLink } from "@/lib/binder-slot-link";
import { marketRefUsdStorageKey } from "@/lib/market-reference-keys";
import { backdropPointerClose, useOverlayDismiss } from "@/lib/use-overlay-dismiss";
import { getCurrencyOptions } from "./currencyOptions";
import WtsListingModal from "./WtsListingModal";
import WttListingModal from "./WttListingModal";
import ContributeEmptyState from "../components/ContributeEmptyState";
import { ColabContributeStage, ColabFileField, ColabOriginFields, colabFileError, originKindLabel, uploadColabAttachment, withOriginMessage } from "../components/ContributeColabModal";
import {
  compactFolderKey,
  findFolderAlbumByFilterKey,
  folderAlbumFilterKey,
  folderAlbumMatchesTitle,
  folderIsLibraryInclusionsCollection,
  folderIsLibraryPhotocardsCollection,
  folderMatchesLibraryGroup,
  itemIsMerchNotPhotocard,
  itemLibraryCollectionKind,
  folderLibraryCollectionKind,
  LIBRARY_COLLECTION_KIND_ORDER,
  folderVersionMatches,
  mergeVersionLabels,
  type FolderTreeAlbum,
  type FolderTreeCatalog,
  type LibraryCollectionKind,
} from "@/lib/folder-tree-catalog-shared";
import {
  Users,
  Disc3,
  Mic2,
  User,
  RotateCw,
  BookOpen,
  SlidersHorizontal,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Upload,
  Siren,
  Heart,
  X,
  Sparkles,
  Handshake,
  Search,
  Gift,
  Ticket,
  Calendar,
  ZoomIn,
  ZoomOut,
  ArrowUpDown,
  MapPin,
  Info,
} from "lucide-react";
const filterLabelStyle: React.CSSProperties = {
  fontSize: 12,
  color: "var(--library-filter-label)",
  fontWeight: 900,
  display: "flex",
  alignItems: "center",
  gap: 6,
  lineHeight: 1.2,
  flexWrap: "wrap",
};

import {
  CSSProperties,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

type StatusKey = "have" | "wtt" | "wts" | "on_its_way" | "wish";
type StatusCounts = Record<StatusKey, number>;
type PersistStatus = "have" | "wtt" | "wts" | "on_its_way" | "wishlist";
type StatusFilter = "all" | "have" | "wts" | "wtt" | "on_its_way" | "wish";
type ItemRow = {
  id: number;
  name: string | null;
  image_url: string | null;
  /** Original Supabase path; used for twin dedupe (display URL is resolved). */
  source_image_url?: string | null;
  back_image_url: string | null;
  group_id: number | null;
  album_id: number | null;
  type?: string | null;
  version: string | null;
  version_name?: string | null;
  member: string | null;
  isPob?: boolean;
  album_name?: string | null;
  catalog_sort_id?: number;
};

export type LibraryCatalog = "photocards" | "inclusions";

const LibraryCatalogContext = createContext<LibraryCatalog>("photocards");

function useLibraryCatalog() {
  return useContext(LibraryCatalogContext);
}

function formatPcPriceDisplay(val: number | null | undefined): string {
  if (val == null || !Number.isFinite(val)) return "—";
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
}

type UserItemStatusRow = {
  id: number;
  user_id: string;
  item_id: number;
  status: PersistStatus;
  qty: number | null;
  updated_at?: string | null;
  price?: number | null;
  price_koins?: number | null;
};

function mapCatalogItemRows(all: any[], catalog: LibraryCatalog, keepPersonal = false): ItemRow[] {
  const itemsData: ItemRow[] = [];
  for (const r of all as ItemRow[]) {
    if (!keepPersonal && String(r.version || "") === "personal") continue;
    const typeRaw = String(r.type ?? "").trim().toLowerCase();
    const frontRaw = String(r.image_url ?? "").toLowerCase();
    const isInclusion = typeRaw.startsWith("inclusions") || frontRaw.includes("/inclusions/");
    if (catalog === "photocards" && isInclusion) continue;
    if (catalog === "photocards" && itemIsMerchNotPhotocard(r)) continue;
    if (catalog === "inclusions" && !isInclusion) continue;
    if (isMockPcBackPath(r.image_url)) continue;
    const isPob = pobKindFromItem({
      type: r.type,
      image_url: r.image_url,
      version: r.version,
    }) === "pob";
    const rawFront =
      typeof r.image_url === "string" && r.image_url.trim() ? r.image_url.trim() : null;
    const front = rawFront ? resolveMockPcImageUrl(rawFront) : null;
    const back = front
      ? resolveMockPcBackUrl(front, r.back_image_url)
      : typeof r.back_image_url === "string" && r.back_image_url.trim()
        ? resolveMockPcImageUrl(r.back_image_url.trim())
        : null;
    itemsData.push({
      id: Number(r.id),
      name: r.name ?? null,
      image_url: front || null,
      source_image_url: rawFront,
      back_image_url: back || null,
      group_id: Number.isFinite(Number(r.group_id)) ? Number(r.group_id) : null,
      album_id: Number.isFinite(Number(r.album_id)) ? Number(r.album_id) : null,
      version: r.version ?? null,
      version_name: r.version_name ?? null,
      member: r.member ?? null,
      type: r.type ?? null,
      isPob,
    });
  }
  return itemsData;
}

const FOLDER_TREE_CACHE_KEY = "mkb_folder_tree_v2";

type GroupRow = { id: number; name: string | null };
type AlbumRow = { id: number; name: string | null; release_date: string | null };

// Font is loaded globally via @font-face in globals.css — no localFont needed

function emptyCounts(): StatusCounts {
  return { have: 0, wtt: 0, wts: 0, on_its_way: 0, wish: 0 };
}

function persistToCountsKey(s: PersistStatus): StatusKey {
  if (s === "wishlist") return "wish";
  return s;
}

function statusLabelFromPersist(s: PersistStatus) {
  if (s === "have") return "Tengo";
  if (s === "wtt") return "WTT";
  if (s === "wts") return "WTS";
  if (s === "on_its_way") return "On the way";
  return "Wishlist";
}

function statusColorFromPersist(s: PersistStatus) {
  if (s === "on_its_way") return "var(--color-accent)";
  if (s === "wishlist") return "var(--state-warning-border)";
  if (s === "wtt") return "var(--state-success-border)";
  if (s === "wts") return "var(--state-success-border)";
  return "var(--state-success-border)";
}

function totalOwnedQtyFromCounts(counts: StatusCounts) {
  return counts.have + counts.wtt + counts.wts + counts.on_its_way;
}

function formatTooltipLines(counts: StatusCounts, inBinder: number, hideBinder = false) {
  const lines = [
    `Tengo: ${counts.have}`,
    `WTT: ${counts.wtt}`,
    `WTS: ${counts.wts}`,
    `On the way: ${counts.on_its_way}`,
    `Wishlist: ${counts.wish}`,
  ];
  if (!hideBinder) lines.push(`En Binder: ${inBinder}`);
  return lines;
}

function normText(s: string) {
  return (s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
function matchesQuery(it: ItemRow, query: string, extra = "") {
  const tokens = normText(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  // "I.N" / "i.n" / "in" / "jeongin": no usar .includes() (hyunjin, seungmin, changbin contienen "in").
  if (queryLooksLikeIn(query)) {
    return memberIsIn(it.member) || memberIsIn(it.name) || memberIsIn(formatMemberLabel(it.member));
  }

  const hay = normText(
    [
      it.name,
      it.member,
      formatMemberLabel(it.member),
      it.version,
      it.type,
      it.image_url,
      String(it.id),
      extra,
    ]
      .filter(Boolean)
      .join(" "),
  );
  const words = hay.split(/\s+/).filter(Boolean);
  const squish = words.join("");

  return tokens.every((token) => {
    if (token === "in") return memberIsIn(it.member) || memberIsIn(it.name) || words.includes("in");
    return hay.includes(token) || squish.includes(token);
  });
}
function memberSlugSquish(raw: string | null | undefined): string {
  return normText(String(raw ?? "")).replace(/\s+/g, "");
}

/** I.N puede venir como `in`, `jeongin`, `i n` (normText) → mismo slug. */
function memberInCanon(squish: string): string | null {
  if (squish === "in" || squish === "jeongin") return "in";
  return null;
}

function memberSquishCanon(raw: string | null | undefined) {
  const squish = memberSlugSquish(raw);
  if (squish === "chan") return "bangchan";
  if (squish === "jeongin") return "in";
  return squish;
}

function memberMatches(memberRaw: string | null, selected: string | "all") {
  if (selected === "all") return true;
  const mSquish = memberSquishCanon(memberRaw);
  const tSquish = memberSquishCanon(selected);
  if (mSquish && tSquish && mSquish === tSquish) return true;
  const cm = memberInCanon(mSquish);
  const ct = memberInCanon(tSquish);
  if (cm && ct && cm === ct) return true;

  const memberWords = normText(memberRaw ?? "").split(/\s+/).filter(Boolean);
  const targetWords = normText(String(selected)).split(/\s+/).filter(Boolean);
  return targetWords.every((tw) => memberWords.includes(tw));
}
const menuBtnStyle: CSSProperties = {
  background: "transparent",
  border: "none",
  padding: "10px 14px",
  textAlign: "left",
  borderRadius: 10,
  cursor: "pointer",
  fontWeight: 900,
  color: "var(--color-primary)",
  fontSize: 14,
};

const footerColumnTitle: CSSProperties = {
  fontSize: "13px",
  color: "var(--color-primary)",
  fontWeight: 900,
  textTransform: "uppercase",
  marginBottom: "15px",
  display: "block",
};

const footerLinkStyle: CSSProperties = {
  fontSize: "12px",
  color: "var(--text-muted)",
  textDecoration: "none",
  fontWeight: 500,
  marginBottom: "8px",
  display: "block",
};
function unitTypeFromMember(memberRaw: string | null): "single" | "unit" | "ot8" {
  const raw = (memberRaw ?? "").trim();
  if (!raw) return "single";

  const lower = raw.toLowerCase();
  if (/\bot8\b/.test(lower)) return "ot8";
  if (lower.includes("+")) return "unit";
  if (lower.split(/\s+/).length > 1) return "unit";
  return "single";
}

function isPobVersionSlug(version: string | null | undefined): boolean {
  const leaf = String(version || "").trim().split("/").pop() || "";
  return /^pobs?$/i.test(leaf) || /^pob[-_]/i.test(leaf);
}

function pobKindFromItem(it: Pick<ItemRow, "type" | "image_url" | "version" | "isPob">): "regular" | "pob" {
  if (it.isPob) return "pob";
  const typeRaw = String(it.type ?? "").trim().toLowerCase();
  const urlRaw = String(it.image_url ?? "").toLowerCase();
  if (typeRaw.includes("pob")) return "pob";
  if (/(^|\/)pobs?(\/|$)/i.test(urlRaw) || /(^|\/)pob[-_]/i.test(urlRaw)) return "pob";
  if (isPobVersionSlug(it.version)) return "pob";
  return "regular";
}
function toNiceTitle(s: string) {
  const t = (s ?? "").trim();
  if (!t) return "";
  return t
    .split(/\s+/)
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(" ");
}

function prettySlug(s: string | null) {
  const t = (s ?? "").trim();
  if (!t) return "—";
  return toNiceTitle(t.replace(/[-_]+/g, " "));
}

function prettyVersionLabel(s: string | null, pretty?: string | null) {
  const named = String(pretty || "").trim();
  if (named) return named;
  const t = (s ?? "").trim();
  if (!t) return "—";
  return toNiceTitle(t.replace(/[-_]+/g, " "));
}

function memberDisplay(raw: string | null, names: Record<string, string>) {
  const parts = String(raw || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "—";
  return parts.map((part) => names[part.toLowerCase()] || prettyMemberLabel(part)).join(" · ");
}

function prettyMemberLabel(memberRaw: string | null) {
  return formatMemberLabel(memberRaw) || "—";
}

function prettySlugTitle(s: string) {
  const raw = (s ?? "").trim();
  if (!raw) return "—";

  const noNum = raw.replace(/^\d+-/, "");
  const spaced = noNum.replace(/[-_]+/g, " ").trim();

  const noVer = spaced.replace(/\s+ver$/i, "").trim();

  return noVer
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (w.toUpperCase() === w && w.length >= 2) return w;
      return w[0].toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(" ");
}
function prettyAlbumDisplay(s: string | null, regionHint?: FolderTreeAlbum["region"] | null) {
  let raw = (s ?? "").trim();
  if (!raw) return "—";

  try { raw = decodeURIComponent(raw); } catch {}

  if (isSeasonsGreetings(raw)) {
    return formatSeasonsGreetingsLabel(raw, regionHint);
  }

  const spaced = raw.replace(/[-_]+/g, " ").trim();
  const words = spaced.split(/\s+/).filter(Boolean);

  return words
    .map((w) => {
      const m = w.match(/^skz(\d+)?$/i);
      if (m) return `SKZ${m[1] ?? ""}`;

      if (w.toLowerCase() === "ot8") return "OT8";

      return w.length ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w;
    })
    .join(" ");
}

function libraryAlbumDedupeKey(
  album: { name: string; release_date: string | null } | undefined,
): string {
  if (!album) return "";
  return collectionOptionDedupeKey(prettyAlbumDisplay(album.name), album.release_date);
}

function dbAlbumCollectionKind(name: string | null | undefined): Exclude<LibraryCollectionKind, "all"> {
  const raw = String(name || "");
  if (isSeasonsGreetings(raw)) return "seasons-greetings";
  if (isNonAlbumCollectionTitle(raw)) {
    if (/\brun[\s._-]*it\b/i.test(raw)) return "tours";
    if (/pop[\s._-]*ups?/i.test(raw)) return "pop-ups";
    return "events";
  }
  return "albums";
}

function collectionKindLabel(kind: Exclude<LibraryCollectionKind, "all">, t: (key: string, vars?: Record<string, string>) => string): string {
  const keys: Record<Exclude<LibraryCollectionKind, "all">, string> = {
    albums: "library.filters.kind_albums",
    "seasons-greetings": "library.filters.kind_sg",
    tours: "library.filters.kind_tours",
    merch: "library.filters.kind_merch",
    "pop-ups": "library.filters.kind_popups",
    memberships: "library.filters.kind_memberships",
    collabs: "library.filters.kind_collabs",
    events: "library.filters.kind_events",
    other: "library.filters.kind_other",
    personal: "library.filters.kind_personal",
  };
  const fallbacks: Record<Exclude<LibraryCollectionKind, "all">, string> = {
    albums: "Album photocards",
    "seasons-greetings": "Season's Greetings",
    tours: "Tour",
    merch: "Merch",
    "pop-ups": "Pop-ups",
    memberships: "Memberships",
    collabs: "Collabs",
    events: "Eventos",
    other: "Otros",
    personal: "Personalizadas",
  };
  return t(keys[kind]) || fallbacks[kind];
}

function collectionNameFilterLabel(kind: Exclude<LibraryCollectionKind, "all">, t: (key: string, vars?: Record<string, string>) => string): string {
  const keys: Record<Exclude<LibraryCollectionKind, "all">, string> = {
    albums: "library.filters.pick_album",
    "seasons-greetings": "library.filters.pick_sg",
    tours: "library.filters.pick_tour",
    merch: "library.filters.pick_merch",
    "pop-ups": "library.filters.pick_popup",
    memberships: "library.filters.pick_membership",
    collabs: "library.filters.pick_collab",
    events: "library.filters.pick_event",
    other: "library.filters.pick_other",
    personal: "library.filters.pick_personal",
  };
  return t(keys[kind]) || collectionKindLabel(kind, t);
}

function collectionKindForItem(item: ItemRow, albumName: string): Exclude<LibraryCollectionKind, "all"> {
  const fromItem = itemLibraryCollectionKind({
    ...item,
    image_url: item.source_image_url || item.image_url,
  });
  // Path wins for the chip. If the album row was misnamed as SG (skz2020-seasons-greetings)
  // but the file lives in an album folder, show Álbum.
  if (fromItem === "albums") return "albums";
  if (albumName && isSeasonsGreetings(albumName) && fromItem === "other") {
    return dbAlbumCollectionKind(albumName);
  }
  if (fromItem !== "other") return fromItem;
  return dbAlbumCollectionKind(albumName);
}

function collectionChipLabel(kind: Exclude<LibraryCollectionKind, "all">, t: (k: string) => string): string {
  if (kind === "albums") return t("binders.picker.album") || "Álbum";
  return collectionKindLabel(kind, t);
}

function collectionChipIcon(kind: Exclude<LibraryCollectionKind, "all">) {
  const props = { size: 16, strokeWidth: 2.2 };
  if (kind === "tours") return <Ticket {...props} />;
  if (kind === "merch") return <Gift {...props} />;
  if (kind === "seasons-greetings") return <Gift {...props} />;
  if (kind === "pop-ups") return <Sparkles {...props} />;
  if (kind === "memberships") return <Heart {...props} />;
  if (kind === "collabs") return <Handshake {...props} />;
  if (kind === "events") return <Calendar {...props} />;
  if (kind === "other") return <Layers {...props} />;
  return <Disc3 {...props} />;
}

const INSPECT_ZOOM_MIN = 1;
const INSPECT_ZOOM_MAX = 4.5;
const INSPECT_ZOOM_STEP = 0.25;

function clampInspectZoom(z: number) {
  return Math.min(INSPECT_ZOOM_MAX, Math.max(INSPECT_ZOOM_MIN, Math.round(z * 100) / 100));
}

function PcInspectLightbox({
  src,
  rot,
  t,
  onClose,
}: {
  src: string;
  rot: number;
  t: (k: string) => string;
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  useOverlayDismiss(true, onClose);

  const applyZoom = (next: number) => {
    const z = clampInspectZoom(next);
    setZoom(z);
    if (z <= 1) setPan({ x: 0, y: 0 });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("library.modal.inspect") || t("binders.zoom")}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onWheel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        applyZoom(zoom + (e.deltaY < 0 ? INSPECT_ZOOM_STEP : -INSPECT_ZOOM_STEP));
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10050,
        background: "var(--overlay-heavy)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "absolute",
          top: 14,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          alignItems: "center",
          gap: 8,
          zIndex: 2,
          padding: "8px 10px",
          borderRadius: 16,
          background: "var(--bg-card)",
          border: "1px solid var(--color-border)",
          boxShadow: "0 10px 28px color-mix(in srgb, var(--text-main) 18%, transparent)",
        }}
      >
        <span style={{ fontWeight: 900, fontSize: 12, color: "var(--color-primary)", padding: "0 4px" }}>
          {t("binders.zoom")} {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => applyZoom(zoom - INSPECT_ZOOM_STEP)}
          disabled={zoom <= INSPECT_ZOOM_MIN}
          title={t("library.modal.inspect_zoom_out") || "−"}
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            color: "var(--color-primary)",
            cursor: zoom <= INSPECT_ZOOM_MIN ? "not-allowed" : "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: zoom <= INSPECT_ZOOM_MIN ? 0.45 : 1,
          }}
        >
          <ZoomOut size={16} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={() => applyZoom(zoom + INSPECT_ZOOM_STEP)}
          disabled={zoom >= INSPECT_ZOOM_MAX}
          title={t("library.modal.inspect_zoom_in") || "+"}
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            color: "var(--color-primary)",
            cursor: zoom >= INSPECT_ZOOM_MAX ? "not-allowed" : "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: zoom >= INSPECT_ZOOM_MAX ? 0.45 : 1,
          }}
        >
          <ZoomIn size={16} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={() => applyZoom(1)}
          disabled={zoom <= 1 && pan.x === 0 && pan.y === 0}
          style={{
            height: 34,
            padding: "0 10px",
            borderRadius: 10,
            border: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            color: "var(--color-primary)",
            fontWeight: 900,
            fontSize: 11,
            cursor: zoom <= 1 ? "not-allowed" : "pointer",
            opacity: zoom <= 1 ? 0.45 : 1,
          }}
        >
          {t("binders.actions.reset")}
        </button>
        <button
          type="button"
          onClick={onClose}
          title={t("common.close")}
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            color: "var(--color-primary)",
            cursor: "pointer",
            fontWeight: 900,
          }}
        >
          ✕
        </button>
      </div>
      <div
        onClick={(e) => {
          const img = e.currentTarget.querySelector("img");
          if (img) {
            const r = img.getBoundingClientRect();
            const onImage =
              e.clientX >= r.left &&
              e.clientX <= r.right &&
              e.clientY >= r.top &&
              e.clientY <= r.bottom;
            if (onImage) {
              e.stopPropagation();
              return;
            }
          }
          onClose();
        }}
        onPointerDown={(e) => {
          if (zoom <= 1) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPan({
            x: dragRef.current.panX + (e.clientX - dragRef.current.x),
            y: dragRef.current.panY + (e.clientY - dragRef.current.y),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          applyZoom(zoom > 1 ? 1 : 2.25);
        }}
        style={{
          flex: 1,
          width: "100%",
          minHeight: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: zoom > 1 ? "hidden" : "visible",
          cursor: zoom > 1 ? "grab" : "zoom-out",
          borderRadius: 18,
          paddingTop: 56,
        }}
      >
        <ImageWithExtensionFallback
          key={`inspect-${src}`}
          src={src}
          alt=""
          draggable={false}
          style={{
            height: "auto",
            width: "auto",
            maxHeight: "min(82vh, 880px)",
            maxWidth: "min(94vw, 960px)",
            objectFit: "contain",
            borderRadius: 16,
            boxShadow: "0 24px 70px color-mix(in srgb, var(--text-main) 35%, transparent)",
            transform: `translate(${pan.x}px, ${pan.y}px) rotate(${rot}deg) scale(${zoom})`,
            transformOrigin: "center center",
            transition: "transform 120ms ease",
            userSelect: "none",
            pointerEvents: "none",
          }}
        />
      </div>
    </div>
  );
}

function MetaRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div
      className="library-item-modal-chip"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        minWidth: 0,
        padding: "6px 10px",
        borderRadius: 14,
        background: "var(--bg-card)",
        border: "1px solid var(--color-border)",
      }}
    >
      <span
        style={{
          width: 22,
          height: 22,
          flex: "0 0 auto",
          borderRadius: 10,
          border: "1px solid var(--state-disabled-border)",
          background: "linear-gradient(180deg, var(--bg-card), var(--bg-soft))",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--text-muted)",
        }}
      >
        {icon}
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: "var(--text-muted)", lineHeight: 1.15 }}>{label}</div>
        <div
          style={{
            fontSize: 13,
            fontWeight: 950,
            color: "var(--text-main)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            maxWidth: 168,
          }}
        >
          {value || "—"}
        </div>
      </div>
    </div>
  );
}
function InfoLine({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, width: "100%" }}>
      <span
        style={{
          width: 22,
          height: 22,
          borderRadius: 10,
          border: "1px solid var(--state-disabled-border)",
          background: "linear-gradient(180deg, var(--bg-card), var(--bg-soft))",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          color: "var(--text-muted)", // iconos mismo tono
        }}
      >
        {icon}
      </span>

      <span
        style={{
          fontSize: 11,
          fontWeight: 900,
          color: "var(--text-main)",
          textAlign: "left",
          lineHeight: 1.25,
          wordBreak: "break-word",
          flex: 1,
        }}
      >
        {text || "—"}
      </span>
    </div>
  );
}
/** Tooltip flotante */
function StockTooltip({ title = "Mini resumen ✨", lines, t }: { title?: string; lines: string[]; t: (k: string) => string }) {
  if (!lines || lines.length === 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        bottom: -8,
        transform: "translate(-50%, 100%)",
        width: 240,
        background: "var(--bg-card)",
        border: "1px solid var(--state-disabled-border)",
        borderRadius: 14,
        padding: "10px 12px",
        boxShadow: "0 10px 28px var(--overlay-faint)",
        fontSize: 12,
        color: "var(--text-main)",
        zIndex: 50,
        pointerEvents: "none",
      }}
    >
      <div style={{ fontWeight: 900, marginBottom: 6 }}>{t('library.mini_resumen')}</div>
      <div style={{ lineHeight: 1.35, color: "var(--text-main)" }}>
        {lines.map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
    </div>
  );
}

function stockDraftFromCounts(counts: StatusCounts): Record<PersistStatus, number> {
  return {
    have: counts.have ?? 0,
    wtt: counts.wtt ?? 0,
    wts: counts.wts ?? 0,
    on_its_way: counts.on_its_way ?? 0,
    wishlist: counts.wish ?? 0,
  };
}

function applyStockDelta(prev: Record<PersistStatus, number>, s: PersistStatus, delta: number): Record<PersistStatus, number> {
  const currentVal = prev[s] ?? 0;
  const nextVal = Math.max(0, currentVal + delta);
  const next = { ...prev, [s]: nextVal };
  if (s !== "wishlist" && nextVal > 0) next.wishlist = 0;
  if (s === "wishlist" && nextVal > 0) {
    next.have = 0;
    next.wtt = 0;
    next.wts = 0;
    next.on_its_way = 0;
  }
  return next;
}

function stockStatusLabel(s: PersistStatus, t: (k: string) => string): string {
  if (s === "have") return t("library.status_have");
  if (s === "on_its_way") return t("library.status_otw");
  if (s === "wishlist") return t("library.status_wish");
  return s.toUpperCase();
}

function StockQtyRows({
  draft,
  disabled,
  onDelta,
  t,
}: {
  draft: Record<PersistStatus, number>;
  disabled?: boolean;
  onDelta: (s: PersistStatus, delta: number) => void;
  t: (k: string) => string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {(["have", "wtt", "wts", "on_its_way", "wishlist"] as PersistStatus[]).map((s) => (
        <div key={s} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 900, color: "var(--library-stock-row-label-fg)" }}>
            {stockStatusLabel(s, t)}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onDelta(s, -1)}
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                border: "1px solid var(--library-stock-step-minus-border)",
                background: "var(--library-stock-step-minus-bg)",
                color: "var(--library-stock-step-minus-fg)",
                fontWeight: 900,
                cursor: disabled ? "not-allowed" : "pointer",
                opacity: disabled ? 0.55 : 1,
              }}
            >
              -
            </button>
            <span style={{ minWidth: 25, textAlign: "center", fontWeight: 950, fontSize: 14, color: "var(--library-stock-qty-fg)" }}>{draft[s]}</span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onDelta(s, 1)}
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                border: "1px solid var(--library-stock-step-minus-border)",
                background: "var(--library-stock-step-minus-bg)",
                color: "var(--library-stock-step-minus-fg)",
                fontWeight: 900,
                cursor: disabled ? "not-allowed" : "pointer",
                opacity: disabled ? 0.55 : 1,
              }}
            >
              +
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Stock dropdown
 */
function StockDropdown({
  counts,
  disabled,
  onCommit,
  markTour,
  t,
}: {
  counts: StatusCounts;
  disabled?: boolean;
  onCommit: (next: Record<PersistStatus, number>) => Promise<void>;
  markTour?: boolean;
  t: (k: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [openToLeft, setOpenToLeft] = useState(false);
  const [draft, setDraft] = useState<Record<PersistStatus, number>>(() => stockDraftFromCounts(counts));

  useEffect(() => {
    if (!open) setDraft(stockDraftFromCounts(counts));
  }, [counts, open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const total = (draft.have || 0) + (draft.wtt || 0) + (draft.wts || 0) + (draft.on_its_way || 0);

  const toggleOpen = () => {
    if (!open) {
      const rect = boxRef.current?.getBoundingClientRect();
      if (rect) {
        const dropdownWidth = 280;
        const gutter = 8;
        const overflowsRight = rect.left + dropdownWidth > window.innerWidth - gutter;
        setOpenToLeft(overflowsRight);
      }
    }
    setOpen((v) => !v);
  };

  return (
    <div ref={boxRef} style={{ position: "relative", width: "100%" }}>
      <button
        type="button"
        data-tour={markTour ? "lib-card-stock" : undefined}
        disabled={disabled}
        onClick={toggleOpen}
        style={{
          width: "100%", height: 38, display: "flex", alignItems: "center", gap: 10,
          padding: "0 12px", borderRadius: 12, border: "1px solid var(--color-border)",
          background: "var(--bg-card)", cursor: "pointer", fontSize: 13, fontWeight: 950, color: "var(--library-stock-trigger-fg)"
        }}
      >
        <span>{t('library.stock_title')}</span>
        <span style={{ color: "var(--text-main)", background: "var(--bg-soft)", padding: "2px 8px", borderRadius: 8 }}>{total}</span>
        <span style={{ marginLeft: "auto" }}>{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div data-tour={markTour ? "lib-stock-panel" : undefined} style={{
          position: "absolute", top: "calc(100% + 8px)", left: openToLeft ? "auto" : 0, right: openToLeft ? 0 : "auto", zIndex: 1000,
          width: 280, background: "var(--bg-card)", border: "1px solid var(--color-border)",
          borderRadius: 20, padding: 16, boxShadow: "0 15px 40px color-mix(in srgb, var(--color-primary) 18%, transparent)"
        }}>
          <StockQtyRows draft={draft} disabled={disabled} onDelta={(s, d) => setDraft((prev) => applyStockDelta(prev, s, d))} t={t} />
          <div style={{ marginTop: 18, display: "flex", gap: 10 }}>
            <button type="button" onClick={() => setOpen(false)} style={{ flex: 1, padding: "10px", borderRadius: 12, border: "1px solid var(--library-stock-cancel-border)", background: "var(--library-stock-cancel-bg)", color: "var(--library-stock-cancel-fg)", fontWeight: 900, cursor: "pointer" }}>{t('common.cancel')}</button>
            <button type="button" onClick={async () => { await onCommit(draft); setOpen(false); }} style={{ flex: 1, padding: "10px", borderRadius: 12, border: "none", background: "var(--library-stock-save-bg)", color: "var(--library-stock-save-fg)", fontWeight: 900, cursor: "pointer" }}>{t('common.save')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function PinBadge({ t }: { t: (k: string) => string }) {
  return (
    <span
      title={t('library.card.info_tooltip')}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 26, // Un poquito más grande para que respire bien
        height: 26,
        borderRadius: 999,
        border: "1px solid var(--color-border)", // Borde rosa
        background: "var(--bg-soft)", // Fondo rosa pastel
        color: "var(--color-primary)", // Tono morado
        boxShadow: "0 2px 8px color-mix(in srgb, var(--color-primary) 20%, transparent)", // Sombra rosada a juego
        fontSize: 14,
        zIndex: 10,
      }}
    >
      📍
    </span>
  );
}

/**
 * Card estilo “slot”
 */
function LibraryItemCard({
  item,
  counts,
  inBinder,
  face,
  groupName,
  albumName,
  showInfo,
  onToggleInfo,
  onToggleFace,
  onCommitStock,
  onOpen,
  disableEdits,
  hideBinder,
  markTour,
  eagerImages,
  selectMode,
  selected,
  onToggleSelected,
  onQuickHave,
  removalNote,
  onMakePersonal,
  converting,
  stockLocked,
  lockNote,
  memberNames,
  t,
}: {
  item: ItemRow;
  counts: StatusCounts;
  inBinder: number;
  face: "front" | "back";
  groupName: string;
  albumName: string;
  showInfo: boolean;
  onToggleInfo: () => void;
  onToggleFace: () => void;
  onCommitStock: (next: Record<PersistStatus, number>) => Promise<void>;
  onOpen: () => void;
  disableEdits?: boolean;
  hideBinder?: boolean;
  markTour?: boolean;
  /** Visible page: start fetching images immediately (do not wait for full catalog). */
  eagerImages?: boolean;
  selectMode?: boolean;
  selected?: boolean;
  onToggleSelected?: () => void;
  onQuickHave?: () => void;
  removalNote?: string;
  onMakePersonal?: () => void;
  converting?: boolean;
  stockLocked?: boolean;
  lockNote?: string;
  memberNames?: Record<string, string>;
  t: (k: string) => string;
}) {
 
  const [hover, setHover] = useState(false);
  const [lockInfoOpen, setLockInfoOpen] = useState(false);
  const total = totalOwnedQtyFromCounts(counts);
  const available = total > 0 ? 1 : 0;
  const tooltipLines = formatTooltipLines(counts, inBinder, hideBinder);
  const prettyGroup = prettySlug(groupName);
  const prettyAlbum = prettyAlbumDisplay(albumName);
  const prettyVersion = prettyVersionLabel(item.version, item.version_name);
  const prettyMember = memberDisplay(item.member, memberNames || {});

  const DEFAULT_BACK_URL = "/mock-pcs/groups/default-back.png";

 const imgUrl =
  face === "front"
    ? item.image_url
    : (item.back_image_url ?? DEFAULT_BACK_URL);

  const ownedTotal = totalOwnedQtyFromCounts(counts);
  const frameColor =
    counts.on_its_way > 0
      ? statusColorFromPersist("on_its_way")
      : counts.wish > 0 && ownedTotal === 0
      ? statusColorFromPersist("wishlist")
      : "var(--state-disabled-border)";

  return (
<div
  style={{ width: showInfo ? 140 : 120, transition: "width 0.2s ease", position: "relative", opacity: stockLocked ? 0.62 : 1 }}
>      <div
        data-tour={markTour ? "lib-card" : undefined}
        onClick={() => {
          if (selectMode) onToggleSelected?.();
          else onOpen();
        }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      
  style={{
    width: "100%",
    height: showInfo ? "auto" : 190,
    minHeight: 190,
          borderRadius: 14,
          border: `2px solid ${frameColor}`,
          background: "var(--bg-card)",
          position: "relative",
          overflow: "hidden",
          boxShadow:
            frameColor !== "var(--state-disabled-border)"
              ? `0 0 0 2px ${frameColor}, 0 8px 24px color-mix(in srgb, var(--text-main) 6%, transparent)`
              : "0 8px 24px color-mix(in srgb, var(--text-main) 6%, transparent)",
          outline: selectMode && selected ? "3px solid var(--color-primary)" : undefined,
          outlineOffset: selectMode && selected ? -3 : undefined,
        }}
      >
        {!disableEdits && !showInfo && (selectMode ? (
          <button
            type="button"
            aria-pressed={selected}
            onClick={(event) => {
              event.stopPropagation();
              onToggleSelected?.();
            }}
            style={{ position: "absolute", top: 6, left: 6, zIndex: 6, width: 26, height: 26, borderRadius: 999, border: "2px solid var(--color-primary)", background: selected ? "var(--color-primary)" : "var(--bg-card)", color: "#111", fontWeight: 900, cursor: "pointer" }}
          >
            {selected ? "✓" : ""}
          </button>
        ) : stockLocked ? (
          <button
            type="button"
            aria-label={t("library.removal_locked_info")}
            title={t("library.removal_locked_info")}
            onClick={(event) => {
              event.stopPropagation();
              setLockInfoOpen((open) => !open);
            }}
            style={{ position: "absolute", top: 6, left: 6, zIndex: 6, width: 26, height: 26, borderRadius: 999, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", fontWeight: 900, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
          >
            <Info size={14} />
          </button>
        ) : (
          <button
            type="button"
            aria-label={t("library.quick_have")}
            title={t("library.quick_have")}
            onClick={(event) => {
              event.stopPropagation();
              onQuickHave?.();
            }}
            style={{ position: "absolute", top: 6, left: 6, zIndex: 6, width: 26, height: 26, borderRadius: 999, border: "none", background: "var(--color-primary)", color: "#111", fontWeight: 900, cursor: "pointer", lineHeight: 1 }}
          >
            +
          </button>
        ))}
 {showInfo ? (
  <div
    data-info-panel="1"
    style={{
      width: "100%",
      height: "100%",
      padding: 12,
      overflowY: "auto",
      background: "linear-gradient(180deg, var(--bg-card), var(--bg-soft))",
      display: "flex",
      flexDirection: "column",
      gap: 10,
    }}
  >
    <InfoLine icon={<Users size={16} strokeWidth={2.4} />} text={prettyGroup} />
    <InfoLine icon={<Disc3 size={16} strokeWidth={2.4} />} text={prettyAlbum} />
    <InfoLine
      icon={<Mic2 size={16} strokeWidth={2.8} />}   // 👈 el micro “engorda” para no verse más pequeño
      text={prettyVersion}
    />
    <InfoLine icon={<User size={16} strokeWidth={2.4} />} text={prettyMember} />

    <div style={{ height: 1, background: "var(--color-border)", marginTop: 2 }} />

    <div style={{ fontSize: 11, color: "var(--text-main)", lineHeight: 1.55, textAlign: "left" }}>
      {t("binders.statuses.have")}: <b>{counts.have}</b>
      <br />
      WTT: <b>{counts.wtt}</b>
      <br />
      WTS: <b>{counts.wts}</b>
      <br />
      On the way: <b>{counts.on_its_way}</b>
      <br />
      Wishlist: <b>{counts.wish}</b>
      {!hideBinder && (
        <>
          <br />
          {t("library.in_binder")}: <b>{inBinder}</b>
        </>
      )}
    </div>
  </div>
) : (
  <div
    style={{
      width: "100%",
      height: "100%",
      position: "relative",
      perspective: 900,
    }}
  >
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "absolute",
        inset: 0,
        transformStyle: "preserve-3d",
        transition: "transform 850ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        transform: face === "front" ? "rotateY(0deg)" : "rotateY(180deg)",
      }}
    >
      {/* FRONT */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
      >
        {item.image_url ? (
          <ImageWithExtensionFallback
            key={`lib-card-f-${item.id}`}
            src={item.source_image_url || item.image_url}
            alt=""
            loading={eagerImages ? "eager" : "lazy"}
            fetchPriority={eagerImages ? "high" : undefined}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              color: "var(--text-muted)",
              padding: 8,
              textAlign: "center",
            }}
          >
            {t('library.card.no_image_front')}
          </div>
        )}
      </div>

      {/* BACK */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: "rotateY(180deg)",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
      >
        {(item.back_image_url ?? DEFAULT_BACK_URL) ? (
          <ImageWithExtensionFallback
            key={`lib-card-b-${item.id}`}
            src={item.back_image_url ?? DEFAULT_BACK_URL}
            frontSrcForBack={item.source_image_url || item.image_url || undefined}
            fallbackSrc={DEFAULT_BACK_URL}
            alt=""
            loading={eagerImages ? "eager" : "lazy"}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              color: "var(--text-muted)",
              padding: 8,
              textAlign: "center",
            }}
          >
            {t('library.card.no_image_back')}
          </div>
        )}
      </div>
    </div>
  </div>
)}

        {hover && !showInfo && <StockTooltip lines={tooltipLines} t={t} />}
      </div>

      {/* FILA 1: Stock */}
      <div style={{ marginTop: 8, display: "flex", justifyContent: "center", width: 120 }}>
        <div style={{ width: 120 }}>
  <StockDropdown counts={counts} onCommit={onCommitStock} disabled={disableEdits || stockLocked} markTour={markTour} t={t} />
        </div>
      </div>
      {stockLocked && lockInfoOpen && lockNote && (
        <p style={{ width: 140, margin: "6px 0 0", fontSize: 10, lineHeight: 1.35, color: "var(--text-main)", fontWeight: 700, textAlign: "center" }}>{lockNote}</p>
      )}
      {removalNote && onMakePersonal && !disableEdits && !stockLocked && (
        <div style={{ width: 120, marginTop: 6 }}>
          <p style={{ margin: "0 0 4px", fontSize: 10, lineHeight: 1.3, color: "var(--state-danger-fg, #b42318)", fontWeight: 700, textAlign: "center" }}>{removalNote}</p>
          <button
            type="button"
            disabled={converting}
            onClick={(e) => {
              e.stopPropagation();
              onMakePersonal();
            }}
            style={{ width: "100%", fontSize: 10, fontWeight: 900, padding: "6px 4px", borderRadius: 8, border: "1px solid var(--color-border)", background: "var(--bg-soft)", color: "var(--color-primary)", cursor: converting ? "wait" : "pointer", opacity: converting ? 0.7 : 1 }}
          >
            {converting ? t("library.convert_working") : t("library.convert_personal")}
          </button>
        </div>
      )}

     {/* FILA 2 */}
        <div
          style={{
            marginTop: 8,
            display: "flex",
            gap: 8,
            alignItems: "center",
            justifyContent: "center",
            width: 120,
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFace();
            }}
            style={{
              width: 28,
              height: 28,
              borderRadius: 10,
              border: "1px solid var(--color-border)",
              background: "var(--surface-float)",
              color: "var(--library-card-action-flip-fg)",
              fontSize: 14,
              cursor: "pointer",
              fontWeight: 900,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 2px 8px var(--library-card-action-shadow-flip)",
            }}
            title={face === "front" ? t('library.card.view_back') : t('library.card.view_front')}
          >
            ⇄
          </button>
          <button
            type="button"
            data-tour={markTour ? "lib-card-info" : undefined}
            data-info-toggle="1"
            onClick={(e) => {
              e.stopPropagation();
              onToggleInfo();
            }}
            style={{
              width: 28,
              height: 28,
              borderRadius: 10,
              border: "1px solid var(--color-border)",
              background: "var(--surface-float)",
              color: "var(--library-card-action-info-fg)",
              fontSize: 14,
              cursor: "pointer",
              fontWeight: 900,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 2px 8px var(--library-card-action-shadow-info)",
            }}
            title={t('library.card.info')}
          >
            i
          </button>
          {!hideBinder && inBinder > 0 && <PinBadge t={t} />}
        </div>
      </div>

  );
}
function ItemModal({
  item,
  counts,
  inBinder,
  groupName,
  albumName,
  viewingUserId,
  isViewingOtherUser,
  wttOfferItems,
  onOpenWttOffer,
  onClose,
  canPrev,
  canNext,
  onPrev,
  onNext,
  alignRightOnCompact,
  t,
  onAlert,
  uiLang = "es",
  hideBinder,
  onCommitStock,
  memberNames,
  stockLocked,
  lockNote,
  allowCustomUpload = false,
}: {
  item: ItemRow;
  counts: StatusCounts;
  inBinder: number;
  groupName: string;
  albumName: string;
  viewingUserId: string | null;
  isViewingOtherUser: boolean;
  wttOfferItems: ItemRow[];
  onOpenWttOffer: () => void;
  onClose: () => void;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  alignRightOnCompact: boolean;
  t: (k: string) => string;
  onAlert?: (title: string, message: string) => void;
  uiLang?: string;
  hideBinder?: boolean;
  onCommitStock?: (next: Record<PersistStatus, number>) => Promise<void>;
  memberNames?: Record<string, string>;
  stockLocked?: boolean;
  lockNote?: string;
  allowCustomUpload?: boolean;
}) {
  const [face, setFace] = useState<"front" | "back">("front");
  const [rot, setRot] = useState(0);
  const [stockDraft, setStockDraft] = useState<Record<PersistStatus, number>>(() => stockDraftFromCounts(counts));
  const [stockSaving, setStockSaving] = useState(false);
  const [inspectOpen, setInspectOpen] = useState(false);
  useOverlayDismiss(true, onClose);
  const [userPrice, setUserPrice] = useState<string>("");
  const [marketRefUsd, setMarketRefUsd] = useState<string>("");
  const [marketViewCur, setMarketViewCur] = useState<string>("EUR");
  const [marketFxRate, setMarketFxRate] = useState<number | null>(null);
  const [marketFxLoading, setMarketFxLoading] = useState(false);
  const [marketConsultLoading, setMarketConsultLoading] = useState(false);
  const [wtsCurrency, setWtsCurrency] = useState<string>("EUR");
  const [slotLink, setSlotLink] = useState<BinderSlotLink | null>(null);
  const marketCurrencyOptions = useMemo(() => getCurrencyOptions(uiLang), [uiLang]);
  const router = useRouter();

  useEffect(() => {
    if (hideBinder || isViewingOtherUser || !viewingUserId) {
      setSlotLink(null);
      return;
    }
    let cancelled = false;
    void findUserItemSlot(viewingUserId, item.id).then((link) => {
      if (!cancelled) setSlotLink(link);
    });
    return () => {
      cancelled = true;
    };
  }, [hideBinder, isViewingOtherUser, viewingUserId, item.id]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setUserPrice(localStorage.getItem(`binder:price:${item.id}`) || "");
      setMarketRefUsd(localStorage.getItem(marketRefUsdStorageKey(item.id)) || "");
      setWtsCurrency(localStorage.getItem(`binder:wtsCurrency:${item.id}`) || "EUR");
      setMarketViewCur(localStorage.getItem(`binder:currency:${item.id}`) || "EUR");
    }
  }, [item.id]);

  useEffect(() => {
    setStockDraft(stockDraftFromCounts(counts));
  }, [counts.have, counts.wtt, counts.wts, counts.on_its_way, counts.wish]);

  useEffect(() => {
    let cancelled = false;
    const usd = Number(String(marketRefUsd).replace(",", ".").trim());
    if (!Number.isFinite(usd) || usd <= 0) {
      setMarketFxRate(null);
      setMarketFxLoading(false);
      return;
    }
    if (marketViewCur === "USD") {
      setMarketFxRate(1);
      setMarketFxLoading(false);
      return;
    }
    setMarketFxLoading(true);
    void (async () => {
      try {
        const res = await fetch("https://open.er-api.com/v6/latest/USD");
        const json = await res.json();
        const r = Number(json?.rates?.[marketViewCur]);
        if (!cancelled && Number.isFinite(r) && r > 0) setMarketFxRate(r);
        else if (!cancelled) setMarketFxRate(null);
      } catch {
        if (!cancelled) setMarketFxRate(null);
      } finally {
        if (!cancelled) setMarketFxLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item.id, marketRefUsd, marketViewCur]);

  const onConsultMarket = async () => {
    setMarketConsultLoading(true);
    try {
      const { data: s } = await supabase.auth.getSession();
      const tok = s.session?.access_token;
      if (!tok) throw new Error("login");
      const res = await fetch("/api/market-reference", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ itemId: item.id }),
      });
      const data = (await res.json()) as { error?: string; usdMedian?: number };
      if (!res.ok) throw new Error(data?.error || "err");
      const n = Number(data.usdMedian);
      if (!Number.isFinite(n)) throw new Error("bad");
      const sval = String(Math.round(n * 100) / 100);
      try {
        localStorage.setItem(marketRefUsdStorageKey(item.id), sval);
      } catch {
        /* ignore */
      }
      setMarketRefUsd(sval);
    } catch {
      const msg = t("binders.item_info.market_consult_error");
      if (onAlert) onAlert(t("common.error"), msg);
      else window.alert(msg);
    } finally {
      setMarketConsultLoading(false);
    }
  };

  const marketUsdNum = Number(String(marketRefUsd).replace(",", ".").trim());
  const marketConverted =
    Number.isFinite(marketUsdNum) && marketUsdNum > 0 && marketFxRate != null
      ? marketUsdNum * marketFxRate
      : null;
  // ===== Upload UI =====
  const [uploading, setUploading] = useState(false);
  const [contributeSide, setContributeSide] = useState<"front" | "back" | null>(null);
  const [contributeFile, setContributeFile] = useState<File | null>(null);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadSide, setUploadSide] = useState<"front" | "back">("front");
  // ===== Report UI =====
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>("wrong_info");
  const [reportText, setReportText] = useState<string>("");
  const [reportSent, setReportSent] = useState(false);

  const niceMembers = prettyMemberLabel(item.member);
  const title = niceMembers || "Photocard";
  const isPersonalCard = String(item.version || "") === "personal";
  const [personalNote, setPersonalNote] = useState("");
  const [personalFront, setPersonalFront] = useState<string | null>(item.image_url);
  const [personalBack, setPersonalBack] = useState<string | null>(item.back_image_url);
  const [personalBias, setPersonalBias] = useState(false);
  const [personalBusy, setPersonalBusy] = useState(false);
  const [personalSlot, setPersonalSlot] = useState<{ page_id: number; slot_index: number } | null>(null);
  useEffect(() => {
    if (!isPersonalCard) return;
    let cancelled = false;
    const noteKey = `binder:notes:${item.id}`;
    const frontKey = `personalPc:front:${item.id}`;
    const backKey = `personalPc:back:${item.id}`;
    const biasKey = `customPc:bias:item:${item.id}`;
    const savedNote = typeof window !== "undefined" ? localStorage.getItem(noteKey) : null;
    const savedFront = typeof window !== "undefined" ? localStorage.getItem(frontKey) : null;
    const savedBack = typeof window !== "undefined" ? localStorage.getItem(backKey) : null;
    const savedBias = typeof window !== "undefined" ? localStorage.getItem(biasKey) : null;
    setPersonalNote(savedNote ?? item.name ?? "");
    setPersonalFront(savedFront !== null ? savedFront || null : item.image_url);
    setPersonalBack(savedBack !== null ? savedBack || null : item.back_image_url);
    if (savedBias !== null) setPersonalBias(savedBias === "true");
    if (!viewingUserId || isViewingOtherUser) return;
    void (async () => {
      const bindersRes = await supabase.from("binders").select("id").eq("user_id", viewingUserId);
      const binderIds = (bindersRes.data ?? []).map((row) => Number(row.id)).filter((id) => id > 0);
      if (!binderIds.length || cancelled) return;
      const pagesRes = await supabase.from("binder_pages").select("id").in("binder_id", binderIds);
      const pageIds = (pagesRes.data ?? []).map((row) => Number(row.id)).filter((id) => id > 0);
      if (!pageIds.length || cancelled) return;
      const slotRes = await supabase
        .from("page_slots")
        .select("page_id, slot_index, custom_text, custom_image_url, custom_back_image_url, member_id")
        .eq("item_id", item.id)
        .in("page_id", pageIds)
        .limit(1);
      const slot = slotRes.data?.[0];
      if (!slot || cancelled) return;
      setPersonalSlot({ page_id: Number(slot.page_id), slot_index: Number(slot.slot_index) });
      if (slot.custom_text) setPersonalNote(String(slot.custom_text));
      if (slot.custom_image_url) setPersonalFront(String(slot.custom_image_url));
      if (slot.custom_back_image_url) setPersonalBack(String(slot.custom_back_image_url));
      if (savedBias === null) setPersonalBias(Number(slot.member_id) === 999);
    })();
    return () => {
      cancelled = true;
    };
  }, [isPersonalCard, item.id, item.name, item.image_url, item.back_image_url, viewingUserId, isViewingOtherUser]);

  const persistPersonal = async (next: { note: string; front: string | null; back: string | null; bias: boolean }) => {
    try {
      localStorage.setItem(`binder:notes:${item.id}`, next.note);
      localStorage.setItem(`personalPc:front:${item.id}`, next.front || "");
      localStorage.setItem(`personalPc:back:${item.id}`, next.back || "");
      localStorage.setItem(`customPc:bias:item:${item.id}`, String(next.bias));
    } catch {
      /* ignore */
    }
    if (!personalSlot || isViewingOtherUser) return;
    await supabase
      .from("page_slots")
      .update({
        item_id: item.id,
        is_custom: false,
        custom_text: next.note,
        custom_image_url: next.front,
        custom_back_image_url: next.back,
        member_id: next.bias ? 999 : null,
      })
      .eq("page_id", personalSlot.page_id)
      .eq("slot_index", personalSlot.slot_index);
  };

  const uploadPersonalImage = async (file: File, side: "front" | "back") => {
    if (!viewingUserId || isViewingOtherUser || personalBusy) return;
    setPersonalBusy(true);
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const safeExt = /^(png|jpg|jpeg|webp)$/.test(ext) ? ext : "jpg";
      const path = `${viewingUserId}/personal/${item.id}/${side}_${Date.now()}.${safeExt}`;
      const up = await supabase.storage.from("binder_custom").upload(path, file, {
        upsert: true,
        contentType: file.type || "image/jpeg",
        cacheControl: "3600",
      });
      if (up.error) {
        onAlert?.(t("common.error"), up.error.message);
        return;
      }
      const publicUrl = supabase.storage.from("binder_custom").getPublicUrl(path).data.publicUrl;
      if (!publicUrl) return;
      const nextFront = side === "front" ? publicUrl : personalFront;
      const nextBack = side === "back" ? publicUrl : personalBack;
      if (side === "front") setPersonalFront(publicUrl);
      else setPersonalBack(publicUrl);
      setFace(side);
      await persistPersonal({ note: personalNote, front: nextFront, back: nextBack, bias: personalBias });
    } finally {
      setPersonalBusy(false);
    }
  };

  const DEFAULT_BACK_URL = "/mock-pcs/groups/default-back.png";
  const shownFront = isPersonalCard ? personalFront : item.image_url;
  const shownBack = isPersonalCard ? (personalBack || DEFAULT_BACK_URL) : (item.back_image_url ?? DEFAULT_BACK_URL);
  const imgUrl = face === "front" ? shownFront : shownBack;

  const isQuarterTurn = rot % 180 !== 0;
  const rotScale = isQuarterTurn ? 0.72 : 1;

  const unitType = unitTypeFromMember(item.member);
  const unitLabel = unitType === "ot8" ? t('library.filters.ot8') : unitType === "unit" ? t('library.filters.unit') : t('library.filters.single');
  const collectionKind = collectionKindForItem(item, albumName);
  const collectionLabel = collectionChipLabel(collectionKind, t);
  const albumRegionKey = deriveAlbumRegionKey({ image_url: String(item.source_image_url || item.image_url || "") });
  const albumRegionLabel = albumRegionKey
    ? t(`merch.album_regions_${albumRegionKey}`)
    : null;
  const inspectSrc = (face === "front" ? shownFront : shownBack) || "";

  const uiWttDisplay = counts.wtt;
  const uiWishlist = counts.wish;
  const wttDisabled = isViewingOtherUser || uiWishlist > 0;
  const stockBaseline = stockDraftFromCounts(counts);
  const stockDirty = (Object.keys(stockBaseline) as PersistStatus[]).some((k) => stockDraft[k] !== stockBaseline[k]);
  const stockEditsDisabled = isViewingOtherUser || !onCommitStock || stockSaving || Boolean(stockLocked);

  const saveStockDraft = async () => {
    if (!onCommitStock || isViewingOtherUser || stockSaving) return;
    setStockSaving(true);
    try {
      await onCommitStock(stockDraft);
    } finally {
      setStockSaving(false);
    }
  };

 const handleUploadFile = async (file: File) => {
    try {
      setUploadMsg(null);
      setUploading(true);
      
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) throw new Error("Debes iniciar sesión para aportar imágenes.");

      // 1. Subir la imagen al bucket 'colaboraciones'
      const fileExt = file.name.split('.').pop();
      const fileName = `${authData.user.id}-${item.id}-${uploadSide}-${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('colaboraciones')
        .upload(fileName, file);
        
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('colaboraciones').getPublicUrl(fileName);

      // 2. Registrar la aportación en la base de datos
      const albumLabel = prettyAlbumDisplay(albumName);
      const versionLabel = item.version ? prettyVersionLabel(item.version, item.version_name) : "";
      const originTitle = [albumLabel, versionLabel]
        .filter((part, index) => part && part !== "—" && (index === 0 || part.toLowerCase() !== albumLabel.toLowerCase()))
        .join(" · ");
      const originGroup = prettySlug(groupName);
      const originMember = memberDisplay(item.member, memberNames || {});

      const { data: created, error: dbError } = await supabase.from('aportaciones_pcs').insert({
        user_id: authData.user.id,
        item_id: item.id,
        face: uploadSide,
        image_url: publicUrl,
        status: 'pendiente',
        origin_kind: collectionKind,
        origin_title: originTitle === "—" ? "" : originTitle,
        group_name: originGroup === "—" ? "" : originGroup,
        member_name: originMember === "—" ? "" : originMember,
      }).select("id").maybeSingle();

      if (dbError) throw dbError;
      if (created?.id) void pingAdminInbox("aportacion", created.id);

      setContributeFile(null);
      setContributeSide(null);
      setUploadMsg("✓ ¡Gracias! Hemos recibido tu imagen. Un admin la revisará pronto.");
    } catch (e: any) {
      setUploadMsg("❌ Error: " + e.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
      setTimeout(() => setUploadMsg(null), 4000);
    }
  };

  const resetReport = () => {
    setReportReason("wrong_info");
    setReportText("");
    setReportSent(false);
  };

  const sendReport = async () => {
    // Placeholder. Luego lo conectamos a Supabase (tabla reports).
    setReportSent(true);
    setTimeout(() => {
      setReportOpen(false);
      resetReport();
      alert(t('library.report_sent_placeholder'));
    }, 450);
  };
// 👇 ATAJOS DE TECLADO PARA CERRAR LA PC / REPORTAR 👇
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          // Si el modal de reporte está abierto, Esc solo cierra el reporte
          if (contributeSide) {
            setContributeSide(null);
            setContributeFile(null);
          } else if (reportOpen) {
            setReportOpen(false);
            resetReport();
          } else if (inspectOpen) {
            setInspectOpen(false);
          } else {
            // Si no, Esc cierra toda la ventana de la PC
            onClose();
          }
        } else if (e.key === "Enter" && reportOpen && !e.shiftKey) {
          const target = e.target as HTMLElement | null;
          const tag = target?.tagName?.toLowerCase();
          if (tag === "textarea") return; // Permite usar Enter para saltos de línea al escribir
          
          e.preventDefault();
          e.stopPropagation();
          if (!reportSent) {
             sendReport(); // Envía el reporte con Enter
          }
        }
      };

      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [onClose, reportOpen, reportSent, inspectOpen, contributeSide]);
    // 👆 FIN ATAJOS DE TECLADO 👆
  // Helpers UI
  const headerIconBtn: React.CSSProperties = {
    width: 36,
    height: 36,
    borderRadius: 12,
    border: "1px solid var(--color-border)",
    background: "var(--surface-float)",
    cursor: "pointer",
    fontWeight: 900,
    color: "var(--color-primary)",
    boxShadow: "0 2px 8px color-mix(in srgb, var(--color-primary) 15%, transparent)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "all 0.15s ease"
  };

  const subtleCard: React.CSSProperties = {
    background: "var(--bg-soft)",
    border: "1px solid var(--color-border)",
    borderRadius: 18,
    boxShadow: "0 8px 24px color-mix(in srgb, var(--color-primary) 10%, transparent)",
  };

  return (
    <div
      className="library-item-modal-overlay"
      onClick={() => {
        if (inspectOpen || contributeSide) return;
        onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--overlay-medium)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: alignRightOnCompact ? "flex-end" : "center",
        padding: 20,
      }}
    >
      <div
        className="library-item-modal-shell"
        data-tour="pc-modal"
        data-modal-scroll
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "auto",
          maxWidth: "96vw",
          height: "auto",
          maxHeight: "92vh",
          background: "var(--bg-main)",
          borderRadius: 18,
          border: "1px solid var(--color-border)",
          boxShadow: "0 30px 80px color-mix(in srgb, var(--text-main) 22%, transparent)",
          overflow: "hidden",
          display: "grid",
          gridTemplateRows: "auto auto",
        }}
      >
        {/* HEADER */}
        <div
          className="library-item-modal-header"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "10px 16px",
            borderBottom: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
          }}
        >
          <div data-tour="pc-modal-meta" className="library-item-modal-meta-chips" style={{ display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0, flex: 1, alignItems: "center" }}>
            <MetaRow icon={<Users size={16} strokeWidth={2.2} />} label={t("binders.picker.group")} value={prettySlug(groupName)} />
            <MetaRow icon={collectionChipIcon(collectionKind)} label={collectionLabel} value={prettyAlbumDisplay(albumName, albumRegionKey)} />
            <MetaRow icon={<Mic2 size={16} strokeWidth={2.2} />} label={t("binders.picker.version")} value={isPersonalCard ? (prettySlugTitle(item.version_name || "") || t("binders.picker.personal")) : prettySlugTitle(item.version ?? "")} />
            <MetaRow icon={<User size={16} strokeWidth={2.2} />} label={t("binders.picker.member")} value={title || "-"} />
            <MetaRow icon={<Layers size={16} strokeWidth={2.2} />} label={t("binders.picker.type")} value={unitLabel} />
            {albumRegionLabel ? (
              <MetaRow icon={<MapPin size={16} strokeWidth={2.2} />} label={t("merch.album_filter_region")} value={albumRegionLabel} />
            ) : null}
            {!hideBinder && inBinder > 0 && <PinBadge t={t} />}
          </div>

          <div className="library-item-modal-nav" style={{ display: "flex", alignItems: "center", gap: 8, flex: "0 0 auto" }}>
            <button
              type="button"
              onClick={onPrev}
              disabled={!canPrev}
              style={{ ...headerIconBtn, opacity: canPrev ? 1 : 0.45 }}
              title={t("common.previous")}
            >
              <ChevronLeft size={18} strokeWidth={2.6} />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!canNext}
              style={{ ...headerIconBtn, opacity: canNext ? 1 : 0.45 }}
              title={t("common.next")}
            >
              <ChevronRight size={18} strokeWidth={2.6} />
            </button>

            {/* REPORT SOLO SI ESTÁS VIENDO A OTRO USUARIO */}
            {isViewingOtherUser && (
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                style={{
                  ...headerIconBtn,
                  border: "1px solid var(--color-border)",
                  background: "var(--bg-soft)",
                  color: "var(--state-danger-fg)",
                }}
                title={t("common.report_content")}
              >
                <Siren size={18} strokeWidth={2.4} />
              </button>
            )}
            {slotLink && (
              <button
                type="button"
                onClick={() => {
                  router.push(`/binder?binderId=${slotLink.binderId}&page=${slotLink.pageIndex}&slot=${slotLink.slotIndex}`);
                }}
                style={{ ...headerIconBtn, width: "auto", padding: "0 10px", gap: 6, fontSize: 12 }}
                title={slotLink.title ? `${t("binders.actions.go_to_slot")} · ${slotLink.title}` : t("binders.actions.go_to_slot")}
              >
                <MapPin size={16} strokeWidth={2.4} />
                <span>{t("binders.actions.go_to_slot")}</span>
              </button>
            )}
            <button type="button" data-tour="pc-modal-close" onClick={onClose} style={headerIconBtn} title={t("common.close")}>
              ✕
            </button>
          </div>
        </div>

        {/* BODY */}
        <div className="library-item-modal-grid" style={{ display: "grid", gridTemplateColumns: "420px 520px", columnGap: 18, justifyContent: "start", height: "100%", minHeight: 0 }}>
          
          {/* IZQ: PREVIEW FOTO */}
          <div className="library-item-modal-photo-col" style={{ position: "relative", background: "var(--bg-main)", padding: 10, borderRight: "1px solid var(--bg-soft)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", minHeight: 0, overflow: "hidden" }}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!inspectSrc) return;
                setInspectOpen(true);
              }}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && inspectSrc) {
                  e.preventDefault();
                  setInspectOpen(true);
                }
              }}
              title={t("library.modal.inspect_hint") || t("binders.zoom")}
              className="library-pc-preview library-item-pc-preview"
              style={{ width: "100%", maxWidth: 380, height: "min(62vh, 560px)", minHeight: "min(52vh, 420px)", aspectRatio: "2 / 3", position: "relative", overflow: "hidden", borderRadius: 14, isolation: "isolate", background: "transparent", margin: "12px auto 0", cursor: inspectSrc ? "zoom-in" : "default" }}
            >
              <div style={{ position: "absolute", inset: 0, perspective: 1100 }}>
              <div
                data-pc-stage=""
                style={{
                  position: "absolute",
                  inset: 0,
                  transformStyle: "preserve-3d",
                  transition: "transform 950ms cubic-bezier(0.2, 0.8, 0.2, 1)",
                  transform: face === "front" ? "rotateY(0deg)" : "rotateY(180deg)",
                  borderRadius: 14,
                  border: "1px solid var(--state-disabled-border)",
                  background: "var(--bg-card)",
                }}
              >
                {/* FRONT */}
                <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 14, overflow: "hidden" }}>
                  {shownFront ? (
                    <ImageWithExtensionFallback
                      key={`lib-modal-f-${item.id}-${shownFront}`}
                      src={shownFront}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center", background: "var(--bg-card)", transform: `rotate(${rot}deg) scale(${rotScale})`, transition: "transform 160ms ease", transformOrigin: "center center" }}
                    />
                  ) : (
                    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", background: "linear-gradient(180deg, var(--bg-card), var(--bg-soft))" }}>
                      {t("library.card.no_image_front")}
                    </div>
                  )}
                </div>
                {/* BACK */}
                <div style={{ position: "absolute", inset: 0, transform: "rotateY(180deg) translateZ(1px)", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 14, overflow: "hidden" }}>
                  {shownBack ? (
                    <ImageWithExtensionFallback
                      key={`lib-modal-b-${item.id}-${shownBack}`}
                      src={shownBack}
                      frontSrcForBack={isPersonalCard ? undefined : shownFront ?? undefined}
                      fallbackSrc={DEFAULT_BACK_URL}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center", background: "var(--bg-card)", transform: `rotate(${rot}deg) scale(${rotScale})`, transition: "transform 160ms ease", transformOrigin: "center center" }}
                    />
                  ) : (
                    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", background: "linear-gradient(180deg, var(--bg-card), var(--bg-soft))" }}>
                      {t("library.card.no_image_back")}
                    </div>
                  )}
                </div>
              </div>
              </div>
              {inspectSrc ? (
                <div
                  aria-hidden
                  style={{
                    position: "absolute",
                    right: 10,
                    bottom: 10,
                    zIndex: 4,
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "color-mix(in srgb, var(--bg-card) 88%, transparent)",
                    border: "1px solid var(--color-border)",
                    color: "var(--color-primary)",
                    boxShadow: "0 4px 12px color-mix(in srgb, var(--text-main) 12%, transparent)",
                    pointerEvents: "none",
                  }}
                >
                  <ZoomIn size={16} strokeWidth={2.4} />
                </div>
              ) : null}
            </div>

            {/* CONTROLES */}
            <div className="library-pc-face-controls" style={{ marginTop: 12, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", zIndex: 10 }}>
              <button type="button" data-tour="pc-modal-face" onClick={() => setFace((p) => (p === "front" ? "back" : "front"))} style={{...headerIconBtn, width: "auto", padding: "10px 14px", gap: 8}}>
                {face === "front" ? t('library.card.view_back') : t('library.card.view_front')}
              </button>
              <button type="button" onClick={() => setRot((r) => (r + 270) % 360)} style={headerIconBtn}>⟲</button>
              <button type="button" onClick={() => setRot((r) => (r + 90) % 360)} style={headerIconBtn}>⟳</button>
            </div>
            <div style={{ marginTop: 8, fontSize: 11, fontWeight: 800, color: "var(--text-muted)" }}>
              {t("library.modal.inspect_hint")}
            </div>

            {/* UPLOAD */}
            {!isPersonalCard && <div style={{ marginTop: 12, padding: 14, width: "100%", ...subtleCard }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div style={{ minWidth: 0, textAlign: "left" }}>
                  <div style={{ fontWeight: 950, color: "var(--color-primary)", lineHeight: 1.15 }}>{t('library.modal.improve_image')}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3, lineHeight: 1.35 }}>{t('library.modal.improve_desc')}</div>
                </div>
                
                {/* 👇 BLOQUE DE BOTONES INFALIBLE 👇 */}
                <div data-tour="pc-modal-contribute" style={{ display: "inline-flex", padding: 3, borderRadius: 999, border: "1px solid var(--color-border)", background: "var(--bg-card)", boxShadow: "0 2px 8px color-mix(in srgb, var(--color-primary) 15%, transparent)", gap: 4, opacity: uploading ? 0.6 : 1 }}>
                  {(["front", "back"] as const).map((side) => {
                    const active = uploadSide === side;
                    return (
                      <button
                        key={side}
                        type="button"
                        disabled={uploading}
                        onClick={() => {
                          setUploadSide(side);
                          setContributeFile(null);
                          setUploadMsg(null);
                          setContributeSide(side);
                        }}
                        style={{
                          padding: "7px 12px", borderRadius: 999, border: 0, cursor: uploading ? "not-allowed" : "pointer",
                          fontWeight: 950, fontSize: 12, background: active ? "var(--bg-soft)" : "transparent",
                          boxShadow: active ? "0 2px 4px color-mix(in srgb, var(--color-primary) 18%, transparent)" : "none", color: "var(--color-primary)", minWidth: 74
                        }}
                      >
                        {side === "front" ? "Front" : "Back"}
                      </button>
                    );
                  })}
                </div>
              </div>

              {uploadMsg && (
                <div style={{ marginTop: 10, fontSize: 12, fontWeight: 900, color: uploadMsg.includes("Gracias") ? "var(--color-primary)" : "var(--state-danger-fg)", background: uploadMsg.includes("Gracias") ? "var(--bg-soft)" : "color-mix(in srgb, var(--state-danger-fg) 8%, transparent)", border: `1px solid ${uploadMsg.includes("Gracias") ? "var(--color-border)" : "color-mix(in srgb, var(--state-danger-fg) 18%, transparent)"}`, padding: "10px 12px", borderRadius: 14 }}>
                  {uploadMsg}
                </div>
              )}
            </div>}
            <div className="library-item-modal-more-hint" aria-hidden>
              <ChevronDown size={18} strokeWidth={2.4} />
              <ChevronDown size={18} strokeWidth={2.4} style={{ marginTop: -10, opacity: 0.55 }} />
            </div>
              </div>
          {/* DER: INFO, STOCK, NOTAS Y WTT */}
          <div style={{ padding: 16, overflowY: "auto", height: "100%", minHeight: 0, minWidth: 0, width: "100%" }}>
            {isPersonalCard ? (
              <div style={{ display: "grid", rowGap: 14, alignContent: "start" }}>
                <div style={{ ...subtleCard, padding: 14 }}>
                  <div style={{ fontWeight: 950, color: "var(--text-main)", lineHeight: 1.15 }}>{t("binders.custom_pc.title")}</div>
                  <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
                    <textarea
                      value={personalNote}
                      onChange={(e) => setPersonalNote(e.target.value)}
                      onBlur={(e) => { void persistPersonal({ note: e.target.value, front: personalFront, back: personalBack, bias: personalBias }); }}
                      placeholder={t("binders.custom_pc.placeholder")}
                      rows={3}
                      readOnly={isViewingOtherUser}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", resize: "none", fontWeight: 800, boxSizing: "border-box" }}
                    />
                    {!isViewingOtherUser && (
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        {(["front", "back"] as const).map((side) => (
                          <label
                            key={side}
                            style={{
                              width: "100%",
                              padding: "10px 12px",
                              borderRadius: 12,
                              border: "1px solid var(--color-border)",
                              background: "var(--bg-card)",
                              cursor: personalBusy ? "wait" : "pointer",
                              fontWeight: 800,
                              boxShadow: "0 8px 18px color-mix(in srgb, var(--text-main) 6%, transparent)",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              textAlign: "center",
                            }}
                            title={t("common.upload_image")}
                          >
                            {side === "front" ? "Subir anverso" : "Subir reverso"}
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: "none" }}
                              disabled={personalBusy}
                              onClick={(e) => {
                                if (!allowCustomUpload) {
                                  e.preventDefault();
                                  onAlert?.("Ventaja VIP 👑", "Subir imágenes personalizadas es exclusivo para cuentas Premium.");
                                }
                              }}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void uploadPersonalImage(file, side);
                                e.currentTarget.value = "";
                              }}
                            />
                          </label>
                        ))}
                        <label
                          style={{
                            width: "100%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                            padding: "12px",
                            borderRadius: 12,
                            border: personalBias ? "1px solid var(--color-primary)" : "1px solid var(--color-border)",
                            background: personalBias ? "var(--bg-soft)" : "var(--bg-card)",
                            cursor: "pointer",
                            fontWeight: 800,
                            boxShadow: personalBias ? "0 8px 18px color-mix(in srgb, var(--color-primary) 12%, transparent)" : "0 8px 18px color-mix(in srgb, var(--color-primary) 6%, transparent)",
                          }}
                          title={t("binders.custom_pc.is_bias")}
                        >
                          <input
                            type="checkbox"
                            checked={personalBias}
                            onChange={(e) => {
                              const next = e.target.checked;
                              setPersonalBias(next);
                              void persistPersonal({ note: personalNote, front: personalFront, back: personalBack, bias: next });
                            }}
                            style={{ width: 18, height: 18, accentColor: "var(--color-primary)", cursor: "pointer" }}
                          />
                          <span style={{ fontSize: 14, color: personalBias ? "var(--color-primary)" : "var(--text-muted)" }}>💖 Esta PC es de mi Bias</span>
                        </label>
                        {personalFront ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPersonalFront(null);
                              void persistPersonal({ note: personalNote, front: null, back: personalBack, bias: personalBias });
                            }}
                            style={{ width: "100%", padding: "12px", borderRadius: 12, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--color-primary)", fontWeight: 800, cursor: "pointer" }}
                          >
                            Quitar imagen
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
            <>
            {/* STOCK Y PRECIO */}
            <div data-tour="pc-modal-stock" style={{ padding: 14, ...subtleCard }}>
              <div className="library-item-stock-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
                <div>
                  <div style={{ fontWeight: 950, marginBottom: 12, color: "var(--color-primary)" }}>{t('library.stock_title')}</div>
                  {stockLocked && lockNote && (
                    <p style={{ margin: "0 0 12px", fontSize: 12, lineHeight: 1.4, color: "var(--text-main)", fontWeight: 700 }}>{lockNote}</p>
                  )}
                  <StockQtyRows
                    draft={stockDraft}
                    disabled={stockEditsDisabled}
                    onDelta={(s, d) => setStockDraft((prev) => applyStockDelta(prev, s, d))}
                    t={t}
                  />
                  {!isViewingOtherUser && onCommitStock ? (
                    <div style={{ marginTop: 14, display: "flex", gap: 10 }}>
                      <button
                        type="button"
                        disabled={!stockDirty || stockSaving}
                        onClick={() => setStockDraft(stockDraftFromCounts(counts))}
                        style={{
                          flex: 1,
                          padding: "10px",
                          borderRadius: 12,
                          border: "1px solid var(--library-stock-cancel-border)",
                          background: "var(--library-stock-cancel-bg)",
                          color: "var(--library-stock-cancel-fg)",
                          fontWeight: 900,
                          cursor: !stockDirty || stockSaving ? "not-allowed" : "pointer",
                          opacity: !stockDirty || stockSaving ? 0.55 : 1,
                        }}
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={!stockDirty || stockSaving}
                        onClick={() => void saveStockDraft()}
                        style={{
                          flex: 1,
                          padding: "10px",
                          borderRadius: 12,
                          border: "none",
                          background: "var(--library-stock-save-bg)",
                          color: "var(--library-stock-save-fg)",
                          fontWeight: 900,
                          cursor: !stockDirty || stockSaving ? "not-allowed" : "pointer",
                          opacity: !stockDirty || stockSaving ? 0.55 : 1,
                        }}
                      >
                        {stockSaving ? "…" : t('common.save')}
                      </button>
                    </div>
                  ) : null}
                </div>
                <div className="library-stock-price-col" style={{ minWidth: 0, display: "grid", gap: 10, alignContent: "start" }}>
                  <div style={{ fontWeight: 950, color: "var(--color-primary)" }}>{t("binders.item_info.price_title")}</div>
                  <div style={{ borderRadius: 14, border: "1px solid var(--color-border)", background: "var(--bg-card)", padding: 8 }}>
                    <div style={{ fontWeight: 950, marginBottom: 6, color: "var(--color-primary)", fontSize: 12 }}>{t("binders.item_info.your_price")}</div>
                    <input
                      value={userPrice ? `${userPrice} ${wtsCurrency}` : "—"}
                      disabled
                      placeholder={t('library.modal.price_unset')}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        height: 34,
                        fontSize: 12,
                        borderRadius: 12,
                        border: "1px solid var(--state-disabled-border)",
                        outline: "none",
                        background: "var(--state-disabled-bg)",
                        color: "var(--text-muted)",
                        cursor: "not-allowed",
                        fontWeight: 700,
                      }}
                    />
                  </div>
                  <div style={{ borderRadius: 14, border: "1px solid var(--color-border)", background: "var(--bg-card)", padding: 8 }}>
                    <div style={{ fontWeight: 950, marginBottom: 6, color: "var(--color-primary)", fontSize: 12 }}>{t("binders.item_info.market_price")}</div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <input
                        value={
                          marketFxLoading
                            ? "…"
                            : marketViewCur === "USD"
                              ? formatPcPriceDisplay(marketUsdNum > 0 ? marketUsdNum : null)
                              : formatPcPriceDisplay(marketConverted)
                        }
                        disabled
                        placeholder={t('library.modal.price_unset')}
                        style={{
                          flex: "1 1 88px",
                          minWidth: 0,
                          padding: "8px 10px",
                          height: 34,
                          fontSize: 12,
                          borderRadius: 12,
                          border: "1px solid var(--state-disabled-border)",
                          outline: "none",
                          background: "var(--state-disabled-bg)",
                          color: "var(--text-muted)",
                          cursor: "not-allowed",
                          fontWeight: 700,
                        }}
                      />
                      <select
                        value={marketViewCur}
                        onChange={(e) => {
                          const cur = e.target.value || "EUR";
                          setMarketViewCur(cur);
                          try {
                            localStorage.setItem(`binder:currency:${item.id}`, cur);
                          } catch {
                            /* ignore */
                          }
                        }}
                        style={{
                          height: 34,
                          padding: "4px 8px",
                          borderRadius: 10,
                          border: "1px solid var(--color-primary)",
                          background: "var(--bg-main)",
                          color: "var(--color-primary)",
                          fontSize: 11,
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        {!marketCurrencyOptions.some((c) => c.code === marketViewCur) ? (
                          <option value={marketViewCur}>{marketViewCur}</option>
                        ) : null}
                        {marketCurrencyOptions.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.symbol} {c.name} — {c.code}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={marketConsultLoading}
                        onClick={() => void onConsultMarket()}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 10,
                          border: "1px solid var(--color-primary)",
                          background: marketConsultLoading ? "var(--state-disabled-bg)" : "var(--bg-soft)",
                          color: "var(--color-primary)",
                          fontWeight: 900,
                          fontSize: 11,
                          cursor: marketConsultLoading ? "not-allowed" : "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {marketConsultLoading ? t("binders.item_info.market_consulting") : t("binders.item_info.consult_market_price")}
                      </button>
                    </div>
                    <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 6, lineHeight: 1.35 }}>
                      {Number.isFinite(marketUsdNum) && marketUsdNum > 0
                        ? `${t("binders.item_info.market")}: ${formatPcPriceDisplay(marketUsdNum)} USD${
                            marketViewCur !== "USD" && marketConverted != null
                              ? ` → ${formatPcPriceDisplay(marketConverted)} ${marketViewCur}`
                              : ""
                          }`
                        : t("binders.item_info.market_no_reference")}
                    </div>
                    <div style={{ fontSize: 10, color: "var(--color-primary)", marginTop: 4, fontWeight: 700 }}>
                      {t("binders.item_info.market_stub_note")}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "1fr", gap: 12 }}>
              
              {/* NOTAS */}
              <div style={{ padding: 14, ...subtleCard }}>
                <div style={{ fontWeight: 950, marginBottom: 8, color: "var(--color-primary)" }}>{t('library.modal.notas')}</div>
                <textarea placeholder={t('library.modal.placeholder_notas')} rows={2} style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid var(--color-border)", outline: "none", resize: "none", lineHeight: "18px", height: 52, color: "var(--text-main)", background: "var(--bg-card)" }} />
              </div>

              {/* BUSCO EN WTT */}
              <div style={{ padding: 14, ...subtleCard }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
                  <div style={{ fontWeight: 950, marginBottom: 0, color: "var(--color-primary)" }}>{t('library.modal.busco_wtt')}</div>
                  <button type="button" data-tour="wtt-open-picker" onClick={onOpenWttOffer} disabled={wttDisabled} style={{ padding: "6px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", cursor: wttDisabled ? "not-allowed" : "pointer", fontWeight: 900, fontSize: 12, color: "var(--color-primary)", opacity: wttDisabled ? 0.6 : 1, boxShadow: "0 2px 8px color-mix(in srgb, var(--color-primary) 15%, transparent)" }}>{t('library.modal.mis_trades')}</button>
                </div>
                
                {/* SOLUCIONADO EL ERROR DE LAS DOS FILAS: Un solo carrusel condicional */}
                {uiWttDisplay > 0 && wttOfferItems?.length ? (
                  <div style={{ display: "flex", gap: 10, overflowX: "auto", overflowY: "hidden", flexWrap: "nowrap", width: "100%", maxWidth: "100%", minWidth: 0, paddingBottom: 6, scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch", alignItems: "center", height: 112, maxHeight: 112, scrollbarGutter: "stable" }}>
                    {wttOfferItems.map((w, idx) => (
                      <ImageWithExtensionFallback key={`${w.id ?? "wtt"}-${idx}`} src={w.image_url ?? "/mock-pcs/groups/not-available.png"} alt="" draggable={false} title={w.name ?? ""} style={{ width: 90, height: 110, borderRadius: 12, border: "1px solid var(--state-disabled-border)", background: "linear-gradient(180deg, var(--bg-card), var(--bg-soft))", objectFit: "cover", flex: "0 0 auto", scrollSnapAlign: "start", boxShadow: "0 8px 18px color-mix(in srgb, var(--text-main) 6%, transparent)" }} />
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.5 }}>{t('library.modal.wtt_empty')}</div>
                )}
              </div>

            </div>
            </>
            )}
          </div>
        </div>
      </div>

      {contributeSide ? (
        <div
          onClick={(e) => {
            e.stopPropagation();
            if (uploading) return;
            setContributeSide(null);
            setContributeFile(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--overlay-strong)",
            zIndex: 10050,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(420px, 94vw)",
              borderRadius: 18,
              border: "1px solid var(--color-border)",
              background: "var(--bg-card)",
              boxShadow: "0 22px 70px var(--overlay-medium)",
              padding: 18,
              display: "grid",
              gap: 12,
            }}
          >
            <div style={{ fontWeight: 950, fontSize: 18, color: "var(--color-primary)" }}>
              {contributeSide === "front" ? t("library.modal.contribute_front") : t("library.modal.contribute_back")}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.45, color: "var(--text-muted)" }}>
              {t("library.modal.contribute_conditions")}
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 12, border: "1px solid var(--color-border)", background: "var(--bg-soft)", padding: "10px 14px", fontWeight: 900, color: "var(--color-primary)", cursor: "pointer" }}>
              {contributeFile ? contributeFile.name : t("library.modal.contribute_pick")}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: "none" }}
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setContributeFile(f);
                  setUploadMsg(null);
                }}
              />
            </label>
            {uploadMsg && !uploadMsg.includes("Gracias") ? (
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--state-danger-fg)", lineHeight: 1.35 }}>{uploadMsg}</div>
            ) : null}
            <button
              type="button"
              disabled={uploading || !contributeFile}
              onClick={() => {
                if (!contributeFile) return;
                void handleUploadFile(contributeFile);
              }}
              style={{ border: 0, borderRadius: 12, padding: "12px 14px", fontWeight: 900, cursor: uploading || !contributeFile ? "not-allowed" : "pointer", background: "var(--color-primary)", color: "var(--bg-card)", opacity: uploading || !contributeFile ? 0.6 : 1 }}
            >
              {uploading ? t("library.colab_modal.btn_sending") : t("library.modal.origin_send")}
            </button>
          </div>
        </div>
      ) : null}

      {inspectOpen && inspectSrc ? (
        <PcInspectLightbox src={inspectSrc} rot={rot} t={t} onClose={() => setInspectOpen(false)} />
      ) : null}

        {/* ✅ MODAL REPORT */}
        {reportOpen && (
          <div
            onClick={() => {
              setReportOpen(false);
              resetReport();
            }}
            style={{
              position: "fixed",
              inset: 0,
              background: "var(--overlay-strong)",
              zIndex: 10000,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 18,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(520px, 94vw)",
                borderRadius: 18,
                border: "1px solid color-mix(in srgb, var(--bg-card) 25%, transparent)",
                background: "linear-gradient(180deg, var(--bg-card), var(--bg-soft))",
                boxShadow: "0 22px 70px var(--overlay-medium)",
                overflow: "hidden",
              }}
            >
              <div style={{ padding: 14, borderBottom: "1px solid var(--state-disabled-border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 12,
                      border: "1px solid var(--state-danger-bg)",
                      background: "linear-gradient(180deg, var(--state-danger-bg), var(--bg-card))",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "var(--state-danger-fg)",
                      boxShadow: "0 10px 22px var(--overlay-faint)",
                    }}
                  >
                    <Siren size={16} strokeWidth={2.4} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 950, color: "var(--text-main)", lineHeight: 1.1 }}>{t('library.report.title')}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {t('library.report.subtitle')}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setReportOpen(false);
                    resetReport();
                  }}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    border: "1px solid var(--state-disabled-border)",
                    background: "var(--bg-card)",
                    cursor: "pointer",
                    fontWeight: 900,
                    boxShadow: "0 8px 18px color-mix(in srgb, var(--text-main) 8%, transparent)",
                  }}
                  title={t('common.close')}
                >
                  ✕
                </button>
              </div>

              <div style={{ padding: 14, display: "grid", gap: 12 }}>
                <div style={{ display: "grid", gap: 6 }}>
                  <label style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 900 }}>{t('library.report.reason')}</label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 14,
                      border: "1px solid var(--state-disabled-border)",
                      outline: "none",
                      fontWeight: 900,
                      color: "var(--text-main)",
                      background: "var(--bg-card)",
                    }}
                  >
                    <option value="wrong_info">{t('library.report.wrong_info')}</option>
                    <option value="duplicate">{t('library.report.duplicate')}</option>
                    <option value="bad_image">{t('library.report.bad_image')}</option>
                    <option value="spam">{t('library.report.spam')}</option>
                    <option value="other">{t('library.report.other')}</option>
                  </select>
                </div>

                <div style={{ display: "grid", gap: 6 }}>
                  <label style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 900 }}>{t('library.report.details')}</label>
                  <textarea
                    value={reportText}
                    onChange={(e) => setReportText(e.target.value)}
                    placeholder={t('library.report.details_placeholder')}
                    rows={4}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: 14,
                      border: "1px solid var(--state-disabled-border)",
                      outline: "none",
                      resize: "none",
                      fontWeight: 800,
                      color: "var(--text-main)",
                      background: "var(--bg-card)",
                    }}
                  />
                </div>

                <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setReportOpen(false);
                      resetReport();
                    }}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 14,
                      border: "1px solid var(--state-disabled-border)",
                      background: "var(--bg-card)",
                      cursor: "pointer",
                      fontWeight: 950,
                      boxShadow: "0 10px 22px color-mix(in srgb, var(--text-main) 8%, transparent)",
                    }}
                  >
                    {t('common.cancel')}
                  </button>

                  <button
                    type="button"
                    onClick={sendReport}
                    disabled={reportSent}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 14,
                      border: "1px solid var(--state-danger-bg)",
                      background: reportSent ? "var(--state-disabled-bg)" : "linear-gradient(180deg, var(--state-danger-bg), var(--bg-card))",
                      cursor: reportSent ? "not-allowed" : "pointer",
                      fontWeight: 950,
                      color: "var(--state-danger-fg)",
                      boxShadow: "0 12px 26px var(--overlay-faint)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <Siren size={16} strokeWidth={2.4} />
                    {reportSent ? t('common.sending') : t('library.report.send')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

  );
}
  


function LibraryContent() {
  const { t, showAlert, profile } = useGlobal();
  const catalog = useLibraryCatalog();
            // Declaración correcta de viewingUserId tras userId
          // --- ESTADOS Y REFS FALTANTES ---
          const [openItemId, setOpenItemId] = useState<number | null>(null);
          const [currentPage, setCurrentPage] = useState(1);
          const [pageJumpInput, setPageJumpInput] = useState("1");
          // Desktop grid uses 5 columns; keep page size multiple of 5
          // so intermediate pages don't end with half-empty rows.
          const ITEMS_PER_PAGE = LIBRARY_ITEMS_PER_PAGE;
          const libraryShellRef = useRef<HTMLDivElement | null>(null);
          const isViewingOtherUser = false;
        // --- ESTADOS DE FILTRO Y BÚSQUEDA ---
        const [fStatus, setFStatus] = useState<StatusFilter>("all");
        const [fGroup, setFGroup] = useState<number | "all">("all");
        const [fAlbum, setFAlbum] = useState<number | "all" | string>("all");
        const [fCollectionKind, setFCollectionKind] = useState<LibraryCollectionKind>("all");
        const [fVersion, setFVersion] = useState<string | "all">("all");
        const [fMember, setFMember] = useState<string | "all">("all");
        const [fUnit, setFUnit] = useState<UnitFilter>("all");
        const [fPobKind, setFPobKind] = useState<"all" | "regular" | "pob">("all");
        const [fInBinder, setFInBinder] = useState(false);
        const [fMultiQty, setFMultiQty] = useState(false);
        const catalogRawRef = useRef<any[]>([]);
        const catalogItemsRef = useRef<ItemRow[]>([]);
        const catalogLoadedRef = useRef(false);
        const catalogLoadGenRef = useRef(0);
        const vacantItemIdsRef = useRef<Set<number>>(new Set());
        const catalogRef = useRef(catalog);
        catalogRef.current = catalog;
        const [selectMode, setSelectMode] = useState(false);
        const [selectedIds, setSelectedIds] = useState<number[]>([]);
        const [removalByItem, setRemovalByItem] = useState<Record<number, string>>({});
        const [lockedByItem, setLockedByItem] = useState<Record<number, string>>({});
        const [personalItems, setPersonalItems] = useState<ItemRow[]>([]);
        const [convertingId, setConvertingId] = useState<number | null>(null);
        const [catalogMembers, setCatalogMembers] = useState<{ slug: string; name: string; group_id: number | null }[]>([]);
        const [bulkOpen, setBulkOpen] = useState(false);
        const [binderAskOpen, setBinderAskOpen] = useState(false);
        const [placeOpen, setPlaceOpen] = useState(false);
        const [placePieces, setPlacePieces] = useState<Array<{ itemId: number; memberId: number | null }>>([]);
        const [bulkSaving, setBulkSaving] = useState(false);
        const [bulkDraft, setBulkDraft] = useState<Record<PersistStatus, number>>({ have: 1, wtt: 0, wts: 0, on_its_way: 0, wishlist: 0 });
        const [q, setQ] = useState("");
        const librarySearchParams = useSearchParams();
        useEffect(() => {
          const qParam = librarySearchParams.get("q");
          if (qParam != null) setQ(qParam);
          const groupParam = librarySearchParams.get("group");
          if (groupParam && /^\d+$/.test(groupParam)) setFGroup(Number(groupParam));
          const albumParam = librarySearchParams.get("album");
          if (albumParam && /^\d+$/.test(albumParam)) setFAlbum(Number(albumParam));
        }, [librarySearchParams]);
        const [isMobileViewport, setIsMobileViewport] = useState(false);
        const [viewportWidth, setViewportWidth] = useState(1280);
        const [showFiltersPanel, setShowFiltersPanel] = useState(false);
      // --- ESTADOS Y FNS FALTANTES PARA SCOPE ---
      // uParam: parámetro de usuario de la URL (simulación)
      const uParam = null;
      const [email, setEmail] = useState<string | null>(null);
      const [userId, setUserId] = useState<string | null>(null);
      const [scanOpen, setScanOpen] = useState(false);
      const [myBiasIds, setMyBiasIds] = useState<number[]>([]);
      // viewingUserId debe estar disponible en el render
      const viewingUserId = userId;
      const [items, setItems] = useState<ItemRow[]>([]);
      const [folderTree, setFolderTree] = useState<FolderTreeCatalog>({ albums: [] });
      const [groupNameById, setGroupNameById] = useState<Record<number, string>>({});
      const [albumById, setAlbumById] = useState<Record<number, { name: string; release_date: string | null; group_id: number | null }>>({});
      const [cardFace, setCardFace] = useState<Record<number, "front" | "back">>({});
      const [pageFace, setPageFace] = useState<"front" | "back">("front");
      const [openInfoById, setOpenInfoById] = useState<Record<number, boolean>>({});
    // --- TIPOS Y ESTADOS FALTANTES PARA SCOPE ---
    type UnitFilter = "all" | "single" | "unit" | "ot8";
    const [placedByItem, setPlacedByItem] = useState<Record<number, number>>({});
    const [placedReady, setPlacedReady] = useState(false);
    const [invByItem, setInvByItem] = useState<Record<number, StatusCounts>>({});
    const [colabData, setColabData] = useState({ asunto: "", email: "", mensaje: "", adjunto: "", originKind: "albums", originTitle: "", originGroup: "", originMember: "" });
    const [sendingColab, setSendingColab] = useState(false);
    const [colabFile, setColabFile] = useState<File | null>(null);
    const [showColabModal, setShowColabModal] = useState(false);
    const closeColab = useCallback(() => setShowColabModal(false), []);
    useOverlayDismiss(showColabModal, closeColab);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [expectedPages, setExpectedPages] = useState<number | null>(null);
    const [catalogSort, setCatalogSort] = useState<"default" | "album" | "stock_date" | "price" | "status">("default");
    const [stockDateByItem, setStockDateByItem] = useState<Record<number, number>>({});
    const [priceScoreByItem, setPriceScoreByItem] = useState<Record<number, number>>({});
    const [error, setError] = useState<string | null>(null);
    const [status, setStatus] = useState<string>("");
  const router = useRouter();
  const pathname = usePathname(); // 👈 AÑADE ESTO
  const topBtnStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 16px",
    borderRadius: 999, // Botones más redondeados
    border: "1px solid var(--color-border)", // Borde rosa
    background: "var(--bg-card)",
    color: "var(--color-primary)", // Texto morado
    fontWeight: 900,
    fontSize: 14,
    cursor: "pointer",
    textDecoration: "none",
    boxShadow: "0 4px 12px color-mix(in srgb, var(--color-primary) 15%, transparent)", // Sombra rosada
    transition: "all 0.2s ease"
  };

  // ...existing code...

const readWttOffer = useCallback((itemId: number) => {
  try {
    const raw = localStorage.getItem(`binder:wttOffer:${itemId}`);
    if (!raw) return { qty: 0, ids: [] as number[] };
    const parsed = JSON.parse(raw);
    const qty = Number(parsed?.qty ?? 0);
    const ids = Array.isArray(parsed?.ids)
      ? parsed.ids.filter((x: any) => Number.isFinite(Number(x))).map((x: any) => Number(x))
      : [];
    return { qty: Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0, ids };
  } catch {
    return { qty: 0, ids: [] as number[] };
  }
}, []);

const writeWttOffer = useCallback((itemId: number, qty: number, ids: number[]) => {
  try {
    const cleanQty = Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;
    const cleanIds = Array.isArray(ids) ? ids.filter((x) => Number.isFinite(Number(x))).map(Number) : [];
    if (!cleanQty && !cleanIds.length) {
      localStorage.removeItem(`binder:wttOffer:${itemId}`);
      return;
    }
    localStorage.setItem(`binder:wttOffer:${itemId}`, JSON.stringify({ qty: cleanQty, ids: cleanIds }));
  } catch {}
}, []);

const [wttOfferByItem, setWttOfferByItem] = useState<Record<number, number[]>>({});
const [wttOfferQtyByItem, setWttOfferQtyByItem] = useState<Record<number, number>>({});
const [wttOfferOpen, setWttOfferOpen] = useState(false);
const [wttOfferForId, setWttOfferForId] = useState<number | null>(null);
const [wttOfferDraft, setWttOfferDraft] = useState<number[]>([]);
const [wttOfferQtyDraft, setWttOfferQtyDraft] = useState<number>(0);
const [wttOfferFiltersOpen, setWttOfferFiltersOpen] = useState(false);
const [wttOfferQ, setWttOfferQ] = useState("");
const wttOfferQRef = useRef<HTMLInputElement | null>(null);
const [wttOfferGroup, setWttOfferGroup] = useState<number | "">("");
const [wttOfferAlbum, setWttOfferAlbum] = useState<number | "">("");
const [wttOfferVersion, setWttOfferVersion] = useState<string>("");
const [wttOfferMember, setWttOfferMember] = useState<string>("");
const [wttOfferUnit, setWttOfferUnit] = useState<UnitFilter>("all");

const loadPlacedAcrossBinder = useCallback(async (uid: string) => {
  const pageSize = 1000;
  const chunkSize = 80;

  const fetchAll = async <T,>(
    run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message?: string } | null }>,
  ) => {
    const rows: T[] = [];
    for (let from = 0; ; from += pageSize) {
      const res = await run(from, from + pageSize - 1);
      if (res.error) return null;
      const batch = res.data ?? [];
      rows.push(...batch);
      if (batch.length < pageSize) break;
    }
    return rows;
  };

  const binders = await fetchAll<{ id: number }>((from, to) =>
    supabase.from("binders").select("id").eq("user_id", uid).order("id", { ascending: true }).range(from, to),
  );
  if (!binders) return;

  const binderIds = binders.map((row) => Number(row.id)).filter((id) => Number.isFinite(id));
  const pageIds: number[] = [];
  for (let i = 0; i < binderIds.length; i += chunkSize) {
    const chunk = binderIds.slice(i, i + chunkSize);
    const pages = await fetchAll<{ id: number }>((from, to) =>
      supabase.from("binder_pages").select("id").in("binder_id", chunk).range(from, to),
    );
    if (!pages) return;
    for (const row of pages) {
      const id = Number(row.id);
      if (Number.isFinite(id)) pageIds.push(id);
    }
  }

  const counts: Record<number, number> = {};
  for (let i = 0; i < pageIds.length; i += chunkSize) {
    const chunk = pageIds.slice(i, i + chunkSize);
    const slots = await fetchAll<{ item_id: number | null }>((from, to) =>
      supabase.from("page_slots").select("item_id").in("page_id", chunk).range(from, to),
    );
    if (!slots) return;
    for (const row of slots) {
      const itemId = Number(row.item_id);
      if (!Number.isFinite(itemId) || itemId <= 0) continue;
      counts[itemId] = (counts[itemId] ?? 0) + 1;
    }
  }

  setPlacedByItem(counts);
  setPlacedReady(true);
}, []);

const rebuildInvMap = useCallback((rows: UserItemStatusRow[]) => {
  const next: Record<number, StatusCounts> = {};
  for (const row of rows) {
    const itemId = row.item_id;
    const qty = Number(row.qty ?? 0);
    const qn = Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;

    if (!next[itemId]) next[itemId] = emptyCounts();
    const key = persistToCountsKey(row.status);
    next[itemId][key] = qn;
  }
  setInvByItem(next);
}, []);
// --- NUEVA FUNCIÓN DEL BUZÓN ---
  const handleSubmitColab = async () => {
    if (!colabData.asunto || !colabData.mensaje || !colabData.email || !colabData.originTitle.trim() || !colabData.originGroup.trim() || !colabData.originMember.trim()) {
      return showAlert(t('common.error'), t('library.colab_modal.error_fields'));
    }
    
    if (colabFile) {
      const problem = colabFileError(colabFile, t);
      if (problem) return showAlert(t('common.error'), problem);
    }

    try {
      setSendingColab(true);
      const { data: { user } } = await supabase.auth.getUser();
      let fileUrl = "";
      if (colabFile) {
        if (!user?.id) return showAlert(t('common.error'), t('library.colab_modal.file_login'));
        fileUrl = await uploadColabAttachment(colabFile, user.id);
      }
      const adjuntos = [fileUrl, colabData.adjunto.trim()].filter(Boolean).join("\n");

      const { data: created, error } = await supabase.from('buzon_colaboraciones').insert({
        user_id: user?.id,
        asunto: colabData.asunto,
        email: colabData.email,
        mensaje: withOriginMessage(originKindLabel(colabData.originKind, t), colabData, colabData.mensaje),
        adjuntos,
        status: 'pendiente'
      }).select("id").maybeSingle();

      if (error) throw error;
      if (created?.id) void pingAdminInbox("buzon", created.id);

      showAlert(t('library.colab_modal.success_title'), t('library.colab_modal.success_msg'));
      setShowColabModal(false);
      setColabFile(null);
      setColabData({ asunto: "", email: "", mensaje: "", adjunto: "", originKind: "albums", originTitle: "", originGroup: "", originMember: "" });
    } catch (e: any) {
      showAlert(t('library.colab_modal.error_title'), t('library.colab_modal.error_msg') + e.message);
    } finally {
      setSendingColab(false);
    }
  };
const applyInvMeta = (rows: UserItemStatusRow[]) => {
  rebuildInvMap(rows);
  const dates: Record<number, number> = {};
  const scores: Record<number, number> = {};
  for (const row of rows) {
    const ts = Date.parse(String(row.updated_at || ""));
    if (Number.isFinite(ts)) dates[row.item_id] = Math.max(dates[row.item_id] ?? 0, ts);
    const fiat = Number(row.price) || 0;
    const koins = Number(row.price_koins) || 0;
    const score = Math.max(0, fiat) * 1_000_000 + Math.max(0, koins);
    scores[row.item_id] = Math.max(scores[row.item_id] ?? 0, score);
  }
  setStockDateByItem(dates);
  setPriceScoreByItem(scores);
};

const loadAll = useCallback(async (opts?: { silent?: boolean }) => {
  const silent = Boolean(opts?.silent);
  if (!silent) {
    setLoading(true);
    setStatus("Leyendo sesión...");
  }
  setError(null);

  const PAGE = 1000;
  const itemSelect = "id, name, image_url, back_image_url, group_id, album_id, type, version, version_name, member";

  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  const targetUid = uParam ?? user?.id ?? null;

  if (user) {
    setEmail(user.email ?? null);
    setUserId(user.id);
  } else {
    setEmail(null);
    setUserId(null);
    setMyBiasIds([]);
  }

  const fetchOwnedRows = async () => {
    if (!targetUid) return [] as any[];
    const statusRows: UserItemStatusRow[] = [];
    for (let from = 0; ; from += PAGE) {
      let invRes: { error: { message?: string } | null; data: unknown[] | null } = await supabase
        .from("user_item_statuses")
        .select("id, user_id, item_id, status, qty, updated_at, price, price_koins")
        .eq("user_id", targetUid)
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1);
      if (invRes.error && String(invRes.error.message || "").toLowerCase().includes("price_koins")) {
        invRes = await supabase
          .from("user_item_statuses")
          .select("id, user_id, item_id, status, qty, updated_at, price")
          .eq("user_id", targetUid)
          .order("id", { ascending: true })
          .range(from, from + PAGE - 1);
      }
      if (invRes.error || !invRes.data?.length) break;
      statusRows.push(...(invRes.data as UserItemStatusRow[]));
      if (invRes.data.length < PAGE) break;
    }
    if (statusRows.length) applyInvMeta(statusRows);
    else applyInvMeta([]);

    const ownedIds = [
      ...new Set(
        statusRows
          .map((row) => Number(row.item_id))
          .filter((id) => Number.isFinite(id) && id > 0),
      ),
    ];
    const ownedItemRows: any[] = [];
    for (let i = 0; i < ownedIds.length; i += 200) {
      const chunk = ownedIds.slice(i, i + 200);
      const { data, error } = await supabase.from("items").select(itemSelect).in("id", chunk);
      if (error || !data?.length) continue;
      ownedItemRows.push(...data);
    }
    return ownedItemRows;
  };

  // Silent refresh after WTS/WTT: only inventory — never wipe the catalog (that was the 1+ min blank).
  if (silent && catalogLoadedRef.current) {
    const ownedItemRows = await fetchOwnedRows();
    if (targetUid) void loadPlacedAcrossBinder(targetUid);
    const seen = new Set(catalogRawRef.current.map((r) => Number(r.id)));
    for (const row of ownedItemRows) {
      const id = Number(row?.id);
      if (!Number.isFinite(id) || seen.has(id)) continue;
      seen.add(id);
      catalogRawRef.current.push(row);
    }
    const itemsData = mapCatalogItemRows(catalogRawRef.current, catalogRef.current).sort((a, b) => a.id - b.id);
    catalogItemsRef.current = itemsData;
    setItems(itemsData);
    return;
  }

  const loadGen = ++catalogLoadGenRef.current;
  catalogLoadedRef.current = false;
  setLoadingMore(true);

  const personalRowsTask = (async () => {
    const rows: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from("items")
        .select(itemSelect)
        .eq("version", "personal")
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error || !data?.length) break;
      rows.push(...data);
      if (data.length < PAGE) break;
    }
    return rows;
  })();

  const treePromise = (async () => {
    try {
      if (typeof window !== "undefined") {
        const cached = sessionStorage.getItem(FOLDER_TREE_CACHE_KEY);
        if (cached) {
          const tree = JSON.parse(cached) as FolderTreeCatalog;
          if (tree && Array.isArray(tree.albums)) setFolderTree(tree);
        }
      }
    } catch {
      /* ignore */
    }
    try {
      const treeRes = await fetch("/api/folder-tree-catalog");
      if (treeRes.ok) {
        const tree = (await treeRes.json()) as FolderTreeCatalog;
        if (tree && Array.isArray(tree.albums)) {
          setFolderTree(tree);
          try {
            sessionStorage.setItem(FOLDER_TREE_CACHE_KEY, JSON.stringify(tree));
          } catch {
            /* quota */
          }
        }
      }
    } catch {
      /* catálogo de carpetas opcional */
    }
  })();

  const groupsPromise = supabase.from("groups").select("id, name");
  const membersPromise = (async () => {
    const rows: { slug: string; name: string; group_id: number | null }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("members").select("slug, name, group_id").range(from, from + 999);
      if (error || !data?.length) break;
      for (const row of data) {
        rows.push({
          slug: String(row.slug || "").trim().toLowerCase(),
          name: String(row.name || "").trim(),
          group_id: Number.isFinite(Number(row.group_id)) ? Number(row.group_id) : null,
        });
      }
      if (data.length < 1000) break;
    }
    setCatalogMembers(rows.filter((row) => row.slug && row.name));
  })();
  const albumsPromise = supabase.from("albums").select("id, name, release_date, group_id");

  if (user && !silent) {
    setStatus("Cargando tu stock...");
    const { data: biasData } = await supabase.from("user_biases").select("member_id").eq("user_id", user.id);
    if (biasData) setMyBiasIds(biasData.map((b) => Number(b.member_id)));
  } else if (!user && !uParam && !silent) {
    setStatus("Modo catálogo: inicia sesión para gestionar tu stock");
  }

  if (user && !uParam && targetUid) {
    void (async () => {
      try {
        const owned = new Set<number>();
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await supabase
            .from("user_item_statuses")
            .select("item_id")
            .eq("user_id", targetUid)
            .range(from, from + PAGE - 1);
          if (error || !data?.length) break;
          for (const row of data) {
            const id = Number(row.item_id);
            if (id > 0) owned.add(id);
          }
          if (data.length < PAGE) break;
        }
        const rows = await personalRowsTask;
        setPersonalItems(mapCatalogItemRows(rows, catalogRef.current, true).filter((it) => owned.has(it.id)));
      } catch {
        /* las personalizadas no bloquean el catálogo */
      }
    })();
  } else if (!targetUid) {
    setPersonalItems([]);
  }

  if (targetUid) void loadPlacedAcrossBinder(targetUid);

  const noticeTask = (async () => {
    const empty = { removal: {} as Record<number, string>, locked: {} as Record<number, string>, vacant: new Set<number>() };
    if (!user || uParam) return empty;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) return empty;
      const noticeRes = await fetch("/api/catalog-removals/mine", { headers: { Authorization: `Bearer ${token}` } });
      if (!noticeRes.ok) return empty;
      const notice = (await noticeRes.json()) as {
        items?: { id: number; executeAt: string }[];
        lockedItems?: { id: number; executeAt: string }[];
        vacantItemIds?: number[];
      };
      const removal: Record<number, string> = {};
      for (const row of notice.items || []) removal[Number(row.id)] = String(row.executeAt || "");
      const locked: Record<number, string> = {};
      for (const row of notice.lockedItems || []) locked[Number(row.id)] = String(row.executeAt || "");
      return { removal, locked, vacant: new Set((notice.vacantItemIds || []).map(Number).filter((id) => id > 0)) };
    } catch {
      return empty;
    }
  })();

  // Stock first so "Tengo" / WTS / WTT are complete in seconds, not after the 10k crawl.
  const [ownedItemRows, notice, first] = await Promise.all([
    fetchOwnedRows(),
    noticeTask,
    supabase.from("items").select(itemSelect).order("id", { ascending: true }).range(0, PAGE - 1),
  ]);
  setRemovalByItem(notice.removal);
  setLockedByItem(notice.locked);
  vacantItemIdsRef.current = notice.vacant;
  const dropVacant = (rows: ItemRow[]) => {
    const vacant = vacantItemIdsRef.current;
    return vacant.size ? rows.filter((it) => !vacant.has(it.id)) : rows;
  };
  if (first.error) {
    setError(first.error.message);
    setLoading(false);
    setLoadingMore(false);
    return;
  }

  const seenIds = new Set<number>();
  const all: any[] = [];
  const pushRows = (rows: any[] | null | undefined) => {
    for (const row of rows || []) {
      const id = Number(row?.id);
      if (!Number.isFinite(id) || seenIds.has(id)) continue;
      seenIds.add(id);
      all.push(row);
    }
  };
  const replaceRows = (rows: any[] | null | undefined) => {
    const indexById = new Map<number, number>();
    all.forEach((row, index) => indexById.set(Number(row?.id), index));
    for (const row of rows || []) {
      const id = Number(row?.id);
      if (!Number.isFinite(id)) continue;
      const existing = indexById.get(id);
      if (existing == null) {
        indexById.set(id, all.length);
        seenIds.add(id);
        all.push(row);
      } else {
        all[existing] = row;
      }
    }
  };
  pushRows(ownedItemRows);
  pushRows(first.data);
  const reuseStableItems = (itemsData: ItemRow[]) => {
    const prevById = new Map(catalogItemsRef.current.map((it) => [it.id, it]));
    return itemsData.map((it) => {
      const prev = prevById.get(it.id);
      if (
        prev &&
        prev.image_url === it.image_url &&
        prev.back_image_url === it.back_image_url &&
        prev.source_image_url === it.source_image_url
      ) {
        return prev;
      }
      return it;
    });
  };

  const paintItems = (itemsData: ItemRow[]) => {
    if (catalogLoadGenRef.current !== loadGen) return;
    const stable = reuseStableItems(itemsData).sort((a, b) => a.id - b.id);
    catalogItemsRef.current = stable;
    setItems(stable);
    setCardFace((prev) => {
      const next = { ...prev };
      stable.forEach((it) => {
        if (!next[it.id]) next[it.id] = "front";
      });
      return next;
    });
  };

  catalogRawRef.current = all.slice();
  paintItems(dropVacant(mapCatalogItemRows(all, catalogRef.current)));
  setLoadingMore(true);
  setLoading(false);
  if (!silent) setStatus(user ? "Stock listo — cargando catálogo…" : "Cargando catálogo…");

  // Catalog completion must NOT wait on folder-tree (slow disk walk). That only feeds filters.
  void treePromise;
  void membersPromise;

  const restPromise = (async () => {
    // One same-origin fetch. Yield while mapping so first-page images keep loading/painting.
    let lastMessage = "error de red";
    for (let attempt = 0; attempt < 4; attempt++) {
      if (catalogLoadGenRef.current !== loadGen) return;
      try {
        const localHost =
          typeof window !== "undefined" &&
          (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
        const res = await fetch("/api/library-items-catalog?all=1", { cache: localHost ? "no-store" : "default" });
        if (!res.ok) {
          lastMessage = `HTTP ${res.status}`;
        } else {
          const json = (await res.json()) as { rows?: any[]; count?: number; error?: string };
          if (json.error) {
            lastMessage = json.error;
          } else {
            if (catalogLoadGenRef.current !== loadGen) return;
            replaceRows(json.rows ?? []);
            catalogRawRef.current = all.slice();

            // Two rAFs: let the browser commit the first paint and start image requests.
            await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
            if (catalogLoadGenRef.current !== loadGen) return;

            const rawAll = catalogRawRef.current;
            const mapped: ItemRow[] = [];
            const MAP_CHUNK = 400;
            for (let i = 0; i < rawAll.length; i += MAP_CHUNK) {
              if (catalogLoadGenRef.current !== loadGen) return;
              mapped.push(...mapCatalogItemRows(rawAll.slice(i, i + MAP_CHUNK), catalogRef.current));
              if (i + MAP_CHUNK < rawAll.length) {
                await new Promise<void>((r) => setTimeout(r, 0));
              }
            }
            if (catalogLoadGenRef.current !== loadGen) return;
            paintItems(dropVacant(mapped));
            catalogLoadedRef.current = true;
            if (!silent) setStatus(user ? "Inventario listo ✅" : "Catálogo listo ✅");
            setLoadingMore(false);
            return;
          }
        }
      } catch (e: unknown) {
        lastMessage = e instanceof Error ? e.message : "error de red";
      }
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
    if (catalogLoadGenRef.current !== loadGen) return;
    setError(`Catálogo incompleto: ${lastMessage}`);
    paintItems(dropVacant(mapCatalogItemRows(all, catalogRef.current)));
    setLoadingMore(false);
  })();

  const [gRes, aRes] = await Promise.all([groupsPromise, albumsPromise]);
  if (catalogLoadGenRef.current === loadGen) {
    if (!gRes.error && gRes.data) {
      const map: Record<number, string> = {};
      gRes.data.forEach((g: any) => {
        map[g.id] = (g.name ?? `Grupo ${g.id}`).trim();
      });
      setGroupNameById(map);
    }
    if (!aRes.error && aRes.data) {
      const map: Record<number, { name: string; release_date: string | null; group_id: number | null }> = {};
      aRes.data.forEach((a: any) => {
        map[a.id] = {
          name: (a.name ?? `Álbum ${a.id}`).trim(),
          release_date: a.release_date ?? null,
          group_id: Number.isFinite(Number(a.group_id)) ? Number(a.group_id) : null,
        };
      });
      setAlbumById(map);
    }
  }

  void restPromise.then(() => {
    if (catalogLoadGenRef.current !== loadGen) return;
    if (!(user && !uParam)) {
      setRemovalByItem({});
      setLockedByItem({});
      setPersonalItems([]);
    }
  });
}, [loadPlacedAcrossBinder, rebuildInvMap, uParam]);
useEffect(() => {
  // eslint-disable-next-line react-hooks/set-state-in-effect
  loadAll().catch((e: any) => {
    setError(e?.message ?? "Error cargando la library");
    setLoading(false);
    setLoadingMore(false);
  });
}, [loadAll]);
useEffect(() => {
  let cancelled = false;
  const localHost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  fetch("/api/library-items-catalog?meta=1", { cache: localHost ? "no-store" : "default" })
    .then((res) => (res.ok ? res.json() : null))
    .then((json: { photocardsPages?: number; inclusionsPages?: number } | null) => {
      if (cancelled || !json) return;
      const pages = catalog === "inclusions" ? json.inclusionsPages : json.photocardsPages;
      if (typeof pages === "number" && pages > 0) setExpectedPages(pages);
    })
    .catch(() => {});
  return () => {
    cancelled = true;
  };
}, [catalog]);
// Remap when catalog tab changes without re-crawling 10k rows.
useEffect(() => {
  if (!catalogRawRef.current.length) return;
  const vacant = vacantItemIdsRef.current;
  const mapped = mapCatalogItemRows(catalogRawRef.current, catalog);
  const next = (vacant.size ? mapped.filter((it) => !vacant.has(it.id)) : mapped).sort((a, b) => a.id - b.id);
  catalogItemsRef.current = next;
  setItems(next);
}, [catalog]);
useEffect(() => {
  const onDown = (e: MouseEvent) => {
    const path = (e.composedPath?.() ?? []) as Array<EventTarget>;

    const clickedInfoOrToggle = path.some((node) => {
      if (!(node instanceof HTMLElement)) return false;
      return node.dataset.infoPanel === "1" || node.dataset.infoToggle === "1";
    });

    if (clickedInfoOrToggle) return;

    // En cualquier otro click: cierra TODAS las infos
    setOpenInfoById({});
  };

  document.addEventListener("mousedown", onDown);
  return () => document.removeEventListener("mousedown", onDown);
}, []);
const flipWholePage = useCallback(() => {
  const nextFace: "front" | "back" = pageFace === "front" ? "back" : "front";
  setPageFace(nextFace);

  setCardFace((prev) => {
    const next = { ...prev };
    for (const it of items) next[it.id] = nextFace;
    return next;
  });
}, [pageFace, items]);
const opts = useMemo(
  () => ({ fStatus, fGroup, fCollectionKind, fAlbum, fVersion, fMember, fUnit, fPobKind, q }),
  [fStatus, fGroup, fCollectionKind, fAlbum, fVersion, fMember, fUnit, fPobKind, q]
);

const fAlbumMatchingIds = useMemo(() => {
  if (fAlbum === "all") return "all" as const;
  if (typeof fAlbum === "string") return new Set<number>();
  const selectedKey = libraryAlbumDedupeKey(albumById[fAlbum]);
  const ids = new Set<number>([fAlbum]);
  if (!selectedKey) return ids;
  for (const [idStr, album] of Object.entries(albumById)) {
    const id = Number(idStr);
    if (!Number.isFinite(id) || id <= 0) continue;
    if (libraryAlbumDedupeKey(album) === selectedKey) ids.add(id);
  }
  return ids;
}, [fAlbum, albumById]);

function itemBelongsToFolderAlbum(it: ItemRow, folder: FolderTreeAlbum): boolean {
  const albumName = it.album_id != null ? albumById[it.album_id]?.name ?? "" : "";
  if (albumName && folderAlbumMatchesTitle(folder, albumName)) return true;
  const raw = String(it.source_image_url || it.image_url || "").split("?")[0];
  let url = raw.toLowerCase();
  try {
    url = decodeURIComponent(raw).toLowerCase();
  } catch {
    /* keep raw */
  }
  const urlKey = compactFolderKey(url);
  const titleKey = compactFolderKey(folder.album_title);
  const slugKey = compactFolderKey(folder.album_slug);
  const inPath = Boolean((titleKey && urlKey.includes(titleKey)) || (slugKey && urlKey.includes(slugKey)));
  if (!inPath) return false;
  if (folder.source === "events") return url.includes("/events/") && !/\/tours?\b/i.test(url);
  if (folder.source === "tours") {
    const tourish = /\/tours?\b|run[\s._-]*it/i.test(url);
    if (!tourish) return false;
    return (
      inPath ||
      urlKey.includes("runit") ||
      compactFolderKey(folder.album_title).includes("runit") ||
      compactFolderKey(folder.album_slug).includes("runit")
    );
  }
  if (folder.source === "merch") {
    return url.includes("/merch/") || /japanese[-_]?md/i.test(url);
  }
  if (folder.source === "pop-ups") return /pop[\s_%-]*ups?/i.test(url);
  if (folder.source === "memberships") return url.includes("/memberships/");
  if (folder.source === "collabs") return url.includes("/collabs/");
  if (folder.source === "seasons-greetings") {
    const isSgPath = url.includes("seasons-greetings") || url.includes("/others/");
    if (!isSgPath) return false;
    if (folder.region === "japan") {
      return (
        url.includes("/japanese/") ||
        url.includes("airful") ||
        url.includes("your-hero") ||
        url.includes("/s318") ||
        url.includes("2026-force")
      );
    }
    if (folder.region === "korea") {
      return url.includes("/korean/") && !url.includes("/japanese/");
    }
    if (folder.region === "taiwan") return url.includes("taiwan");
    return true;
  }
  if (folder.source === "other") return true;
  return (
    url.includes("/albums/") ||
    url.includes("/album/") ||
    url.includes("/photocards/korean-album/") ||
    url.includes("/photocards/japanese-albums/") ||
    url.includes("/photocards/taiwanese-albums/") ||
    url.includes("/photocards/korean-albums/") ||
    url.includes("/photocards/japanese-album/")
  );
}

function itemMatchesCollectionKind(it: ItemRow, kind: LibraryCollectionKind): boolean {
  if (String(it.version || "") === "personal") return kind === "personal";
  if (kind === "personal") return false;
  if (kind === "all") return true;
  if (itemLibraryCollectionKind({ ...it, image_url: it.source_image_url || it.image_url }) === kind) return true;
  if (it.album_id != null) {
    const albumName = albumById[it.album_id]?.name ?? "";
    if (albumName && dbAlbumCollectionKind(albumName) === kind) return true;
  }
  return false;
}

function itemMatchesAlbumFilter(it: ItemRow, selected: number | "all" | string) {
  if (selected === "all") return true;
  if (typeof selected === "string") {
    const folder = findFolderAlbumByFilterKey(folderTree, selected);
    if (!folder) return false;
    return itemBelongsToFolderAlbum(it, folder);
  }
  if (it.album_id == null) return false;
  if (fAlbumMatchingIds === "all") return it.album_id === selected;
  return fAlbumMatchingIds.has(it.album_id);
}

function matchesForOptions(
  it: ItemRow,
  counts: StatusCounts,
  opts: {
    fStatus: StatusFilter;
    fGroup: number | "all";
    fCollectionKind: LibraryCollectionKind;
    fAlbum: number | "all" | string;
  }
) {
  // STATUS
  if (opts.fStatus !== "all") {
    if (opts.fStatus === "have" && counts.have <= 0) return false;
    if (opts.fStatus === "wts" && counts.wts <= 0) return false;
    if (opts.fStatus === "wtt" && counts.wtt <= 0) return false;
    if (opts.fStatus === "on_its_way" && counts.on_its_way <= 0) return false;
    if (opts.fStatus === "wish" && counts.wish <= 0) return false;
  }

  // GROUP
  if (opts.fGroup !== "all" && (it.group_id ?? null) !== opts.fGroup) return false;

  if (!itemMatchesCollectionKind(it, opts.fCollectionKind)) return false;

  // ALBUM
  if (!itemMatchesAlbumFilter(it, opts.fAlbum)) return false;

  return true;
}
const universeForMember = useMemo(() => {
  return items.filter((it) => {
    const counts = invByItem[it.id] ?? emptyCounts();

    // status + group + album
    if (!matchesForOptions(it, counts, { fStatus, fGroup, fCollectionKind, fAlbum })) return false;

    // version (solo si está seleccionada)
    if (fVersion !== "all" && !folderVersionMatches(it.version, fVersion)) return false;

    return true;
  });
}, [items, invByItem, fStatus, fGroup, fCollectionKind, fAlbum, fAlbumMatchingIds, fVersion, folderTree, albumById]);

const universeForGroup = useMemo(() => {
  return items.filter((it) =>
    matchesForOptions(it, invByItem[it.id] ?? emptyCounts(), { fStatus, fGroup: "all", fAlbum: "all", fCollectionKind: "all" })
  );
}, [items, invByItem, fStatus]);

const universeForAlbum = useMemo(() => {
  return items.filter((it) => {
    if (fGroup !== "all" && (it.group_id ?? null) !== fGroup) return false;
    if (!itemMatchesCollectionKind(it, fCollectionKind)) return false;
    return true;
  });
}, [items, fGroup, fCollectionKind, albumById]);

const universeForVersion = useMemo(() => {
  return items.filter((it) =>
    matchesForOptions(it, invByItem[it.id] ?? emptyCounts(), { fStatus, fGroup, fAlbum, fCollectionKind })
  );
}, [items, invByItem, fStatus, fGroup, fAlbum, fCollectionKind, fAlbumMatchingIds, folderTree, albumById]);

const groupOptions = useMemo(() => {
  const s = new Set<number>();
  for (const it of universeForGroup) {
    const n = Number(it.group_id);
    if (Number.isFinite(n) && n > 0) s.add(n);
  }
  return Array.from(s).sort((a, b) => a - b);
}, [universeForGroup]);

const albumOptions = useMemo(() => {
  const removedAlbumKeys = new Set(folderTree.removedAlbumKeys || []);
  const idsFromItems = new Set<number>();
  for (const it of universeForAlbum) {
    const n = Number(it.album_id);
    if (Number.isFinite(n) && n > 0) idsFromItems.add(n);
  }

  const allKnownAlbumIds = Object.keys(albumById)
    .map((k) => Number(k))
    .filter((n) => Number.isFinite(n) && n > 0)
    .filter((id) => {
      const name = String(albumById[id]?.name ?? "");
      if (removedAlbumKeys.has(compactFolderKey(name))) return false;
      if (fCollectionKind === "personal") return false;
      if (!loadingMore && items.length > 0 && !idsFromItems.has(id)) return false;
      if (fCollectionKind === "all") return !isNonAlbumCollectionTitle(name);
      return dbAlbumCollectionKind(name) === fCollectionKind;
    });

  const ids =
    fGroup === "all"
      ? allKnownAlbumIds
      : allKnownAlbumIds.filter((id) => albumById[id]?.group_id === fGroup || idsFromItems.has(id));

  const selectedGroupName = fGroup === "all" ? null : groupNameById[fGroup] ?? null;
  const sortGroupName = !selectedGroupName || isStrayKidsGroupName(selectedGroupName) ? "Stray Kids" : selectedGroupName;
  const sortedIds = sortCollectionEntries(
    ids.map((id) => ({
      id,
      name: prettyAlbumDisplay(albumById[id]?.name ?? ""),
      releaseDate: albumById[id]?.release_date ?? null,
    })),
    { groupName: sortGroupName },
  ).map((row) => row.id);

  const seen = new Set<string>();
  return sortedIds.filter((id) => {
    const key = libraryAlbumDedupeKey(albumById[id]) || `id:${id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}, [universeForAlbum, albumById, fGroup, groupNameById, fCollectionKind, folderTree.removedAlbumKeys, loadingMore, items.length]);

const catalogAlbumNames = useMemo(() => {
  const names = new Set<string>();
  for (const it of items) {
    if (String(it.version || "") === "personal") continue;
    const albumName = it.album_id != null ? albumById[it.album_id]?.name ?? "" : "";
    if (albumName) names.add(albumName);
  }
  return [...names];
}, [items, albumById]);

const folderAlbumOptions = useMemo(() => {
  if (fCollectionKind === "personal") return [];
  const groupName = fGroup === "all" ? null : groupNameById[fGroup] ?? null;
  const albumOptionIdSet = new Set(albumOptions);
  const covered = new Set<string>();
  for (const id of albumOptions) {
    const name = albumById[id]?.name ?? "";
    const k = compactFolderKey(name);
    if (k) covered.add(k);
    const dk = collectionOptionDedupeKey(prettyAlbumDisplay(name), albumById[id]?.release_date ?? null);
    if (dk) covered.add(dk);
  }
  const extra: FolderTreeAlbum[] = [];
  for (const f of folderTree.albums) {
    if (!folderMatchesLibraryGroup(f, groupName)) continue;
    if (catalog === "inclusions" && !folderIsLibraryInclusionsCollection(f)) continue;
    if (catalog === "photocards" && !folderIsLibraryPhotocardsCollection(f)) continue;
    if (fCollectionKind !== "all" && folderLibraryCollectionKind(f) !== fCollectionKind) continue;
    const hasCatalogItems = catalogAlbumNames.some((albumName) => folderAlbumMatchesTitle(f, albumName));
    const claimedByPersonal = personalItems.some((it) => {
      const albumName = it.album_id != null ? albumById[it.album_id]?.name ?? "" : "";
      if (albumName && folderAlbumMatchesTitle(f, albumName)) return true;
      const versionKey = compactFolderKey(it.version_name || "");
      if (!versionKey) return false;
      return [...f.photocardsVersions, ...f.pobVersions, ...f.inclusionVersions].some((version) => compactFolderKey(version) === versionKey);
    });
    if (!hasCatalogItems && claimedByPersonal) continue;
    const titleKey = compactFolderKey(f.album_title);
    const slugKey = compactFolderKey(f.album_slug);
    const dedupeKey = collectionOptionDedupeKey(f.album_title, null, f.region);
    const hideIfCoveredByAlbum =
      fCollectionKind === "all" || fCollectionKind === "albums" || fCollectionKind === "seasons-greetings";
    if (hideIfCoveredByAlbum) {
      if ((titleKey && covered.has(titleKey)) || (slugKey && covered.has(slugKey)) || (dedupeKey && covered.has(dedupeKey))) {
        continue;
      }
      const coveredByVisibleAlbum = Object.entries(albumById).some(([idStr, a]) => {
        const id = Number(idStr);
        if (!albumOptionIdSet.has(id)) return false;
        if (fGroup !== "all" && a.group_id !== fGroup) return false;
        return folderAlbumMatchesTitle(f, a.name);
      });
      if (coveredByVisibleAlbum) continue;
    }
    extra.push(f);
  }
  extra.sort((a, b) => a.album_title.localeCompare(b.album_title, "es", { sensitivity: "base", numeric: true }));
  return extra;
}, [folderTree, albumOptions, albumById, fGroup, groupNameById, catalog, fCollectionKind, items, personalItems, catalogAlbumNames]);

const albumMenuOptions = useMemo(() => {
  const selectedGroupName = fGroup === "all" ? null : groupNameById[fGroup] ?? null;
  const sortGroupName = !selectedGroupName || isStrayKidsGroupName(selectedGroupName) ? "Stray Kids" : selectedGroupName;
  const rows = [
    ...albumOptions.map((id) => ({
      value: String(id),
      name: prettyAlbumDisplay(albumById[id]?.name ?? `Álbum ${id}`),
      releaseDate: albumById[id]?.release_date ?? null,
      region: null as FolderTreeAlbum["region"] | null,
    })),
    ...folderAlbumOptions.map((folder) => ({
      value: folderAlbumFilterKey(folder),
      name: prettyAlbumDisplay(folder.album_title, folder.region),
      releaseDate: null as string | null,
      region: folder.region,
    })),
  ];
  return sortCollectionEntries(rows, { groupName: sortGroupName });
}, [albumOptions, folderAlbumOptions, albumById, fGroup, groupNameById]);

const collectionKindOptions = useMemo(() => {
  const present = new Set<Exclude<LibraryCollectionKind, "all">>();
  const groupName = fGroup === "all" ? null : groupNameById[fGroup] ?? null;
  for (const f of folderTree.albums) {
    if (!folderMatchesLibraryGroup(f, groupName)) continue;
    if (catalog === "inclusions" && !folderIsLibraryInclusionsCollection(f)) continue;
    if (catalog === "photocards" && !folderIsLibraryPhotocardsCollection(f)) continue;
    present.add(folderLibraryCollectionKind(f));
  }
  for (const it of items) {
    if (fGroup !== "all" && (it.group_id ?? null) !== fGroup) continue;
    present.add(itemLibraryCollectionKind({ ...it, image_url: it.source_image_url || it.image_url }));
  }
  for (const [idStr, album] of Object.entries(albumById)) {
    if (fGroup !== "all" && album.group_id !== fGroup) continue;
    present.add(dbAlbumCollectionKind(album.name));
    void idStr;
  }
  return [...LIBRARY_COLLECTION_KIND_ORDER.filter((k) => present.has(k)), "personal" as const];
}, [folderTree, items, albumById, fGroup, groupNameById, catalog]);

useEffect(() => {
  setFAlbum("all");
  setFVersion("all");
  setFPobKind("all");
}, [fCollectionKind]);

useEffect(() => {
  if (fAlbum === "all") return;
  if (typeof fAlbum === "string") {
    if (!folderAlbumOptions.some((f) => folderAlbumFilterKey(f) === fAlbum)) setFAlbum("all");
    return;
  }
  if (!albumOptions.includes(fAlbum)) setFAlbum("all");
}, [albumOptions, folderAlbumOptions, fAlbum]);

const selectedFolderAlbums = useMemo(() => {
  const groupName = fGroup === "all" ? null : groupNameById[fGroup] ?? null;
  if (typeof fAlbum === "string" && fAlbum !== "all") {
    const hit = findFolderAlbumByFilterKey(folderTree, fAlbum);
    return hit && folderMatchesLibraryGroup(hit, groupName) ? [hit] : [];
  }
  if (typeof fAlbum === "number") {
    const name = albumById[fAlbum]?.name ?? "";
    return folderTree.albums.filter(
      (f) => folderMatchesLibraryGroup(f, groupName) && folderAlbumMatchesTitle(f, name),
    );
  }
  return [];
}, [fAlbum, folderTree, fGroup, groupNameById, albumById]);

const versionOptions = useMemo(() => {
  const s = new Set<string>();
  for (const it of universeForVersion) {
    if (fPobKind !== "all" && pobKindFromItem(it) !== fPobKind) continue;
    const v = (it.version ?? "").trim();
    if (v) s.add(v);
  }
  const personalVersionKeys = new Set(
    personalItems.map((it) => compactFolderKey(it.version_name || "")).filter(Boolean),
  );
  const catalogVersionKeys = new Set(
    universeForVersion
      .filter((it) => String(it.version || "") !== "personal")
      .map((it) => compactFolderKey(it.version || ""))
      .filter(Boolean),
  );
  const fromFolders = selectedFolderAlbums.flatMap((f) => {
    if (catalog === "inclusions") return f.inclusionVersions;
    const pobFolders = [
      ...f.pobVersions,
      ...f.photocardsVersions.filter((version) => isPobVersionSlug(version)),
    ];
    if (fPobKind === "pob") return pobFolders;
    if (fPobKind === "regular") return f.photocardsVersions.filter((version) => !isPobVersionSlug(version));
    return [...f.photocardsVersions, ...f.pobVersions];
  }).filter((version) => {
    const key = compactFolderKey(version);
    if (key && catalogVersionKeys.has(key)) return true;
    if (key && personalVersionKeys.has(key)) return false;
    return true;
  });
  return mergeVersionLabels(Array.from(s), fromFolders);
}, [universeForVersion, fPobKind, selectedFolderAlbums, catalog, personalItems]);
useEffect(() => {
  if (fVersion === "all") return;
  if (!versionOptions.some((v) => folderVersionMatches(v, fVersion))) setFVersion("all");
}, [versionOptions, fVersion]);
// ===== MIEMBROS (8 fijos, pero dependientes del resto de filtros) =====
const memberNames = useMemo(() => {
  const map: Record<string, string> = {};
  for (const member of catalogMembers) map[member.slug] = member.name;
  return map;
}, [catalogMembers]);
const versionPrettyBySlug = useMemo(() => {
  const map: Record<string, string> = {};
  for (const item of items) {
    const pretty = String(item.version_name || "").trim();
    if (item.version && pretty) map[item.version] = pretty;
  }
  return map;
}, [items]);
const memberOptionsFixed = useMemo(
  () => {
    const base = [
      { value: "bang-chan", label: memberNames["bang-chan"] || "Bang Chan" },
      { value: "lee-know", label: memberNames["lee-know"] || "Lee Know" },
      { value: "changbin", label: memberNames.changbin || "Changbin" },
      { value: "hyunjin", label: memberNames.hyunjin || "Hyunjin" },
      { value: "han", label: memberNames.han || "Han" },
      { value: "felix", label: memberNames.felix || "Felix" },
      { value: "seungmin", label: memberNames.seungmin || "Seungmin" },
      { value: "in", label: memberNames.in || "I.N" },
    ];
    const seen = new Set(base.map((row) => row.value));
    for (const member of catalogMembers) {
      if (seen.has(member.slug)) continue;
      if (fGroup !== "all" && member.group_id !== fGroup) continue;
      seen.add(member.slug);
      base.push({ value: member.slug, label: member.name });
    }
    return base;
  },
  [catalogMembers, memberNames, fGroup]
);

const availableMemberSet = useMemo(() => {
  const set = new Set<string>();

  for (const it of universeForMember) {
    for (const m of memberOptionsFixed) {
      if (memberMatches(it.member, m.value)) set.add(m.value);
    }
  }

  return set;
}, [universeForMember, memberOptionsFixed]);
const memberOptions = useMemo(() => {
  return memberOptionsFixed.filter((m) => availableMemberSet.has(m.value));
}, [memberOptionsFixed, availableMemberSet]);


function itemSearchExtra(it: ItemRow) {
  const albumName = it.album_id != null ? albumById[it.album_id]?.name ?? "" : "";
  const groupName = it.group_id != null ? groupNameById[it.group_id] ?? "" : "";
  const kind = collectionKindForItem(it, albumName);
  const kindWords: Record<Exclude<LibraryCollectionKind, "all">, string> = {
    albums: "album albums",
    "seasons-greetings": "seasons greetings season greeting",
    tours: "tour tours gira",
    merch: "merch merchandise",
    "pop-ups": "pop up popup popups",
    memberships: "membership memberships membresia",
    collabs: "collab collabs colaboracion",
    events: "event events evento eventos",
    other: "other otros",
    personal: "personal personalizada personalizadas",
  };
  return [groupName, albumName, prettyAlbumDisplay(albumName), kind.replace(/-/g, " "), collectionKindLabel(kind, t), kindWords[kind]].join(" ");
}

// ✅ BÚSQUEDA DESDE 1 CARÁCTER (sin exigir 4)
function matchesAllExcept(
  it: ItemRow,
  counts: StatusCounts,
skip: "status" | "group" | "album" | "version" | "member" | "unit" | "pobKind" | "q",  opts: {
    fStatus: StatusFilter;
    fGroup: number | "all";
    fAlbum: number | "all" | string;
    fVersion: string | "all";
    fMember: string | "all";
    fUnit: UnitFilter;
    fPobKind: "all" | "regular" | "pob";
    q: string;
  }
) {
  // STATUS
  if (skip !== "status" && opts.fStatus !== "all") {
    if (opts.fStatus === "have" && counts.have <= 0) return false;
    if (opts.fStatus === "wts" && counts.wts <= 0) return false;
    if (opts.fStatus === "wtt" && counts.wtt <= 0) return false;
    if (opts.fStatus === "on_its_way" && counts.on_its_way <= 0) return false;
    if (opts.fStatus === "wish" && counts.wish <= 0) return false;
  }

  // GROUP
  if (skip !== "group" && opts.fGroup !== "all" && (it.group_id ?? null) !== opts.fGroup) return false;

  // ALBUM
  if (skip !== "album" && !itemMatchesAlbumFilter(it, opts.fAlbum)) return false;

  // VERSION
  if (skip !== "version" && opts.fVersion !== "all" && !folderVersionMatches(it.version, opts.fVersion)) return false;

    // MEMBER (1 de los 8, pero debe incluir duos/ot8)
  if (skip !== "member" && opts.fMember !== "all") {
    if (!memberMatches(it.member, opts.fMember)) return false;
  }
  
// TIPO (single / unit / ot8)
if (skip !== "unit" && opts.fUnit !== "all") {
  const ut = unitTypeFromMember(it.member);
  if (ut !== opts.fUnit) return false;
}
if (skip !== "pobKind" && opts.fPobKind !== "all") {
  if (pobKindFromItem(it) !== opts.fPobKind) return false;
}
  // SEARCH
  if (skip !== "q") {
    const tokens = normText(opts.q).split(/\s+/).filter(Boolean);
    if (tokens.length > 0) {
      if (!matchesQuery(it, opts.q, itemSearchExtra(it))) return false;
    }
  }

  return true;
}
const placedCountByTwinKey = useMemo(() => {
  const map = new Map<string, number>();
  for (const row of items) {
    const n = placedByItem[row.id] ?? 0;
    if (!n) continue;
    const key = catalogTwinKey(row);
    map.set(key, (map.get(key) ?? 0) + n);
  }
  return map;
}, [items, placedByItem]);

const placedTwinKeys = useMemo(() => {
  const keys = new Set<string>();
  if (!placedReady) return keys;
  for (const it of items) {
    if ((placedByItem[it.id] ?? 0) > 0) keys.add(catalogTwinKey(it));
  }
  return keys;
}, [items, placedByItem, placedReady]);

const filtered = useMemo(() => {
  const source = fCollectionKind === "personal" ? personalItems : items;
  const list = source.filter((it) => {
    const counts = invByItem[it.id] ?? emptyCounts();

    if (fStatus !== "all") {
      if (fStatus === "have" && counts.have <= 0) return false;
      if (fStatus === "wts" && counts.wts <= 0) return false;
      if (fStatus === "wtt" && counts.wtt <= 0) return false;
      if (fStatus === "on_its_way" && counts.on_its_way <= 0) return false;
      if (fStatus === "wish" && counts.wish <= 0) return false;
    }

    if (fGroup !== "all" && (it.group_id ?? null) !== fGroup) return false;
    if (!itemMatchesCollectionKind(it, fCollectionKind)) return false;
    if (!itemMatchesAlbumFilter(it, fAlbum)) return false;
    if (fVersion !== "all" && !folderVersionMatches(it.version, fVersion)) return false;

    if (fMember !== "all") {
      if (!memberMatches(it.member, fMember)) return false;
    }

    if (fUnit !== "all") {
  const ut = unitTypeFromMember(it.member);
  if (ut !== fUnit) return false;
}
    if (fPobKind !== "all") {
      if (pobKindFromItem(it) !== fPobKind) return false;
    }

    if (fInBinder && placedReady) {
      if (!placedTwinKeys.has(catalogTwinKey(it))) return false;
    }
    if (fMultiQty) {
      const owned =
        (counts.have || 0) + (counts.wtt || 0) + (counts.wts || 0) + (counts.on_its_way || 0);
      if (owned <= 1) return false;
    }

    if (q.trim() && !matchesQuery(it, q, itemSearchExtra(it))) return false;
    return true;
  });
  const named = list.map((it) => ({
    ...it,
    album_name: it.album_id != null ? albumById[it.album_id]?.name ?? null : null,
  }));
  const unique = dedupeCatalogTwins(named, (id) => {
    const counts = invByItem[id] ?? emptyCounts();
    return counts.have + counts.wtt + counts.wts + counts.on_its_way + counts.wish;
  });
  if (catalogSort === "default") {
    return [...unique].sort((a, b) => compareLibraryCatalogOrder(a, b, albumById));
  }
  const copy = [...unique];
  copy.sort((a, b) => {
    if (catalogSort === "album") {
      const an = a.album_id != null ? albumById[a.album_id]?.name ?? "" : "";
      const bn = b.album_id != null ? albumById[b.album_id]?.name ?? "" : "";
      const c = an.localeCompare(bn, undefined, { sensitivity: "base" });
      if (c) return c;
      return String(a.version || "").localeCompare(String(b.version || ""), undefined, { sensitivity: "base" });
    }
    if (catalogSort === "stock_date") {
      return (stockDateByItem[b.id] ?? 0) - (stockDateByItem[a.id] ?? 0);
    }
    if (catalogSort === "status") {
      const ra = stockStatusRank(invByItem[a.id]);
      const rb = stockStatusRank(invByItem[b.id]);
      if (ra !== rb) return ra - rb;
      return String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" });
    }
    return (priceScoreByItem[b.id] ?? 0) - (priceScoreByItem[a.id] ?? 0);
  });
  return copy;
}, [items, personalItems, invByItem, q, fStatus, fGroup, fCollectionKind, fAlbum, fAlbumMatchingIds, fVersion, fMember, fUnit, fPobKind, fInBinder, fMultiQty, placedByItem, placedReady, placedTwinKeys, folderTree, albumById, groupNameById, catalogSort, stockDateByItem, priceScoreByItem]);

  const selectedFolderHasNoItems = useMemo(() => {
    if (fAlbum === "all" && fCollectionKind === "all" && fVersion === "all" && fPobKind === "all") return false;
    return !items.some((it) => {
      if (!itemMatchesCollectionKind(it, fCollectionKind)) return false;
      if (!itemMatchesAlbumFilter(it, fAlbum)) return false;
      if (fVersion !== "all" && !folderVersionMatches(it.version, fVersion)) return false;
      if (fPobKind !== "all" && pobKindFromItem(it) !== fPobKind) return false;
      return true;
    });
  }, [items, fAlbum, fCollectionKind, fVersion, fPobKind, folderTree, albumById, fAlbumMatchingIds]);

  const showContributeEmpty = useMemo(() => {
    if (fCollectionKind === "personal") return false;
    if (!selectedFolderHasNoItems) return false;
    if (q.trim()) return false;
    return true;
  }, [selectedFolderHasNoItems, q, fCollectionKind]);

  const contributeFolderLabel = useMemo(() => {
    const folderHit = typeof fAlbum === "string" ? findFolderAlbumByFilterKey(folderTree, fAlbum) : undefined;
    const albumLabel =
      typeof fAlbum === "string"
        ? formatCollectionOptionLabel(
            prettyAlbumDisplay(folderHit?.album_title ?? "", folderHit?.region),
            null,
            folderHit?.region,
          )
        : typeof fAlbum === "number"
          ? formatCollectionOptionLabel(prettyAlbumDisplay(albumById[fAlbum]?.name ?? ""), albumById[fAlbum]?.release_date ?? null)
          : "";
    const versionLabel = fVersion !== "all" ? prettyVersionLabel(fVersion, versionPrettyBySlug[fVersion]) : "";
    const pobLabel =
      catalog === "photocards" && fPobKind !== "all"
        ? fPobKind === "pob"
          ? t("library.filters.pob")
          : t("library.filters.regular")
        : "";
    return [albumLabel, pobLabel, versionLabel].filter(Boolean).join(" · ");
  }, [fAlbum, fVersion, fPobKind, folderTree, albumById, catalog, t, versionPrettyBySlug]);

  const openColabModal = (prefillFolder = false) => {
    setColabData((d) => ({
      ...d,
      email: email ?? d.email,
      asunto:
        prefillFolder && contributeFolderLabel
          ? t("common.contribute_empty_subject").replace("{{folder}}", contributeFolderLabel)
          : d.asunto,
    }));
    setColabFile(null);
    setShowColabModal(true);
  };
 // Resetea a la página 1 cada vez que cambias un filtro o buscas algo
  useEffect(() => {
    setCurrentPage(1);
  }, [fStatus, fGroup, fAlbum, fVersion, fMember, fUnit, fPobKind, fInBinder, fMultiQty, q]);
useEffect(() => {
  if (typeof window === "undefined") return;
  const syncViewport = () => {
    setViewportWidth(window.innerWidth);
    const mobile = window.innerWidth <= 1023;
    setIsMobileViewport(mobile);
    if (!mobile) setShowFiltersPanel(false);
  };
  syncViewport();
  window.addEventListener("resize", syncViewport);
  return () => window.removeEventListener("resize", syncViewport);
}, []);

const persistWttQty = useCallback(
    async (itemId: number, value: number) => {
      if (!requireLoggedIn(userId, showAlert, t)) return;
      if (isViewingOtherUser) return;
      if (!Number.isFinite(itemId) || itemId <= 0) return;
      const qty = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
      
      const offerIds = wttOfferByItem[itemId] ?? readWttOffer(itemId).ids ?? []; // 👈 ¡Rescatamos los IDs!

     // 👇 RECUPERAMOS LOS DATOS DEL PASO 1 👇
          const wttComment = localStorage.getItem(`binder:wttMessage:${itemId}`) || "";
          const countryVal = localStorage.getItem(`binder:market:${itemId}`) || "España";

          if (qty > 0) {
            const up = await supabase
              .from("user_item_statuses")
              .upsert(
                [{ 
                  user_id: userId, 
                  item_id: itemId, 
                  status: "wtt", 
                  qty, 
                  wtt_ids: offerIds, 
                  market_comment: wttComment, 
                  origin_country: countryVal 
                }] as any, 
                { onConflict: "user_id,item_id,status" }
              );
            if (up.error) return;
            await avisarFavoritos(userId!, 'market_id', itemId);
          } else {
        const del = await supabase
          .from("user_item_statuses")
          .delete()
          .eq("user_id", userId)
          .eq("item_id", itemId)
          .eq("status", "wtt");
        if (del.error) return;
      }
      setInvByItem((prev) => ({
        ...prev,
        [itemId]: { ...(prev?.[itemId] ?? emptyCounts()), wtt: qty },
      }));
    },
    [userId, isViewingOtherUser, wttOfferByItem, readWttOffer, supabase, emptyCounts]
  );
const [wtsListingModalOpen, setWtsListingModalOpen] = useState(false);
const [wtsListingItemId, setWtsListingItemId] = useState<number | null>(null);
// 2. AÑADE ESTOS DOS ESTADOS NUEVOS PARA EL MODAL WTT
  const [wttListingModalOpen, setWttListingModalOpen] = useState(false);
  const [wttListingItemId, setWttListingItemId] = useState<number | null>(null);
const openWttOfferModal = useCallback(
  (itemId: number) => {
    if (isViewingOtherUser) return;
    setWttOfferForId(itemId);
    const stored = readWttOffer(itemId);
    const storedIds = wttOfferByItem[itemId] ?? stored.ids;
    const storedQty = wttOfferQtyByItem[itemId] ?? stored.qty;
    setWttOfferDraft((storedIds ?? []).slice(0, 10));
    setWttOfferQtyDraft(Number.isFinite(storedQty) ? Math.max(0, Math.floor(storedQty)) : 0);
    setWttOfferQ("");
    setWttOfferGroup("");
    setWttOfferAlbum("");
    setWttOfferVersion("");
    setWttOfferMember("");
    setWttOfferUnit("all");
    setWttOfferFiltersOpen(false);
    setWttOfferOpen(true);
  },
  [isViewingOtherUser, readWttOffer, wttOfferByItem, wttOfferQtyByItem]
);

const wttVersionOptions = useMemo(() => {
  return Array.from(
    new Set(
      items
        .filter((candidate) => {
          if (candidate.id === wttOfferForId) return false;
          const counts = invByItem[candidate.id] ?? emptyCounts();
          if (totalOwnedQtyFromCounts(counts) > 0) return false;
          if (wttOfferGroup !== "" && candidate.group_id !== wttOfferGroup) return false;
          if (wttOfferAlbum !== "" && candidate.album_id !== wttOfferAlbum) return false;
          if (wttOfferMember.trim() && !memberMatches(candidate.member, wttOfferMember)) return false;
          if (wttOfferUnit !== "all" && unitTypeFromMember(candidate.member) !== wttOfferUnit) return false;
          return true;
        })
        .map((candidate) => (candidate.version ?? "").trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
}, [items, wttOfferForId, invByItem, wttOfferGroup, wttOfferAlbum, wttOfferMember, wttOfferUnit]);

const compactGridColumns = useMemo(() => {
  if (viewportWidth <= 360) return 2;
  if (viewportWidth <= 480) return 3;
  if (viewportWidth <= 1024) return 4;
  return 0;
}, [viewportWidth]);



const saveWttOfferDraft = useCallback(async () => {
      if (wttOfferForId == null) return;
      const cappedDraft = wttOfferDraft.slice(0, 10);
      // Forzamos mínimo 1 si hay cartas elegidas
      const qty = cappedDraft.length > 0 ? Math.max(1, wttOfferQtyDraft) : 0;
      const nextIds = qty > 0 ? cappedDraft : [];

      // 1. Guardar localmente
      setWttOfferByItem((prev) => ({ ...prev, [wttOfferForId]: nextIds }));
      setWttOfferQtyByItem((prev) => ({ ...prev, [wttOfferForId]: qty }));
      writeWttOffer(wttOfferForId, qty, nextIds);

      // 2. PUBLICAR EN SUPABASE DIRECTAMENTE (El Guardar y Publicar real)
      const { data: auth } = await supabase.auth.getUser();
      if (auth?.user && qty > 0) {
        const wttComment = localStorage.getItem(`binder:wttMessage:${wttOfferForId}`) || "";
        const countryVal = localStorage.getItem(`binder:market:${wttOfferForId}`) || "España";

        await supabase.from("user_item_statuses").upsert({
          user_id: auth.user.id,
          item_id: wttOfferForId,
          status: "wtt",
          qty: qty,
          wtt_ids: nextIds,
          market_comment: wttComment,
          origin_country: countryVal,
          updated_at: new Date().toISOString()
        }, { onConflict: "user_id,item_id,status" });
        
        await avisarFavoritos(auth.user.id, 'market_id', wttOfferForId);
      }

      // 3. Cerrar el picker correctamente en la Library
      setWttOfferOpen(false);
    }, [wttOfferForId, wttOfferDraft, wttOfferQtyDraft, writeWttOffer]);
useEffect(() => {
    if (!wttOfferOpen) return;
    requestAnimationFrame(() => wttOfferQRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setWttOfferOpen(false); // Cierra con Esc
      } else if (e.key === "Enter") {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        
        // Si el usuario está escribiendo texto en el buscador, no cerramos de golpe
        if (tag === "input" || tag === "textarea") return;
        
        e.preventDefault();
        e.stopPropagation();
        saveWttOfferDraft(); // Guarda con Enter
      }
    };
    
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [wttOfferOpen, saveWttOfferDraft]);
useEffect(() => {
  if (openItemId == null) return;
  const wttQty = wttOfferQtyByItem[openItemId] ?? readWttOffer(openItemId).qty ?? 0;
  if (wttQty > 0) return;

  const hasSelection = (wttOfferByItem[openItemId]?.length ?? 0) > 0;
  if (!hasSelection) return;

  setWttOfferByItem((prev) => ({ ...prev, [openItemId]: [] }));
  setWttOfferQtyByItem((prev) => ({ ...prev, [openItemId]: 0 }));
  writeWttOffer(openItemId, 0, []);
}, [openItemId, wttOfferByItem, wttOfferQtyByItem, readWttOffer, writeWttOffer]);

const commitStockForItem = useCallback(
  async (itemId: number, next: Record<PersistStatus, number>) => {
    if (!requireLoggedIn(userId, showAlert, t)) return;
    if (!Number.isFinite(itemId) || itemId <= 0) {
      showAlert(t("library.removal_locked_title") || "Catálogo", "Esta pieza sale de las carpetas locales y aún no tiene ficha para guardar stock.");
      return;
    }
    setError(null); 

    // 1. Limpieza de datos: aseguramos que todo sea número y >= 0
    const cleaned: Record<PersistStatus, number> = {
      have: Math.max(0, Math.floor(next.have ?? 0)),
      wtt: Math.max(0, Math.floor(next.wtt ?? 0)),
      wts: Math.max(0, Math.floor(next.wts ?? 0)),
      on_its_way: Math.max(0, Math.floor(next.on_its_way ?? 0)),
      wishlist: Math.max(0, Math.floor(next.wishlist ?? 0)),
    };
    const lockDate = lockedByItem[itemId];
    if (lockDate) {
      const prevCounts = invByItem[itemId] ?? emptyCounts();
      const owned = totalOwnedQtyFromCounts(prevCounts) > 0 || (placedByItem[itemId] ?? 0) > 0;
      const adding = cleaned.have + cleaned.wtt + cleaned.wts + cleaned.on_its_way > 0;
      if (!owned && adding) {
        const date = new Date(lockDate).toLocaleDateString(profile?.language === "en" ? "en" : "es", { day: "numeric", month: "long", year: "numeric" });
        showAlert(t("library.removal_locked_title"), t("library.removal_locked", { date }));
        return;
      }
    } 

    // 2. Lógica para detectar si se acaba de añadir a WTS (Venta)
    const prevCounts = invByItem[itemId] ?? emptyCounts(); 
    const prevWts = Number(prevCounts?.wts ?? 0); 
    const nextWts = Number(cleaned.wts ?? 0); 
    const becameWts = prevWts === 0 && nextWts > 0; 
    const prevWtt = Number(prevCounts?.wtt ?? 0);
    const nextWtt = Number(cleaned.wtt ?? 0);
    const becameWtt = prevWtt === 0 && nextWtt > 0;

    // 3. Preparar filas para UPSERT (las que tienen cantidad > 0)
   const upRows = (Object.keys(cleaned) as PersistStatus[])
        .filter((k) => cleaned[k] > 0)
        .map((k) => {
          // 👈 AÑADIDO: Si es WTT, metemos los ids. Si no, vacío.
         // 👇 MAGIA 2: Leemos los IDs directamente del disco duro
// Blindaje anti-borrados
          const extraData = k === "wtt" ? { 
            wtt_ids: readWttOffer(itemId).ids ?? [],
            market_comment: localStorage.getItem(`binder:wttMessage:${itemId}`) || "",
            origin_country: localStorage.getItem(`binder:market:${itemId}`) || "España"
          } : {};
                    return {
            user_id: userId,
            item_id: itemId,
            status: k,
            qty: cleaned[k],
            ...extraData // 👈 Se envía a Supabase
          };
        });

    if (upRows.length > 0) {
      const { error: upErr } = await supabase
        .from("user_item_statuses")
        .upsert(upRows, { onConflict: "user_id,item_id,status" }); 
      
      if (upErr) {
        const msg = String(upErr.message || "");
        const staleItem =
          upErr.code === "23503" ||
          /user_item_statuses_item_id_fkey/i.test(msg) ||
          (/foreign key/i.test(msg) && /item_id/i.test(msg));
        if (staleItem) {
          setItems((prev) => prev.filter((row) => row.id !== itemId));
          setInvByItem((prev) => {
            const nextMap = { ...prev };
            delete nextMap[itemId];
            return nextMap;
          });
          setError(t("library.stale_item_refresh"));
          void loadAll({ silent: true });
          return;
        }
        setError(upErr.message); 
        return;
      }
    }

    // 4. DELETE: Borrar los estados que el usuario ha puesto a 0
    const zeroStatuses = (Object.keys(cleaned) as PersistStatus[])
      .filter((k) => cleaned[k] === 0); 

    if (zeroStatuses.length > 0) {
      const { error: delErr } = await supabase
        .from("user_item_statuses")
        .delete()
        .eq("user_id", userId)
        .eq("item_id", itemId)
        .in("status", zeroStatuses); 
      
      if (delErr) {
        setError(delErr.message); 
        return;
      }
    }

    // 5. Actualizar estado local sincronizado
    setInvByItem((prev) => {
      const nextMap = { ...prev }; 
      nextMap[itemId] = {
        have: cleaned.have,
        wtt: cleaned.wtt,
        wts: cleaned.wts,
        on_its_way: cleaned.on_its_way,
        wish: cleaned.wishlist,
      }; 
      return nextMap; 
    });

    // 6. Lógica extra: WTS Modal y WTT Sync
    if (becameWts) { 
      setWtsListingItemId(itemId); 
      setWtsListingModalOpen(true); 
    }

    const existingIds = wttOfferByItem[itemId] ?? readWttOffer(itemId).ids; 
    if (cleaned.wtt > 0) {
      setWttOfferByItem((prev) => ({ ...prev, [itemId]: existingIds })); 
      setWttOfferQtyByItem((prev) => ({ ...prev, [itemId]: cleaned.wtt })); 
      writeWttOffer(itemId, cleaned.wtt, existingIds); 
      // Abrir modal WTT solo la primera vez que pasa de 0 a >0
      if (becameWtt) {
        setWttListingItemId(itemId);
        setWttListingModalOpen(true);
      }
    } else {
      setWttOfferByItem((prev) => ({ ...prev, [itemId]: [] })); 
      setWttOfferQtyByItem((prev) => ({ ...prev, [itemId]: 0 })); 
      writeWttOffer(itemId, 0, []); 
    }
  },
  [userId, invByItem, readWttOffer, wttOfferByItem, writeWttOffer, setWtsListingItemId, setWtsListingModalOpen, lockedByItem, placedByItem, profile?.language, showAlert, t, loadAll]
);

  const quickHave = useCallback((itemId: number) => {
    const counts = invByItem[itemId] ?? emptyCounts();
    void commitStockForItem(itemId, {
      have: counts.have + 1,
      wtt: counts.wtt,
      wts: counts.wts,
      on_its_way: counts.on_its_way,
      wishlist: counts.wish,
    });
  }, [commitStockForItem, invByItem]);

  const toggleSelected = useCallback((itemId: number) => {
    setSelectedIds((prev) => (prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]));
  }, []);

  const applyBulkStock = useCallback(async () => {
    if (!requireLoggedIn(userId, showAlert, t)) return;
    const positive = (Object.keys(bulkDraft) as PersistStatus[]).filter((key) => bulkDraft[key] > 0);
    if (!positive.length || !selectedIds.length) return;
    if (selectedIds.some((id) => id <= 0)) {
      showAlert(t("library.removal_locked_title") || "Catálogo", "Hay piezas de las carpetas locales que aún no tienen ficha para guardar stock.");
      return;
    }
    setBulkSaving(true);
    setError(null);
    const rows = selectedIds.flatMap((itemId) =>
      positive.map((status) => ({
        user_id: userId,
        item_id: itemId,
        status,
        qty: bulkDraft[status],
      })),
    );
    for (let i = 0; i < rows.length; i += 200) {
      const { error: upErr } = await supabase.from("user_item_statuses").upsert(rows.slice(i, i + 200), { onConflict: "user_id,item_id,status" });
      if (upErr) {
        setError(upErr.message);
        setBulkSaving(false);
        return;
      }
    }
    setInvByItem((prev) => {
      const nextMap = { ...prev };
      for (const itemId of selectedIds) {
        const current = nextMap[itemId] ?? emptyCounts();
        nextMap[itemId] = {
          ...current,
          have: positive.includes("have") ? bulkDraft.have : current.have,
          wtt: positive.includes("wtt") ? bulkDraft.wtt : current.wtt,
          wts: positive.includes("wts") ? bulkDraft.wts : current.wts,
          on_its_way: positive.includes("on_its_way") ? bulkDraft.on_its_way : current.on_its_way,
          wish: positive.includes("wishlist") ? bulkDraft.wishlist : current.wish,
        };
      }
      return nextMap;
    });
    setBulkSaving(false);
    setBulkOpen(false);
    setBinderAskOpen(true);
  }, [bulkDraft, selectedIds, showAlert, t, userId]);
// 👇 AÑADE ESTO (PASO 3) 👇
  const loadedPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const filtersAreDefault =
    fStatus === "all" &&
    fGroup === "all" &&
    fAlbum === "all" &&
    fCollectionKind === "all" &&
    fVersion === "all" &&
    fMember === "all" &&
    fUnit === "all" &&
    fPobKind === "all" &&
    !fInBinder &&
    !fMultiQty &&
    !q.trim();
  const pageCountPending = filtersAreDefault && loadingMore && !expectedPages;
  const totalPages =
    filtersAreDefault && loadingMore && expectedPages
      ? Math.max(loadedPages, expectedPages)
      : loadedPages;
  const reachablePages = loadingMore ? loadedPages : totalPages;
  const paginatedItems = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );
  useEffect(() => {
    setPageJumpInput(String(currentPage));
  }, [currentPage]);
  const goToTypedPage = useCallback(() => {
    const n = Number(pageJumpInput);
    if (!Number.isFinite(n) || String(pageJumpInput).trim() === "") {
      setPageJumpInput(String(currentPage));
      return;
    }
    const next = Math.max(1, Math.min(reachablePages, Math.trunc(n)));
    setCurrentPage(next);
    setPageJumpInput(String(next));
  }, [pageJumpInput, reachablePages, currentPage]);
  const paginationPageField = (
    fontSize: number,
    inputWidth: number,
    inputPadding: string,
    borderRadius: number
  ) => (
    <span
      className="catalog-pager-field"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        fontWeight: 900,
        color: "var(--color-primary)",
        fontSize,
        flexWrap: "nowrap",
        justifyContent: "center",
      }}
    >
      <span className="catalog-pager-label-before">{t("pagination.page_before")}</span>
      <input
        type="number"
        className="catalog-pager-input"
        aria-label={t("pagination.page_input_aria")}
        min={1}
        max={totalPages}
        value={pageJumpInput}
        onChange={(e) => setPageJumpInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") goToTypedPage();
        }}
        onBlur={goToTypedPage}
        style={{
          width: inputWidth,
          padding: inputPadding,
          borderRadius,
          border: "1px solid var(--color-border)",
          background: "var(--bg-card)",
          color: "var(--color-primary)",
          fontWeight: 900,
          textAlign: "center",
          outline: "none",
        }}
      />
      <span className="catalog-pager-slash" aria-hidden>/</span>
      <span className="catalog-pager-total">{totalPages}</span>
      <span className="catalog-pager-label-after">{t("pagination.page_after").replace("{total}", String(totalPages))}</span>
    </span>
  );
  const allLabel = useMemo(() => {
    const raw = String(t("common.all") || "Todos").trim();
    if (!raw) return "Todos";
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [t]);
  // 👆 HASTA AQUÍ 👆
 
  const handleWtsListingSaved = async () => {
    if (!userId || !wtsListingItemId || wtsListingItemId <= 0) return;
   
    // 1. Recuperamos los datos que el usuario escribió en el modal (guardados en localStorage)
    const priceValue = localStorage.getItem(`binder:price:${wtsListingItemId}`);
    const koinsValue = Math.max(0, parseInt(localStorage.getItem(`binder:priceKoins:${wtsListingItemId}`) || "0", 10) || 0);
    const currencyValue = localStorage.getItem(`binder:wtsCurrency:${wtsListingItemId}`) || "EUR";
    const countryValue = localStorage.getItem(`binder:wtsOrigin:${wtsListingItemId}`) || localStorage.getItem(`binder:market:${wtsListingItemId}`) || "España";
    const shippingValue = localStorage.getItem(`binder:shipping:${wtsListingItemId}`) || "Worldwide";
    const negotiableValue = localStorage.getItem(`binder:negotiable:${wtsListingItemId}`) === "true";
    const commentValue = localStorage.getItem(`binder:comment:${wtsListingItemId}`) || "";

    const payload: Record<string, unknown> = {
      user_id: userId,
      item_id: wtsListingItemId,
      status: "wts",
      qty: 1,
      price: priceValue ? parseFloat(priceValue.replace(",", ".")) : null,
      currency: currencyValue,
      origin_country: countryValue,
      shipping_to: shippingValue,
      wts_negotiable: negotiableValue,
      market_comment: withWtsKoinsMark(commentValue, koinsValue),
      price_koins: koinsValue > 0 ? koinsValue : null,
    };

    const { error } = await supabase
      .from("user_item_statuses")
      .upsert([payload] as any, { onConflict: "user_id,item_id,status" });

    let saveError = error;
    if (saveError && String(saveError.message || "").toLowerCase().includes("price_koins")) {
      const { price_koins: _k, ...withoutKoins } = payload;
      const retry = await supabase
        .from("user_item_statuses")
        .upsert([withoutKoins] as any, { onConflict: "user_id,item_id,status" });
      saveError = retry.error;
    }

    if (!saveError) {
      setWtsListingModalOpen(false);
      setStatus(t("library.status_marketplace_published"));
      if (wtsListingItemId != null) {
        setInvByItem((prev) => {
          const cur = prev[wtsListingItemId] ?? emptyCounts();
          return {
            ...prev,
            [wtsListingItemId]: { ...cur, wts: Math.max(1, cur.wts || 1) },
          };
        });
      }
      await avisarFavoritos(userId, 'market_id', wtsListingItemId);
      // Do not loadAll() — wiping the catalog here blanked the filter for ~1 min.
    } else {
      console.error("Error al publicar anuncio:", saveError.message);
    }
  };
  return (
    <div
      className="library-root"
      style={{
        minHeight: catalog === "inclusions" ? undefined : "100vh",
        backgroundColor: "var(--bg-main)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <AdRailLayout section="library">
      {/* CUERPO DE LA LIBRERIA (Con márgenes laterales preparados para publicidad) */}
      <div ref={libraryShellRef} className="library-shell" style={{ padding: catalog === "inclusions" ? "8px 40px 24px" : "24px 40px", display: "flex", justifyContent: "center", flex: 1, width: "100%" }}>
        <button
          type="button"
          data-tour="lib-open-wtt"
          tabIndex={-1}
          aria-hidden
          onClick={() => {
            const id = openItemId ?? items.find((it) => typeof it.id === "number")?.id ?? null;
            if (id == null) return;
            setWttListingItemId(id);
            setWttListingModalOpen(true);
          }}
          style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}
        />
        <button
          type="button"
          data-tour="lib-open-wts"
          tabIndex={-1}
          aria-hidden
          onClick={() => {
            const id = openItemId ?? items.find((it) => typeof it.id === "number")?.id ?? null;
            if (id == null) return;
            setWtsListingItemId(id);
            setWtsListingModalOpen(true);
          }}
          style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}
        />
        <WtsListingModal
          open={wtsListingModalOpen}
          itemId={wtsListingItemId}
          onClose={() => setWtsListingModalOpen(false)}
          onSaved={handleWtsListingSaved}
        />
        <WttListingModal
          open={wttListingModalOpen}
          itemId={wttListingItemId}
          initialPublicMessage={
            wttListingItemId != null && typeof window !== "undefined"
              ? localStorage.getItem(`binder:wttMessage:${wttListingItemId}`) || ""
              : ""
          }
          onSavePublicMessage={(itemId: number, value: string) => {
            if (typeof window !== "undefined") {
              localStorage.setItem(`binder:wttMessage:${itemId}`, value);
            }
          }}
          onClose={() => {
            setWttListingModalOpen(false);
          }}
          onSaved={() => {
            setWttListingModalOpen(false);
            if (wttListingItemId) {
              openWttOfferModal(wttListingItemId);
            }
          }}
        />
        {/* CONTENEDOR CENTRAL: Limitado a 1120px para dejar hueco a los lados */}
        <div className="library-main-column" style={{ width: "100%", maxWidth: 1120, display: "flex", flexDirection: "column", gap: 20 }}>
          {error && <div style={{ color: "crimson", textAlign: "center", fontWeight: 900 }}>{t("common.error")}: {error}</div>}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <BindersShortcut />
          </div>
          {loading && <CatalogLoadingFun />}

          {isMobileViewport && showFiltersPanel && (
            <button
              type="button"
              className="mobile-sheet-backdrop"
              aria-label={t("common.close") || "Cerrar"}
              onClick={() => setShowFiltersPanel(false)}
            />
          )}
          <div
            className={`library-filters-grid${showFiltersPanel ? " library-filters-grid--open" : ""}`}
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
              background: "var(--bg-soft)",
              padding: 16,
              borderRadius: 16,
              border: "1px solid var(--color-border)",
              display: loading ? "none" : "grid",
            }}
          >
            {isMobileViewport && (
            <div className="mobile-filter-sheet-head">
              <strong>{t("common.filters") || "Filtros"}</strong>
              <button
                type="button"
                onClick={() => setShowFiltersPanel(false)}
                style={{ border: "none", background: "transparent", color: "var(--text-main)", cursor: "pointer", padding: 6, display: "inline-flex" }}
                aria-label={t("common.close") || "Cerrar"}
              >
                <X size={18} />
              </button>
            </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><ArrowUpDown size={13} /> {t("common.sort_label") || "Ordenar"}</label>
              <select data-tour="lib-sort" value={catalogSort} onChange={(e) => setCatalogSort(e.target.value as typeof catalogSort)} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}>
                <option value="default">{t("common.sort_default") || "Por defecto"}</option>
                <option value="album">{t("common.sort_album") || "Por álbum"}</option>
                <option value="stock_date">{t("common.sort_stock_date") || "Fecha en tu stock"}</option>
                <option value="price">{t("common.sort_price") || "Por precio"}</option>
                <option value="status">{t("common.sort_status") || "Por estado"}</option>
              </select>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><Layers size={13} /> {t("binders.picker.status") || "Estado"}</label>
              <select data-tour="lib-status" value={fStatus} onChange={(e) => setFStatus(e.target.value as StatusFilter)} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}>
                <option value="all">{allLabel}</option>
                <option value="have">{t("binders.statuses.have")}</option>
                <option value="wts">{t("binders.statuses.wts")}</option>
                <option value="wtt">{t("binders.statuses.wtt")}</option>
                <option value="on_its_way">{t("binders.statuses.otw")}</option>
                <option value="wish">{t("binders.statuses.wishlist")}</option>
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><Users size={13} /> {t("binders.picker.group") || "Grupo"}</label>
              <select data-tour="lib-group" value={fGroup === "all" ? "all" : String(fGroup)} onChange={(e) => setFGroup(e.target.value === "all" ? "all" : Number(e.target.value))} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}>
                <option value="all">{allLabel}</option>
                {groupOptions.map((gid) => (
                  <option key={gid} value={String(gid)}>{groupNameById[gid] ?? `Grupo ${gid}`}</option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><Disc3 size={13} /> {t("library.filters.collection_kind") || t("binders.picker.collection") || "Colección"}</label>
              <select
                data-tour="lib-kind"
                value={fCollectionKind}
                onChange={(e) => setFCollectionKind(e.target.value as LibraryCollectionKind)}
                style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}
              >
                <option value="all">{allLabel}</option>
                {collectionKindOptions.map((kind) => (
                  <option key={kind} value={kind}>{collectionKindLabel(kind, t)}</option>
                ))}
              </select>
            </div>

            {fCollectionKind !== "all" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><Disc3 size={13} /> {collectionNameFilterLabel(fCollectionKind, t)}</label>
              <select value={fAlbum === "all" ? "all" : String(fAlbum)} onChange={(e) => {
                const v = e.target.value;
                if (v === "all") setFAlbum("all");
                else if (v.startsWith("folder:")) setFAlbum(v);
                else setFAlbum(Number(v));
              }} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}>
                <option value="all">{allLabel}</option>
                {albumMenuOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {formatCollectionOptionLabel(option.name, option.releaseDate, option.region ?? undefined)}
                  </option>
                ))}
              </select>
            </div>
            )}

            {catalog === "photocards" && (fCollectionKind === "all" || fCollectionKind === "albums" || fCollectionKind === "seasons-greetings") && (
            <div className="library-filter-field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><Gift size={13} /> {t("library.filters.pob_kind")}</label>
              <select data-tour="lib-pob" value={fPobKind} onChange={(e) => setFPobKind(e.target.value as "all" | "regular" | "pob")} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}>
                <option value="all">{allLabel}</option>
                <option value="regular">{t("library.filters.regular")}</option>
                <option value="pob">{t("library.filters.pob")}</option>
              </select>
            </div>
            )}

            {fCollectionKind !== "all" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><Layers size={13} /> {t("binders.picker.version") || "Versión"}</label>
              <select value={fVersion} onChange={(e) => setFVersion(e.target.value as string | "all")} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}>
                <option value="all">{allLabel}</option>
                {versionOptions.map((v) => (
                  <option key={v} value={v}>{prettyVersionLabel(v, versionPrettyBySlug[v])}</option>
                ))}
              </select>
            </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><User size={13} /> {t("binders.picker.member") || "Miembro"}</label>
              <select data-tour="lib-member" value={fMember === "all" ? "all" : String(fMember)} onChange={(e) => setFMember(e.target.value === "all" ? "all" : e.target.value)} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}>
                <option value="all">{allLabel}</option>
                {memberOptions.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={filterLabelStyle}><Layers size={13} /> {t("binders.picker.type") || "Tipo"}</label>
              <select data-tour="lib-type" value={fUnit} onChange={(e) => setFUnit(e.target.value as UnitFilter)} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", width: "100%" }}>
                <option value="all">{allLabel}</option>
                <option value="single">{t("binders.picker.type_selfie") || "Selfie"}</option>
                <option value="unit">{t("binders.picker.type_unit") || "Unit"}</option>
                <option value="ot8">OT8</option>
              </select>
            </div>

            {userId && (
            <div className="library-filter-checks">
              <label className="library-filter-check" style={{ ...filterLabelStyle, minHeight: 38, cursor: "pointer", flexWrap: "nowrap", alignItems: "flex-start" }}>
                <input
                  type="checkbox"
                  checked={fInBinder}
                  onChange={(e) => setFInBinder(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: "var(--color-primary)" }}
                />
                <span>{t("library.filters.placed_in_binders")}</span>
              </label>
              <label className="library-filter-check" style={{ ...filterLabelStyle, minHeight: 38, cursor: "pointer", flexWrap: "nowrap", alignItems: "flex-start" }}>
                <input
                  type="checkbox"
                  checked={fMultiQty}
                  onChange={(e) => setFMultiQty(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: "var(--color-primary)" }}
                />
                <span>{t("library.filters.multi_qty")}</span>
              </label>
            </div>
            )}
            {isMobileViewport && (
              <div className="library-filter-sheet-actions">
                <button
                  type="button"
                  data-kbd="cancel"
                  onClick={() => setShowFiltersPanel(false)}
                >
                  {t("common.close") || "Cerrar"}
                </button>
                <button
                  type="button"
                  data-kbd="confirm"
                  onClick={() => setShowFiltersPanel(false)}
                >
                  {t("common.apply") || "Aplicar"}
                </button>
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 10,
            }}
          >
            {/* Barra de búsqueda siempre visible */}
            <div style={{ position: "relative", flex: "1 1 180px", maxWidth: 340, minWidth: 0 }}>
              <Search size={15} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)", pointerEvents: "none" }} />
              <input
                data-tour="lib-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("library.search_placeholder") || "Buscar miembro, grupo, álbum, colección..."}
                style={{ padding: "8px 10px 8px 32px", borderRadius: 999, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", width: "100%", height: 42, boxShadow: "0 4px 12px var(--shadow-card)" }}
              />
            </div>
            {userId && !isViewingOtherUser && (
              <button
                type="button"
                onClick={() => setScanOpen(true)}
                style={{
                  height: 42,
                  padding: "0 14px",
                  borderRadius: 999,
                  border: "1px solid var(--color-border)",
                  background: "var(--bg-card)",
                  color: "var(--text-main)",
                  fontWeight: 900,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {t("binders.photo.scan")}
              </button>
            )}
            {userId && !isViewingOtherUser && (
              <button
                type="button"
                onClick={() => {
                  if (selectMode) {
                    setSelectMode(false);
                    setSelectedIds([]);
                    setBulkOpen(false);
                    setBinderAskOpen(false);
                    return;
                  }
                  setSelectMode(true);
                }}
                style={{
                  height: 42,
                  padding: "0 14px",
                  borderRadius: 999,
                  border: "1px solid var(--color-border)",
                  background: selectMode ? "var(--color-primary)" : "var(--bg-card)",
                  color: selectMode ? "#111" : "var(--text-main)",
                  fontWeight: 900,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {selectMode ? t("library.select_cancel") : t("library.select_many")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowFiltersPanel((v) => !v)}
              className="library-mobile-filters-toggle"
              title={showFiltersPanel ? (t("common.close") || "Cerrar") : (t("common.filters") || "Filtros")}
              aria-expanded={showFiltersPanel}
              style={{
                width: 42,
                height: 42,
                display: isMobileViewport ? "inline-flex" : "none",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid var(--color-border)",
                background: "var(--bg-card)",
                color: "var(--library-filter-label)",
                borderRadius: 999,
                cursor: "pointer",
                boxShadow: "0 8px 18px var(--shadow-card)",
              }}
            >
              <SlidersHorizontal size={16} />
            </button>
            {catalog === "photocards" && (
            <button
              type="button"
              data-tour="lib-colab"
              onClick={() => openColabModal(false)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 18px",
                borderRadius: 999,
                border: "1px solid var(--color-border)",
                background: "var(--bg-card)",
                color: "var(--color-primary)",
                fontWeight: 900,
                fontSize: 14,
                cursor: "pointer",
                boxShadow: "0 4px 14px color-mix(in srgb, var(--color-primary) 18%, transparent)",
              }}
            >
              <Handshake size={18} strokeWidth={2.2} aria-hidden />
              {t("library.colab_button")}
            </button>
            )}
          </div>

          {totalPages > 1 && !pageCountPending && (
            <div
              className="catalog-pager"
              style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: 20,
              marginTop: 10,
              marginBottom: 14,
            }}>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: currentPage === 1 ? "1px solid var(--state-disabled-border)" : "1px solid var(--color-border)",
                  background: currentPage === 1 ? "var(--state-disabled-bg)" : "white",
                  color: currentPage === 1 ? "var(--color-border)" : "var(--color-primary)",
                  fontWeight: 900,
                  cursor: currentPage === 1 ? "not-allowed" : "pointer",
                }}
              >
                {t("pagination.prev")}
              </button>

              {paginationPageField(14, 64, "8px 10px", 10)}

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(reachablePages, p + 1))}
                disabled={currentPage >= reachablePages}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: currentPage >= reachablePages ? "1px solid var(--state-disabled-border)" : "1px solid var(--color-border)",
                  background: currentPage >= reachablePages ? "var(--state-disabled-bg)" : "white",
                  color: currentPage >= reachablePages ? "var(--color-border)" : "var(--color-primary)",
                  fontWeight: 900,
                  cursor: currentPage >= reachablePages ? "not-allowed" : "pointer",
                }}
              >
                {t("pagination.next")}
              </button>
            </div>
          )}

          {selectMode && (
            <div style={{ position: "sticky", bottom: 12, zIndex: 20, marginTop: 12, display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "10px 12px", borderRadius: 16, border: "1px solid var(--color-border)", background: "var(--bg-card)", boxShadow: "0 10px 28px var(--shadow-card)" }}>
              <span style={{ fontWeight: 900 }}>{t("library.selected_count", { count: selectedIds.length })}</span>
              <button
                type="button"
                disabled={!selectedIds.length}
                onClick={() => {
                  setBulkDraft({ have: 1, wtt: 0, wts: 0, on_its_way: 0, wishlist: 0 });
                  setBulkOpen(true);
                }}
                style={{ height: 40, padding: "0 14px", borderRadius: 999, border: "none", background: "var(--color-primary)", color: "#111", fontWeight: 900, cursor: selectedIds.length ? "pointer" : "not-allowed", opacity: selectedIds.length ? 1 : 0.5 }}
              >
                {t("library.select_done")}
              </button>
            </div>
          )}

          {bulkOpen && (
            <div role="presentation" onClick={() => !bulkSaving && setBulkOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 100000, background: "var(--overlay-medium)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
              <div role="dialog" aria-modal="true" aria-label={t("library.bulk_title")} onClick={(event) => event.stopPropagation()} style={{ width: "min(420px, 100%)", borderRadius: 18, border: "1px solid var(--color-border)", background: "var(--bg-card)", padding: 16, display: "grid", gap: 12 }}>
                <h3 style={{ margin: 0 }}>{t("library.bulk_title")}</h3>
                <p style={{ margin: 0, color: "var(--text-muted)", lineHeight: 1.45 }}>{t("library.bulk_hint")}</p>
                <StockQtyRows draft={bulkDraft} disabled={bulkSaving} onDelta={(status, delta) => setBulkDraft((prev) => applyStockDelta(prev, status, delta))} t={t} />
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" disabled={bulkSaving} onClick={() => setBulkOpen(false)} style={{ height: 42, flex: "0 0 auto", padding: "0 14px", borderRadius: 12, border: "1px solid var(--color-border)", background: "var(--bg-main)", color: "var(--text-main)", fontWeight: 800, cursor: "pointer" }}>
                    {t("binders.photo.back")}
                  </button>
                  <button type="button" disabled={bulkSaving} onClick={() => void applyBulkStock()} style={{ height: 42, flex: 1, borderRadius: 12, border: "none", background: "var(--color-primary)", color: "#111", fontWeight: 900, cursor: bulkSaving ? "wait" : "pointer" }}>
                    {bulkSaving ? "…" : t("library.bulk_apply")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {binderAskOpen && (
            <div role="presentation" onClick={() => { setBinderAskOpen(false); setSelectMode(false); setSelectedIds([]); }} style={{ position: "fixed", inset: 0, zIndex: 100000, background: "var(--overlay-medium)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
              <div role="dialog" aria-modal="true" aria-label={t("library.bulk_binder_q")} onClick={(event) => event.stopPropagation()} style={{ width: "min(420px, 100%)", borderRadius: 18, border: "1px solid var(--color-border)", background: "var(--bg-card)", padding: 16, display: "grid", gap: 12 }}>
                <h3 style={{ margin: 0 }}>{t("library.bulk_binder_q")}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setBinderAskOpen(false);
                    setBulkOpen(true);
                  }}
                  style={{ height: 42, borderRadius: 12, border: "1px solid var(--color-border)", background: "var(--bg-main)", color: "var(--text-main)", fontWeight: 800, cursor: "pointer" }}
                >
                  {t("binders.photo.back")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlacePieces(selectedIds.map((itemId) => ({ itemId, memberId: null })));
                    setBinderAskOpen(false);
                    setPlaceOpen(true);
                  }}
                  style={{ height: 42, borderRadius: 12, border: "none", background: "var(--color-primary)", color: "#111", fontWeight: 900, cursor: "pointer" }}
                >
                  {t("library.bulk_binder_yes")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBinderAskOpen(false);
                    setSelectMode(false);
                    setSelectedIds([]);
                  }}
                  style={{ height: 42, borderRadius: 12, border: "1px solid var(--color-border)", background: "var(--bg-card)", color: "var(--text-main)", fontWeight: 800, cursor: "pointer" }}
                >
                  {t("library.bulk_binder_no")}
                </button>
              </div>
            </div>
          )}

          <div
            className="library-cards-grid"
            data-tour="lib-grid"
            style={{
              marginTop: 14,
              display: loading ? "none" : "grid",
              gridTemplateColumns: isMobileViewport ? "repeat(auto-fill, minmax(110px, 1fr))" : "repeat(5, minmax(0, 1fr))",
              gap: 18,
              justifyContent: "center",
              alignItems: "start",
              width: "100%",
            }}
          >
            {paginatedItems.map((it, cardIndex) => {
              const counts = invByItem[it.id] ?? emptyCounts();
              const inBinder = placedCountByTwinKey.get(catalogTwinKey(it)) ?? 0;
              const faceValue = cardFace[it.id] ?? "front";
              const groupName = it.group_id ? (groupNameById[it.group_id] ?? `Grupo ${it.group_id}`) : "—";
              const albumName = it.album_id ? (albumById[it.album_id]?.name ?? `Álbum ${it.album_id}`) : "—";
              const isFavorite = myBiasIds.includes(Number(it.group_id));

              return (
                <div key={it.id} style={{ position: "relative" }}>
                  {isFavorite && (
                    <div
                      style={{
                        position: "absolute",
                        top: -8,
                        right: -8,
                        zIndex: 100,
                        background: "var(--color-border)",
                        borderRadius: "50%",
                        width: 28,
                        height: 28,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "0 4px 10px color-mix(in srgb, var(--color-primary) 50%, transparent)",
                        border: "2px solid var(--bg-card)",
                      }}
                    >
                      <Heart size={16} fill="var(--bg-card)" color="var(--bg-card)" />
                    </div>
                  )}

                  <LibraryItemCard
                    disableEdits={isViewingOtherUser}
                    selectMode={selectMode}
                    selected={selectedIds.includes(it.id)}
                    onToggleSelected={() => toggleSelected(it.id)}
                    onQuickHave={() => quickHave(it.id)}
                    item={it}
                    counts={counts}
                    inBinder={inBinder}
                    face={faceValue}
                    groupName={groupName}
                    albumName={albumName}
                    showInfo={Boolean(openInfoById[it.id])}
                    onToggleInfo={() => setOpenInfoById((prev) => ({ ...prev, [it.id]: !prev[it.id] }))}
                    onToggleFace={() => {
                      setCardFace((prev) => {
                        const cur = prev[it.id] ?? "front";
                        return { ...prev, [it.id]: cur === "front" ? "back" : "front" };
                      });
                    }}
                    onCommitStock={(next) => commitStockForItem(it.id, next)}
                    onOpen={() => setOpenItemId(it.id)}
                    hideBinder={catalog === "inclusions"}
                    markTour={cardIndex === 0}
                    eagerImages
                    removalNote={removalByItem[it.id]
                      ? t("library.removal_on", {
                          date: new Date(removalByItem[it.id]).toLocaleDateString(profile?.language === "en" ? "en" : "es", { day: "numeric", month: "long", year: "numeric" }),
                        })
                      : undefined}
                    memberNames={memberNames}
                    converting={convertingId === it.id}
                    stockLocked={Boolean(lockedByItem[it.id]) && totalOwnedQtyFromCounts(counts) <= 0 && !(placedByItem[it.id] > 0)}
                    lockNote={lockedByItem[it.id]
                      ? t("library.removal_locked", {
                          date: new Date(lockedByItem[it.id]).toLocaleDateString(profile?.language === "en" ? "en" : "es", { day: "numeric", month: "long", year: "numeric" }),
                        })
                      : undefined}
                    onMakePersonal={() => {
                      if (convertingId != null) return;
                      void (async () => {
                        setConvertingId(it.id);
                        try {
                          const { data: sessionData } = await supabase.auth.getSession();
                          const token = sessionData.session?.access_token;
                          if (!token) throw new Error("login");
                          const res = await fetch("/api/catalog-removals/convert", {
                            method: "POST",
                            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                            body: JSON.stringify({ kind: "item", id: it.id }),
                          });
                          const json = (await res.json().catch(() => ({}))) as { error?: string; cleared?: boolean; newId?: number | string | null };
                          if (!res.ok) throw new Error(json.error || t("library.convert_failed"));
                          setRemovalByItem((prev) => {
                            const next = { ...prev };
                            delete next[it.id];
                            return next;
                          });
                          setLockedByItem((prev) => {
                            const next = { ...prev };
                            delete next[it.id];
                            return next;
                          });
                          setItems((prev) =>
                            json.cleared
                              ? prev.filter((row) => !(row.album_id === it.album_id && folderVersionMatches(row.version, it.version)))
                              : prev.filter((row) => row.id !== it.id),
                          );
                          const newId = Number(json.newId);
                          if (Number.isFinite(newId) && newId > 0) {
                            setPersonalItems((prev) => (prev.some((row) => row.id === newId) ? prev : [...prev, { ...it, id: newId, version: "personal" }]));
                            setInvByItem((prev) => {
                              const moved = prev[it.id];
                              if (!moved) return prev;
                              const next = { ...prev };
                              delete next[it.id];
                              next[newId] = moved;
                              return next;
                            });
                          }
                          if (json.cleared) {
                            try {
                              const treeRes = await fetch("/api/folder-tree-catalog");
                              if (treeRes.ok) {
                                const tree = (await treeRes.json()) as FolderTreeCatalog;
                                if (tree && Array.isArray(tree.albums)) setFolderTree(tree);
                              }
                            } catch {
                              /* el filtro se actualiza en la próxima carga */
                            }
                          }
                          showAlert(t("library.convert_done_title"), t("library.convert_done"));
                        } catch (err: any) {
                          showAlert(t("library.convert_failed"), err?.message || t("library.convert_failed"));
                        } finally {
                          setConvertingId(null);
                        }
                      })();
                    }}
                    t={t}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

          {totalPages > 1 && !pageCountPending && (
            <div
              className="catalog-pager"
              style={{ 
              display: "flex", 
              justifyContent: "center", 
              alignItems: "center", 
              gap: 20, 
              marginTop: 40, 
              paddingBottom: 40 
            }}>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                style={{
                  padding: "10px 18px",
                  borderRadius: 12,
                  border: currentPage === 1 ? "1px solid var(--state-disabled-border)" : "1px solid var(--color-border)",
                  background: currentPage === 1 ? "var(--state-disabled-bg)" : "white",
                  color: currentPage === 1 ? "var(--color-border)" : "var(--color-primary)",
                  fontWeight: 900,
                  cursor: currentPage === 1 ? "not-allowed" : "pointer",
                  boxShadow: currentPage === 1 ? "none" : "0 4px 12px color-mix(in srgb, var(--color-primary) 15%, transparent)",
                  transition: "all 0.2s ease"
                }}
              >
                {t("pagination.prev")}
              </button>

              {paginationPageField(15, 68, "10px 12px", 12)}

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(reachablePages, p + 1))}
                disabled={currentPage >= reachablePages}
                style={{
                  padding: "10px 18px",
                  borderRadius: 12,
                  border: currentPage >= reachablePages ? "1px solid var(--state-disabled-border)" : "1px solid var(--color-border)",
                  background: currentPage >= reachablePages ? "var(--state-disabled-bg)" : "white",
                  color: currentPage >= reachablePages ? "var(--color-border)" : "var(--color-primary)",
                  fontWeight: 900,
                  cursor: currentPage >= reachablePages ? "not-allowed" : "pointer",
                  boxShadow: currentPage === totalPages ? "none" : "0 4px 12px color-mix(in srgb, var(--color-primary) 15%, transparent)",
                  transition: "all 0.2s ease"
                }}
              >
                {t("pagination.next")}
              </button>
            </div>
          )}
          {/* 👆 FIN PAGINACIÓN 👆 */}
      {openItemId !== null &&
        (() => {
          const it = filtered.find((x) => x.id === openItemId) ?? items.find((x) => x.id === openItemId) ?? personalItems.find((x) => x.id === openItemId);
          if (!it) return null;

          const counts = invByItem[it.id] ?? emptyCounts();
          const twinKey = catalogTwinKey(it);
          const inBinder = items.some((row) => catalogTwinKey(row) === twinKey && (placedByItem[row.id] ?? 0) > 0) ? 1 : 0;

          const groupName = it.group_id ? (groupNameById[it.group_id] ?? `Grupo ${it.group_id}`) : "—";

         const orderedIds = filtered.map((x) => x.id);
const idx = orderedIds.indexOf(openItemId);

const canPrev = idx > 0;
const canNext = idx >= 0 && idx < orderedIds.length - 1;
const currentPageIds = paginatedItems.map((x) => x.id);
const pageIdx = currentPageIds.indexOf(openItemId);
const alignRightOnCompact = isMobileViewport && compactGridColumns > 0 && pageIdx >= 0 && (pageIdx + 1) % compactGridColumns === 0;
const albumName =
  it.album_id ? (albumById[it.album_id]?.name ?? `Álbum ${it.album_id}`) : "—";
const wttOfferIds = wttOfferByItem[it.id] ?? readWttOffer(it.id).ids ?? [];
const wttOfferItems = wttOfferIds
  .map((id) => items.find((x) => x.id === id))
  .filter((x): x is ItemRow => Boolean(x));
return (
  <ItemModal
    isViewingOtherUser={isViewingOtherUser}
    viewingUserId={viewingUserId}
    key={openItemId}
    item={it}
    counts={counts}
    inBinder={inBinder}
    hideBinder={catalog === "inclusions"}
    groupName={groupName}
    albumName={albumName}
    memberNames={memberNames}
    wttOfferItems={wttOfferItems}
    onOpenWttOffer={() => openWttOfferModal(it.id)}
    onClose={() => setOpenItemId(null)}
    canPrev={canPrev}
    canNext={canNext}
    alignRightOnCompact={alignRightOnCompact}
    onPrev={() => {
      if (!canPrev) return;
      setOpenItemId(orderedIds[idx - 1]);
    }}
    onNext={() => {
      if (!canNext) return;
      setOpenItemId(orderedIds[idx + 1]);
    }}
    t={t}
    onAlert={showAlert}
    uiLang={profile?.language ?? "es"}
    allowCustomUpload={Boolean(profile?.is_premium) || hasComplimentaryAccess(profile?.email)}
    onCommitStock={(next) => commitStockForItem(it.id, next)}
    stockLocked={Boolean(lockedByItem[it.id]) && totalOwnedQtyFromCounts(counts) <= 0 && inBinder <= 0}
    lockNote={lockedByItem[it.id]
      ? t("library.removal_locked", {
          date: new Date(lockedByItem[it.id]).toLocaleDateString(profile?.language === "en" ? "en" : "es", { day: "numeric", month: "long", year: "numeric" }),
        })
      : undefined}
  />
);

        })()}

      {wttOfferOpen && wttOfferForId !== null && !isViewingOtherUser && (
        <div
          className="library-wtt-offer-overlay"
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--overlay-medium)", // Oscurecido sutilmente
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100000,
            padding: 18,
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setWttOfferOpen(false);
          }}
        >
          <div
            data-tour="wtt-picker"
            className="library-wtt-offer-shell"
            style={{
              width: "min(980px, 96vw)",
              height: "min(700px, 92vh)",
              background: "var(--bg-main)", // Fondo vainilla aesthetic
              borderRadius: 18,
              border: "1px solid var(--color-border)", // Borde rosa
              boxShadow: "0 22px 60px color-mix(in srgb, var(--text-main) 22%, transparent)",
              overflow: "hidden",
              display: "grid",
              gridTemplateRows: "62px auto 1fr 64px",
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* HEADER */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 16px",
                borderBottom: "1px solid var(--color-border)",
                background: "var(--bg-soft)", // Fondo rosa
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <img src="/branding/logo.png" alt="" style={{ height: 28, width: "auto", objectFit: "contain", flex: "0 0 auto" }} />
                <div style={{ fontWeight: 900, color: "var(--accent-vibe-purple)", fontSize: 14 }}>
                  {t("library.wtt.picker_title") || "Selecciona PCs para tu oferta WTT"}
                </div>
              </div>
              {isMobileViewport && (
                <button
                  type="button"
                  onClick={() => setWttOfferFiltersOpen((v) => !v)}
                  className="library-wtt-filters-toggle"
                  style={{ border: "1px solid color-mix(in srgb, var(--accent-vibe-pink) 55%, var(--color-border))", background: "var(--bg-card)", color: "var(--accent-vibe-pink)", borderRadius: 999, padding: "8px 12px", fontWeight: 900, cursor: "pointer" }}
                >
                  {wttOfferFiltersOpen ? (t("common.close") || "Cerrar") : (t("common.filters") || "Filtros")}
                </button>
              )}
            </div>

            {/* CONTROLES */}
            <div className="library-wtt-offer-controls" style={{ padding: "10px 16px", borderBottom: "1px solid var(--color-border)", background: "var(--bg-card)", display: !isMobileViewport || wttOfferFiltersOpen ? "grid" : "none", gridTemplateColumns: "2fr repeat(5, minmax(90px, 1fr))", gap: 8 }}>
              <input
                ref={wttOfferQRef}
                value={wttOfferQ}
                onChange={(e) => setWttOfferQ(e.target.value)}
                placeholder={t("library.wtt.search_placeholder") || t("common.search") || "Buscar"}
                style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid color-mix(in srgb, var(--color-secondary) 40%, var(--color-border))", background: "var(--bg-main)", color: "var(--text-main)", outline: "none" }}
              />
              <select value={wttOfferGroup === "" ? "" : String(wttOfferGroup)} onChange={(e) => setWttOfferGroup(e.target.value === "" ? "" : Number(e.target.value))} style={{ padding: "10px", borderRadius: 10, border: "1px solid color-mix(in srgb, var(--accent-vibe-pink) 35%, var(--color-border))", background: "var(--bg-main)", color: "var(--accent-vibe-pink)", fontWeight: 800, outline: "none" }}>
                <option value="">{t("binders.picker.group") || "Grupo"}</option>
                {groupOptions.map((gid) => <option key={gid} value={String(gid)}>{groupNameById[gid] ?? `Grupo ${gid}`}</option>)}
              </select>
              <select value={wttOfferAlbum === "" ? "" : String(wttOfferAlbum)} onChange={(e) => setWttOfferAlbum(e.target.value === "" ? "" : Number(e.target.value))} style={{ padding: "10px", borderRadius: 10, border: "1px solid color-mix(in srgb, var(--accent-vibe-purple) 35%, var(--color-border))", background: "var(--bg-main)", color: "var(--accent-vibe-purple)", fontWeight: 800, outline: "none" }}>
                <option value="">{t("binders.picker.collection") || "Colección / Era"}</option>
                {albumOptions.map((aid) => <option key={aid} value={String(aid)}>{formatCollectionOptionLabel(prettyAlbumDisplay(albumById[aid]?.name ?? `Álbum ${aid}`), albumById[aid]?.release_date ?? null)}</option>)}
              </select>
              <select value={wttOfferVersion} onChange={(e) => setWttOfferVersion(e.target.value)} style={{ padding: "10px", borderRadius: 10, border: "1px solid color-mix(in srgb, var(--color-accent-orange) 40%, var(--color-border))", background: "var(--bg-main)", color: "var(--color-accent-orange)", fontWeight: 800, outline: "none" }}>
                <option value="">{t("binders.picker.version") || "Versión"}</option>
                {wttVersionOptions.map((v) => <option key={v} value={v}>{prettyVersionLabel(v, versionPrettyBySlug[v])}</option>)}
              </select>
              <select value={wttOfferMember} onChange={(e) => setWttOfferMember(e.target.value)} style={{ padding: "10px", borderRadius: 10, border: "1px solid color-mix(in srgb, var(--accent-vibe-green) 40%, var(--color-border))", background: "var(--bg-main)", color: "var(--accent-vibe-green)", fontWeight: 800, outline: "none" }}>
                <option value="">{t("binders.picker.member") || "Miembro"}</option>
                {memberOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
              <select value={wttOfferUnit} onChange={(e) => setWttOfferUnit(e.target.value as UnitFilter)} style={{ padding: "10px", borderRadius: 10, border: "1px solid color-mix(in srgb, var(--color-secondary) 40%, var(--color-border))", background: "var(--bg-main)", color: "var(--color-secondary)", fontWeight: 800, outline: "none" }}>
                <option value="all">{t("binders.picker.type") || "Tipo"}</option>
                <option value="single">{t("binders.picker.type_selfie") || "Selfie"}</option>
                <option value="unit">{t("binders.picker.type_unit") || "Unit"}</option>
                <option value="ot8">OT8</option>
              </select>
            </div>

            {/* LISTA DE PCS DISPONIBLES */}
            <div style={{ overflowY: "auto", padding: "14px 16px", background: "var(--bg-main)" }}>
              {(() => {
                const normalizedQ = normText(wttOfferQ);
                const candidates = items.filter((candidate) => {
                  if (candidate.id === wttOfferForId) return false;
                  const counts = invByItem[candidate.id] ?? emptyCounts();
                  if (totalOwnedQtyFromCounts(counts) > 0) return false;
                  if (wttOfferGroup !== "" && candidate.group_id !== wttOfferGroup) return false;
                  if (wttOfferAlbum !== "" && candidate.album_id !== wttOfferAlbum) return false;
                  if (wttOfferVersion.trim() && normText(candidate.version ?? "") !== normText(wttOfferVersion)) return false;
                  if (wttOfferMember.trim() && !memberMatches(candidate.member, wttOfferMember)) return false;
                  if (wttOfferUnit !== "all" && unitTypeFromMember(candidate.member) !== wttOfferUnit) return false;
                  if (normalizedQ && ![candidate.name, candidate.member, candidate.version, String(candidate.id)].some((v) => normText(v ?? "").includes(normalizedQ))) return false;
                  return true;
                });

                if (candidates.length === 0) {
                  return (
                    <div style={{ padding: "18px", borderRadius: 12, border: "1px dashed color-mix(in srgb, var(--accent-vibe-pink) 55%, var(--color-border))", color: "var(--accent-vibe-pink)", textAlign: "center", fontWeight: 800 }}>
                      {t("library.wtt.no_available_cards") || "No hay PCs disponibles con esos filtros."}
                    </div>
                  );
                }

                return (
                  <div className="library-wtt-offer-cards" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 10 }}>
                    {candidates.map((candidate) => {
                      const selected = wttOfferDraft.includes(candidate.id);
                      return (
                        <button
                          key={candidate.id}
                          type="button"
                          onClick={() =>
                            setWttOfferDraft((prev) => {
                              if (prev.includes(candidate.id)) {
                                return prev.filter((id) => id !== candidate.id);
                              }
                              if (prev.length >= 10) {
                                showAlert(
                                  t("common.error"),
                                  t("library.wtt.max_selection") || "Puedes seleccionar como máximo 10 PCs."
                                );
                                return prev;
                              }
                              return [...prev, candidate.id];
                            })
                          }
                          style={{
                            borderRadius: 12,
                            border: selected ? "2px solid var(--color-secondary)" : "1px solid var(--color-border)",
                            background: selected ? "color-mix(in srgb, var(--color-secondary) 14%, var(--bg-card))" : "var(--bg-card)",
                            padding: 6,
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                            boxShadow: selected ? "0 4px 14px color-mix(in srgb, var(--color-secondary) 22%, transparent)" : "none",
                          }}
                          title={candidate.name ?? ""}
                        >
                          <ImageWithExtensionFallback
                            src={candidate.image_url ?? "/mock-pcs/groups/not-available.png"}
                            alt={candidate.name ?? ""}
                            style={{ width: "100%", aspectRatio: "2 / 3", objectFit: "cover", borderRadius: 8, border: "1px solid var(--state-disabled-border)" }}
                          />
                          <span style={{ fontSize: 11, fontWeight: 800, color: selected ? "var(--accent-vibe-purple)" : "var(--text-main)", textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {prettyMemberLabel(candidate.member) !== "—" ? prettyMemberLabel(candidate.member) : (candidate.name ? prettySlugTitle(candidate.name) : `#${candidate.id}`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* FOOTER */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px", borderTop: "1px solid var(--color-border)", background: "var(--bg-card)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ fontSize: 12, color: "var(--accent-vibe-pink)", fontWeight: 900 }}>
                  {(t("library.wtt.selected") || "Seleccionadas")}: <b>{wttOfferDraft.length}</b>/10
                </div>
                <input
                  type="number"
                  min={wttOfferDraft.length > 0 ? 1 : 0}
                  value={wttOfferQtyDraft}
                  onChange={(e) => setWttOfferQtyDraft(Math.max(0, Number(e.target.value) || 0))}
                  style={{ width: 88, padding: "7px 8px", borderRadius: 8, border: "1px solid color-mix(in srgb, var(--color-accent-orange) 45%, var(--color-border))", background: "var(--bg-main)", color: "var(--color-accent-orange)", outline: "none", fontWeight: 800 }}
                  title={t("library.wtt.quantity") || "Cantidad"}
                />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setWttOfferDraft([])}
                  style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid transparent", background: "transparent", cursor: "pointer", fontWeight: 900, color: "var(--color-accent-orange)" }}
                >
                  {t("library.wtt.clear_selection") || "Borrar selección"}
                </button>
                <button
                  type="button"
                  data-tour="wtt-picker-close"
                  onClick={() => setWttOfferOpen(false)}
                  style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid var(--library-stock-cancel-border)", background: "var(--library-stock-cancel-bg)", cursor: "pointer", fontWeight: 900, color: "var(--library-stock-cancel-fg)" }}
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => saveWttOfferDraft()}
                  style={{ padding: "8px 12px", borderRadius: 10, border: "none", background: "var(--library-stock-save-bg)", color: "var(--library-stock-save-fg)", cursor: "pointer", fontWeight: 900, boxShadow: "var(--modal-cta-shadow)" }}
                >
                  {t("common.save")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

     {!loading && filtered.length === 0 && (
            showContributeEmpty ? (
              <ContributeEmptyState t={t} onOpenColab={() => openColabModal(true)} />
            ) : (
            <div style={{ marginTop: 10, color: "var(--text-muted)" }}>
              {t('library.no_results')}
            </div>
            )
          )}

      {showColabModal && (
        <div className="library-colab-overlay" onClick={backdropPointerClose(closeColab)} style={{ position: "fixed", inset: 0, background: "var(--overlay-strong)", backdropFilter: "blur(4px)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div data-tour="lib-colab-modal" className="library-colab-shell" onClick={(e) => e.stopPropagation()} style={{ background: "var(--bg-card)", border: "1px solid var(--color-border)", width: "100%", maxWidth: "min(560px, calc(100vw - 40px))", maxHeight: "90vh", overflowY: "auto", borderRadius: "32px", padding: "30px", position: "relative", boxShadow: "0 25px 50px var(--overlay-soft)" }}>
            
            <button type="button" data-tour="lib-colab-close" className="library-colab-close" onClick={closeColab} aria-label="Cerrar">
              <X size={18} />
            </button>

            <div style={{ textAlign: "center", marginBottom: "25px" }}>
              <div style={{ margin: "0 auto 15px" }}>
                <ColabContributeStage />
              </div>
              <h2 className="tan-font" style={{ color: "var(--color-primary)", fontSize: "28px", margin: 0 }}>{t("library.colab_modal.title")}</h2>
              <p style={{ color: "var(--text-muted)", fontWeight: 700, fontSize: "14px" }}>{t("library.colab_modal.subtitle")}</p>
            </div>

           <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              <ColabOriginFields value={colabData} onChange={(origin) => setColabData({ ...colabData, ...origin })} />
              <div>
                <label style={{ fontSize: "12px", fontWeight: 900, color: "var(--color-primary)", display: "block", marginBottom: "5px" }}>{t("library.colab_modal.label_subject")}</label>
                <input type="text" placeholder={t("library.colab_modal.placeholder_subject")} value={colabData.asunto} onChange={e => setColabData({...colabData, asunto: e.target.value})} style={{ width: "100%", padding: "12px", borderRadius: "12px", border: "1px solid var(--color-border)", outline: "none", color: "var(--text-main)", background: "var(--bg-main)" }} />
              </div>

              <div>
                <label style={{ fontSize: "12px", fontWeight: 900, color: "var(--color-primary)", display: "block", marginBottom: "5px" }}>{t("library.colab_modal.label_email")}</label>
                <input type="email" placeholder={t("library.colab_modal.placeholder_email")} value={colabData.email} onChange={e => setColabData({...colabData, email: e.target.value})} style={{ width: "100%", padding: "12px", borderRadius: "12px", border: "1px solid var(--color-border)", outline: "none", color: "var(--text-main)", background: "var(--bg-main)" }} />
              </div>

              <div>
                <label style={{ fontSize: "12px", fontWeight: 900, color: "var(--color-primary)", display: "block", marginBottom: "5px" }}>{t("library.colab_modal.label_message")}</label>
                <textarea rows={3} placeholder={t("library.colab_modal.placeholder_message")} value={colabData.mensaje} onChange={e => setColabData({...colabData, mensaje: e.target.value})} style={{ width: "100%", padding: "12px", borderRadius: "12px", border: "1px solid var(--color-border)", outline: "none", resize: "none", color: "var(--text-main)", background: "var(--bg-main)" }} />
              </div>

              <div>
                <label style={{ fontSize: "12px", fontWeight: 900, color: "var(--color-primary)", display: "block", marginBottom: "2px" }}>{t("library.colab_modal.label_link")}</label>
                <p style={{fontSize: "11px", color: "var(--text-muted)", margin: "0 0 8px 0", fontWeight: 600}}>{t("library.colab_modal.link_hint")}</p>
                <input type="text" placeholder={t("library.colab_modal.placeholder_link")} value={colabData.adjunto} onChange={e => setColabData({...colabData, adjunto: e.target.value})} style={{ width: "100%", padding: "12px", borderRadius: "12px", border: "1px solid var(--color-border)", outline: "none", color: "var(--text-main)", background: "var(--bg-main)" }} />
              </div>

              <ColabFileField file={colabFile} onFile={setColabFile} />

              <div style={{ border: "1px dashed var(--color-border)", borderRadius: 14, background: "var(--bg-soft)", padding: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <Sparkles size={14} color="var(--color-primary)" />
                  <span style={{ fontSize: 12, fontWeight: 900, color: "var(--color-primary)" }}>
                    {t("library.colab_modal.structure_title")}
                  </span>
                </div>
                <p style={{ fontSize: 11, color: "var(--text-muted)", margin: "0 0 10px 0", fontWeight: 700, lineHeight: 1.35 }}>
                  {t("library.colab_modal.structure_hint")}
                </p>
                <div
                  style={{
                    border: "1px solid var(--color-border)",
                    borderRadius: 12,
                    padding: "8px 10px",
                    background: "var(--bg-card)",
                    display: "grid",
                    gap: 6,
                  }}
                  title={t("library.colab_modal.structure_example")}
                >
                  <div className="library-colab-structure-anim" style={{ fontSize: 11, fontWeight: 800, color: "var(--text-main)", wordBreak: "break-word" }}>
                    {t("library.colab_modal.structure_example")}
                  </div>
                  <div className="library-colab-structure-anim library-colab-structure-anim-delay" style={{ fontSize: 11, fontWeight: 800, color: "var(--text-main)", wordBreak: "break-word" }}>
                    {t("library.colab_modal.structure_example_back")}
                  </div>
                </div>
              </div>

              <button onClick={handleSubmitColab} disabled={sendingColab} style={{ width: "100%", padding: "15px", borderRadius: "15px", border: "none", background: "var(--color-primary)", color: "white", fontWeight: 900, fontSize: "16px", cursor: "pointer", marginTop: "10px" }}>
                {sendingColab ? t("library.colab_modal.btn_sending") : t("library.colab_modal.btn_send")}
              </button>
            </div>
          </div>
        </div>
      )}
      <style jsx global>{`
        .library-colab-structure-anim {
          animation: libraryColabPulse 2.2s ease-in-out infinite;
        }
        .library-colab-structure-anim-delay {
          animation-delay: 1.1s;
        }
        @keyframes libraryColabPulse {
          0%, 100% { opacity: 0.55; transform: translateY(0); }
          50% { opacity: 1; transform: translateY(-1px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .library-colab-structure-anim,
          .library-colab-structure-anim-delay {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
          }
        }
      `}</style>
      </AdRailLayout>
      {scanOpen && userId && (
        <PhotoPageImport
          userId={userId}
          isAdmin={hasComplimentaryAccess(profile?.email)}
          onClose={() => setScanOpen(false)}
        />
      )}
      {placeOpen && userId && placePieces.length > 0 && (
        <PhotoPageImport
          userId={userId}
          isAdmin={hasComplimentaryAccess(profile?.email)}
          initialPieces={placePieces}
          onBack={() => {
            setPlaceOpen(false);
            setBinderAskOpen(true);
          }}
          onClose={() => {
            setPlaceOpen(false);
            setPlacePieces([]);
            setSelectMode(false);
            setSelectedIds([]);
          }}
        />
      )}
      {catalog !== "inclusions" && <Footer />}
    </div>
  );
}
export default function LibraryPageClient({
  catalog = "photocards",
}: {
  catalog?: LibraryCatalog;
}) {
  return (
    <LibraryCatalogContext.Provider value={catalog}>
      <LibraryContent />
    </LibraryCatalogContext.Provider>
  );
}


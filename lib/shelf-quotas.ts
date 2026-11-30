import type { ShelfKind } from "@/lib/shelf-layout";

/** Free users get 1 shelf per kind; extras come from shop / coins. */
export const FREE_SHELVES_PER_KIND = 1;

export function resolveShelfQuota(opts: {
  kind: ShelfKind;
  isAdmin?: boolean;
  extraShelvesBinders?: number;
  extraShelvesAlbums?: number;
}): { max: number; label: string } {
  if (opts.isAdmin) {
    return { max: Number.POSITIVE_INFINITY, label: "∞" };
  }
  const extra =
    opts.kind === "binders"
      ? Number(opts.extraShelvesBinders) || 0
      : Number(opts.extraShelvesAlbums) || 0;
  const max = FREE_SHELVES_PER_KIND + Math.max(0, extra);
  return { max, label: String(max) };
}

export function canCreateShelf(used: number, max: number): boolean {
  return Number.isFinite(max) ? used < max : true;
}

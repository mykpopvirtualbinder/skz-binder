import { supabase } from "@/lib/supabase";
import {
  DEFAULT_SHELF_LAYOUT,
  defaultShelfTitle,
  emptyShelfSlots,
  normalizeShelfLayout,
  type ShelfKind,
  type ShelfLayout,
  type UserShelfRow,
} from "@/lib/shelf-layout";
import {
  deleteLocalShelf,
  loadLocalShelves,
  patchLocalLayoutForKind,
  patchLocalShelfLayout,
  saveLocalShelves,
  upsertLocalShelf,
} from "@/lib/shelf-local-store";

function mapRow(row: Record<string, unknown>): UserShelfRow {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    kind: row.kind === "albums" ? "albums" : "binders",
    title: String(row.title || ""),
    sort_index: Number(row.sort_index) || 0,
    layout: normalizeShelfLayout(row.layout),
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function defaultPair(userId: string, t: (k: string) => string): UserShelfRow[] {
  return [
    {
      id: `local-binders`,
      user_id: userId,
      kind: "binders",
      title: defaultShelfTitle("binders", 0, t),
      sort_index: 0,
      layout: normalizeShelfLayout({ ...DEFAULT_SHELF_LAYOUT, slots: emptyShelfSlots() }),
    },
    {
      id: `local-albums`,
      user_id: userId,
      kind: "albums",
      title: defaultShelfTitle("albums", 0, t),
      sort_index: 0,
      layout: normalizeShelfLayout({ ...DEFAULT_SHELF_LAYOUT, slots: emptyShelfSlots() }),
    },
  ];
}

/** Load shelves; seed one per kind if the user has none. Persists aesthetics via Supabase or localStorage. */
export async function loadOrSeedUserShelves(
  userId: string,
  t: (k: string) => string,
): Promise<{ shelves: UserShelfRow[]; error: string | null; localOnly: boolean }> {
  const local = loadLocalShelves(userId);

  const { data, error } = await supabase
    .from("user_shelves")
    .select("id, user_id, kind, title, sort_index, layout, created_at, updated_at")
    .eq("user_id", userId)
    .order("sort_index", { ascending: true });

  if (error) {
    const shelves = local.length ? local : defaultPair(userId, t);
    if (!local.length) saveLocalShelves(userId, shelves);
    return { shelves, error: error.message, localOnly: true };
  }

  let shelves = (data || []).map((r) => mapRow(r as Record<string, unknown>));
  const kinds: ShelfKind[] = ["binders", "albums"];
  const missing = kinds.filter((k) => !shelves.some((s) => s.kind === k));

  if (missing.length) {
    const inserts = missing.map((kind) => ({
      user_id: userId,
      kind,
      title: defaultShelfTitle(kind, 0, t),
      sort_index: 0,
      layout: normalizeShelfLayout({ ...DEFAULT_SHELF_LAYOUT, slots: emptyShelfSlots() }),
    }));
    const { data: inserted, error: insErr } = await supabase
      .from("user_shelves")
      .insert(inserts)
      .select("id, user_id, kind, title, sort_index, layout, created_at, updated_at");
    if (!insErr && inserted?.length) {
      shelves = [...shelves, ...inserted.map((r) => mapRow(r as Record<string, unknown>))].sort(
        (a, b) => a.sort_index - b.sort_index || a.kind.localeCompare(b.kind),
      );
    }
  }

  // Prefer a newer local layout (e.g. saved while DB was down / before navigate-back remount).
  shelves = mergePreferNewerLocal(shelves, local);
  saveLocalShelves(userId, shelves);
  return { shelves, error: null, localOnly: false };
}

function ts(v?: string): number {
  if (!v) return 0;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : 0;
}

function mergePreferNewerLocal(remote: UserShelfRow[], local: UserShelfRow[]): UserShelfRow[] {
  if (!local.length) return remote;
  const byId = new Map(local.map((s) => [s.id, s]));
  const merged = remote.map((r) => {
    const l = byId.get(r.id);
    if (!l) return r;
    if (ts(l.updated_at) > ts(r.updated_at)) {
      return {
        ...r,
        title: l.title || r.title,
        layout: normalizeShelfLayout(l.layout),
        updated_at: l.updated_at,
      };
    }
    return r;
  });
  // Local-only shelves (ids starting with local-) not yet on remote.
  for (const l of local) {
    if (!merged.some((m) => m.id === l.id)) merged.push(l);
  }
  return merged.sort((a, b) => a.sort_index - b.sort_index || a.kind.localeCompare(b.kind));
}

export async function updateShelfLayout(
  shelfId: string,
  layout: ShelfLayout,
  title?: string,
  userId?: string,
): Promise<{ ok: boolean; error?: string }> {
  const normalized = normalizeShelfLayout(layout);
  if (userId) patchLocalShelfLayout(userId, shelfId, normalized, title);

  if (shelfId.startsWith("local-")) {
    return { ok: true };
  }
  const patch: Record<string, unknown> = {
    layout: normalized,
    updated_at: new Date().toISOString(),
  };
  if (typeof title === "string") patch.title = title;
  const { error } = await supabase.from("user_shelves").update(patch).eq("id", shelfId);
  if (error) {
    // Still ok locally
    return userId ? { ok: true, error: error.message } : { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function applyLayoutToAllOfKind(
  userId: string,
  kind: ShelfKind,
  layout: ShelfLayout,
): Promise<{ ok: boolean; error?: string }> {
  const normalized = normalizeShelfLayout(layout);
  patchLocalLayoutForKind(userId, kind, normalized);
  const { error } = await supabase
    .from("user_shelves")
    .update({ layout: normalized, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("kind", kind);
  if (error) return { ok: true, error: error.message };
  return { ok: true };
}

export async function createUserShelf(opts: {
  userId: string;
  kind: ShelfKind;
  title: string;
  sortIndex: number;
  layout?: ShelfLayout;
}): Promise<{ shelf: UserShelfRow | null; error?: string }> {
  // Siempre vacía al crear (slots limpios), aunque pasen estética base.
  const layout = normalizeShelfLayout({
    ...(opts.layout || DEFAULT_SHELF_LAYOUT),
    slots: emptyShelfSlots(),
  });
  const { data, error } = await supabase
    .from("user_shelves")
    .insert({
      user_id: opts.userId,
      kind: opts.kind,
      title: opts.title,
      sort_index: opts.sortIndex,
      layout,
    })
    .select("id, user_id, kind, title, sort_index, layout, created_at, updated_at")
    .single();

  if (error || !data) {
    const localShelf: UserShelfRow = {
      id: `local-${opts.kind}-${Date.now()}`,
      user_id: opts.userId,
      kind: opts.kind,
      title: opts.title,
      sort_index: opts.sortIndex,
      layout,
      created_at: new Date().toISOString(),
    };
    upsertLocalShelf(opts.userId, localShelf);
    return { shelf: localShelf, error: error?.message };
  }
  const shelf = mapRow(data as Record<string, unknown>);
  upsertLocalShelf(opts.userId, shelf);
  return { shelf };
}

export async function deleteUserShelf(opts: {
  userId: string;
  shelfId: string;
}): Promise<{ ok: boolean; error?: string }> {
  deleteLocalShelf(opts.userId, opts.shelfId);
  if (opts.shelfId.startsWith("local-")) {
    return { ok: true };
  }
  const { error } = await supabase.from("user_shelves").delete().eq("id", opts.shelfId).eq("user_id", opts.userId);
  if (error) return { ok: true, error: error.message };
  return { ok: true };
}

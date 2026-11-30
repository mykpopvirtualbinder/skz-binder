import { normalizeShelfLayout, type ShelfKind, type ShelfLayout, type UserShelfRow } from "@/lib/shelf-layout";

const KEY = "mkb_user_shelves_v1";

type Store = {
  byUser: Record<string, UserShelfRow[]>;
};

function readStore(): Store {
  if (typeof window === "undefined") return { byUser: {} };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { byUser: {} };
    const parsed = JSON.parse(raw) as Store;
    return parsed?.byUser ? parsed : { byUser: {} };
  } catch {
    return { byUser: {} };
  }
}

function writeStore(store: Store) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* quota */
  }
}

export function loadLocalShelves(userId: string): UserShelfRow[] {
  const store = readStore();
  const rows = store.byUser[userId] || [];
  return rows.map((r) => ({
    ...r,
    layout: normalizeShelfLayout(r.layout),
  }));
}

export function saveLocalShelves(userId: string, shelves: UserShelfRow[]) {
  const store = readStore();
  store.byUser[userId] = shelves;
  writeStore(store);
}

export function upsertLocalShelf(userId: string, shelf: UserShelfRow) {
  const list = loadLocalShelves(userId);
  const idx = list.findIndex((s) => s.id === shelf.id);
  if (idx >= 0) list[idx] = shelf;
  else list.push(shelf);
  saveLocalShelves(userId, list);
}

export function deleteLocalShelf(userId: string, shelfId: string) {
  const list = loadLocalShelves(userId).filter((s) => s.id !== shelfId);
  saveLocalShelves(userId, list);
}

export function patchLocalShelfLayout(
  userId: string,
  shelfId: string,
  layout: ShelfLayout,
  title?: string,
) {
  const list = loadLocalShelves(userId);
  const next = list.map((s) =>
    s.id === shelfId
      ? { ...s, layout: normalizeShelfLayout(layout), title: title ?? s.title, updated_at: new Date().toISOString() }
      : s,
  );
  saveLocalShelves(userId, next);
}

export function patchLocalLayoutForKind(userId: string, kind: ShelfKind, layout: ShelfLayout) {
  const list = loadLocalShelves(userId).map((s) =>
    s.kind === kind
      ? { ...s, layout: normalizeShelfLayout(layout), updated_at: new Date().toISOString() }
      : s,
  );
  saveLocalShelves(userId, list);
}

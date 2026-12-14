import type { SupabaseClient } from "@supabase/supabase-js";

/** Misma cuenta que `lib/site-admin-stock` (evita importar el cliente browser). */
const SITE_ADMIN_USER_ID = "85b9ef79-4f84-4b9e-8f0a-1847bcb9770c";

const STOCK_STATUSES = ["have", "wtt", "wts", "on_its_way", "otw"] as const;
const PAGE = 1000;
const UPSERT_CHUNK = 400;

/** Recalcula cuántos usuarios distintos tienen cada item (excluye la cuenta site-admin). */
export async function refreshItemHolderCounts(admin: SupabaseClient): Promise<{ items: number }> {
  const holders = new Map<number, Set<string>>();

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from("user_item_statuses")
      .select("user_id, item_id, qty, status")
      .in("status", [...STOCK_STATUSES])
      .neq("user_id", SITE_ADMIN_USER_ID)
      .range(from, from + PAGE - 1);

    if (error) throw new Error(error.message);
    if (!data?.length) break;

    for (const row of data) {
      const qty = Number(row.qty ?? 0);
      if (!(qty > 0)) continue;
      const itemId = Number(row.item_id);
      const userId = String(row.user_id || "");
      if (!Number.isFinite(itemId) || !userId) continue;
      let set = holders.get(itemId);
      if (!set) {
        set = new Set();
        holders.set(itemId, set);
      }
      set.add(userId);
    }

    if (data.length < PAGE) break;
  }

  const now = new Date().toISOString();
  const rows = [...holders.entries()].map(([item_id, set]) => ({
    item_id,
    holder_count: set.size,
    updated_at: now,
  }));

  // Limpia filas obsoletas y escribe el snapshot actual.
  await admin.from("item_holder_counts").delete().neq("item_id", -1);

  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    const chunk = rows.slice(i, i + UPSERT_CHUNK);
    const { error } = await admin.from("item_holder_counts").upsert(chunk, { onConflict: "item_id" });
    if (error) throw new Error(error.message);
  }

  return { items: rows.length };
}

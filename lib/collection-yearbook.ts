import type { SupabaseClient } from "@supabase/supabase-js";
import { canonicalMemberStatName, prettyMemberLabel } from "@/lib/member-labels";
import { isSiteAdminUser, SITE_ADMIN_USER_ID } from "@/lib/site-admin-stock";

export type YearbookAwardId =
  | "of_the_year"
  | "hardest"
  | "most_expensive"
  | "best_buy"
  | "bias"
  | "oldest"
  | "star_group"
  | "most_copies"
  | "underrated";

export type YearbookAward = {
  id: YearbookAwardId;
  imageUrl: string;
  member: string | null;
  itemName: string | null;
  detail: string | null;
};

export type YearbookIso = {
  itemId: number;
  imageUrl: string;
  member: string | null;
  itemName: string | null;
};

export type YearbookIsoCandidate = YearbookIso;

export type YearbookPayload = {
  year: number;
  displayName: string;
  awards: YearbookAward[];
  iso: YearbookIso | null;
  isoCandidates: YearbookIsoCandidate[];
  empty: boolean;
};

type HaveRow = {
  item_id: number;
  qty: number;
  price: number | null;
  updated_at: string | null;
};

type ItemRow = {
  id: number;
  name: string | null;
  image_url: string | null;
  member: string | null;
  group_id: number | null;
  version: string | null;
};

function skipMember(pretty: string) {
  return !pretty || /^(ot8|all|varios|all members)$/i.test(pretty) || /ot8/i.test(pretty);
}

function memberOf(item: ItemRow): string | null {
  const pretty = prettyMemberLabel(item.member);
  if (skipMember(pretty)) return null;
  const first = pretty.split(" · ").map((p) => canonicalMemberStatName(p)).find((n) => n && !skipMember(n));
  return first || null;
}

async function fetchHave(admin: SupabaseClient, userId: string): Promise<HaveRow[]> {
  const rows: HaveRow[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await admin
      .from("user_item_statuses")
      .select("item_id, qty, price, updated_at")
      .eq("user_id", userId)
      .eq("status", "have")
      .range(from, from + page - 1);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    for (const row of data) {
      const itemId = Number(row.item_id);
      if (!Number.isFinite(itemId)) continue;
      rows.push({
        item_id: itemId,
        qty: Math.max(1, Number(row.qty) || 1),
        price: row.price == null ? null : Number(row.price),
        updated_at: row.updated_at ? String(row.updated_at) : null,
      });
    }
    if (data.length < page) break;
  }
  return rows;
}

async function fetchItems(admin: SupabaseClient, ids: number[]): Promise<ItemRow[]> {
  const out: ItemRow[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const slice = ids.slice(i, i + 200);
    const { data, error } = await admin
      .from("items")
      .select("id, name, image_url, member, group_id, version")
      .in("id", slice);
    if (error) throw new Error(error.message);
    out.push(...((data || []) as ItemRow[]));
  }
  return out;
}

function pickUnused(
  used: Set<number>,
  candidates: Array<{ itemId: number; score: number }>,
): number | null {
  for (const c of candidates.sort((a, b) => b.score - a.score)) {
    if (!used.has(c.itemId)) return c.itemId;
  }
  for (const c of candidates) {
    if (!used.has(c.itemId)) return c.itemId;
  }
  return null;
}

/** 9 premios automáticos a partir del Have del usuario. */
export async function buildCollectionYearbook(
  admin: SupabaseClient,
  userId: string,
): Promise<YearbookPayload> {
  const year = new Date().getFullYear();

  if (isSiteAdminUser(userId)) {
    return { year, displayName: "Admin", awards: [], iso: null, isoCandidates: [], empty: true };
  }

  const [profile, haveRows, wishRows] = await Promise.all([
    fetchProfileIso(admin, userId),
    fetchHave(admin, userId),
    fetchWishlist(admin, userId),
  ]);

  const displayName = String(profile?.display_name || "MKBees");
  if (!haveRows.length) {
    const isoPack = await resolveIso(admin, profile?.iso_item_id, wishRows);
    return { year, displayName, awards: [], ...isoPack, empty: true };
  }

  const qtyByItem = new Map<number, number>();
  const priceByItem = new Map<number, number>();
  const updatedByItem = new Map<number, number>();
  for (const row of haveRows) {
    qtyByItem.set(row.item_id, (qtyByItem.get(row.item_id) || 0) + row.qty);
    if (row.price != null && Number.isFinite(row.price) && row.price > 0) {
      const prev = priceByItem.get(row.item_id);
      if (prev == null || row.price > prev) priceByItem.set(row.item_id, row.price);
    }
    if (row.updated_at) {
      const ts = Date.parse(row.updated_at);
      if (Number.isFinite(ts)) {
        const prev = updatedByItem.get(row.item_id);
        if (prev == null || ts < prev) updatedByItem.set(row.item_id, ts);
      }
    }
  }

  const itemIds = [...qtyByItem.keys()];
  const items = await fetchItems(admin, itemIds);
  const itemMap = new Map(items.map((it) => [Number(it.id), it]));
  const withImage = items.filter((it) => it.image_url && String(it.version || "") !== "personal");

  if (!withImage.length) {
    const isoPack = await resolveIso(admin, profile?.iso_item_id, wishRows);
    return { year, displayName, awards: [], ...isoPack, empty: true };
  }

  const byMember = new Map<string, { count: number; itemIds: number[] }>();
  const byGroup = new Map<number, { count: number; itemIds: number[] }>();
  for (const item of withImage) {
    const qty = qtyByItem.get(Number(item.id)) || 1;
    const mid = memberOf(item);
    if (mid) {
      const prev = byMember.get(mid) || { count: 0, itemIds: [] };
      prev.count += qty;
      prev.itemIds.push(Number(item.id));
      byMember.set(mid, prev);
    }
    if (item.group_id != null) {
      const gid = Number(item.group_id);
      const prev = byGroup.get(gid) || { count: 0, itemIds: [] };
      prev.count += qty;
      prev.itemIds.push(Number(item.id));
      byGroup.set(gid, prev);
    }
  }

  const memberRank = [...byMember.entries()].sort((a, b) => b[1].count - a[1].count);
  const groupRank = [...byGroup.entries()].sort((a, b) => b[1].count - a[1].count);

  const biasNames = new Set<string>();
  const biasRaw = profile?.bias_by_group;
  if (biasRaw && typeof biasRaw === "object") {
    for (const value of Object.values(biasRaw as Record<string, unknown>)) {
      for (const raw of Array.isArray(value) ? value : []) {
        const pretty = prettyMemberLabel(String(raw || ""));
        pretty.split(" · ").forEach((part) => {
          const name = canonicalMemberStatName(part);
          if (name && !skipMember(name)) biasNames.add(name.toLowerCase());
        });
      }
    }
  }

  const { data: holderData } = await admin
    .from("item_holder_counts")
    .select("item_id, holder_count")
    .in("item_id", itemIds)
    .gte("holder_count", 1);
  const holders = new Map<number, number>();
  for (const row of holderData || []) {
    holders.set(Number(row.item_id), Number(row.holder_count) || 0);
  }

  // Fallback live counts if cache empty (sample).
  if (!holders.size) {
    for (const id of itemIds.slice(0, 60)) {
      const { data } = await admin
        .from("user_item_statuses")
        .select("user_id")
        .eq("item_id", id)
        .in("status", ["have", "wtt", "wts", "on_its_way", "otw"])
        .neq("user_id", SITE_ADMIN_USER_ID)
        .gt("qty", 0)
        .limit(400);
      const n = new Set((data || []).map((r) => String(r.user_id))).size;
      if (n > 0) holders.set(id, n);
    }
  }

  const used = new Set<number>();
  const awards: YearbookAward[] = [];

  const take = (id: YearbookAwardId, itemId: number | null, detail: string | null) => {
    if (itemId == null) return;
    const item = itemMap.get(itemId);
    if (!item?.image_url || used.has(itemId)) return;
    used.add(itemId);
    awards.push({
      id,
      imageUrl: item.image_url,
      member: memberOf(item),
      itemName: item.name,
      detail,
    });
  };

  // 1. Photocard del año → card del miembro top
  if (memberRank[0]) {
    const ids = memberRank[0][1].itemIds;
    take(
      "of_the_year",
      pickUnused(
        used,
        ids.map((itemId) => ({ itemId, score: qtyByItem.get(itemId) || 1 })),
      ),
      memberRank[0][0],
    );
  }

  // 2. Más difícil → menor holder_count
  {
    const ranked = [...holders.entries()]
      .filter(([id]) => itemMap.get(id)?.image_url)
      .map(([itemId, count]) => ({ itemId, score: -count }));
    take("hardest", pickUnused(used, ranked), null);
  }

  // 3. Más costosa
  {
    const ranked = [...priceByItem.entries()]
      .filter(([id]) => itemMap.get(id)?.image_url)
      .map(([itemId, price]) => ({ itemId, score: price }));
    const id = pickUnused(used, ranked);
    take("most_expensive", id, id != null ? `${priceByItem.get(id)}€` : null);
  }

  // 4. Mejor compra → precio más bajo (>0)
  {
    const ranked = [...priceByItem.entries()]
      .filter(([id]) => itemMap.get(id)?.image_url)
      .map(([itemId, price]) => ({ itemId, score: -price }));
    const id = pickUnused(used, ranked);
    take("best_buy", id, id != null ? `${priceByItem.get(id)}€` : null);
  }

  // 5. Bias (declarado) o segundo miembro
  {
    let biasMember = [...biasNames][0] || null;
    if (biasMember) {
      const found = memberRank.find(([name]) => name.toLowerCase() === biasMember);
      if (found) {
        take(
          "bias",
          pickUnused(
            used,
            found[1].itemIds.map((itemId) => ({ itemId, score: qtyByItem.get(itemId) || 1 })),
          ),
          found[0],
        );
      }
    }
    if (!awards.some((a) => a.id === "bias") && memberRank[1]) {
      take(
        "bias",
        pickUnused(
          used,
          memberRank[1][1].itemIds.map((itemId) => ({ itemId, score: qtyByItem.get(itemId) || 1 })),
        ),
        memberRank[1][0],
      );
    }
  }

  // 6. Más antigua (updated_at más viejo)
  {
    const ranked = [...updatedByItem.entries()]
      .filter(([id]) => itemMap.get(id)?.image_url)
      .map(([itemId, ts]) => ({ itemId, score: -ts }));
    take("oldest", pickUnused(used, ranked), null);
  }

  // 7. Grupo estrella
  if (groupRank[0]) {
    const [gid, info] = groupRank[0];
    const { data: g } = await admin.from("groups").select("name").eq("id", gid).maybeSingle();
    take(
      "star_group",
      pickUnused(
        used,
        info.itemIds.map((itemId) => ({ itemId, score: qtyByItem.get(itemId) || 1 })),
      ),
      g?.name ? String(g.name) : null,
    );
  }

  // 8. Más copias
  {
    const ranked = [...qtyByItem.entries()]
      .filter(([id, qty]) => qty > 1 && itemMap.get(id)?.image_url)
      .map(([itemId, qty]) => ({ itemId, score: qty }));
    const id = pickUnused(used, ranked);
    take("most_copies", id, id != null ? `x${qtyByItem.get(id)}` : null);
  }

  // 9. Más subestimada → 2ª más rara
  {
    const ranked = [...holders.entries()]
      .filter(([id]) => itemMap.get(id)?.image_url)
      .map(([itemId, count]) => ({ itemId, score: -count }))
      .sort((a, b) => b.score - a.score);
    // skip first (already hardest ideally)
    const second = ranked.find((c) => !used.has(c.itemId)) || null;
    take("underrated", second?.itemId ?? null, null);
  }

  // Relleno si faltan slots: cualquiera con imagen no usada
  const order: YearbookAwardId[] = [
    "of_the_year",
    "hardest",
    "most_expensive",
    "best_buy",
    "bias",
    "oldest",
    "star_group",
    "most_copies",
    "underrated",
  ];
  const haveIds = new Set(awards.map((a) => a.id));
  for (const id of order) {
    if (haveIds.has(id)) continue;
    const fallback = withImage.find((it) => !used.has(Number(it.id)));
    if (!fallback) break;
    take(id, Number(fallback.id), null);
    haveIds.add(id);
  }

  // Orden fijo de la rejilla 3x3
  const byId = new Map(awards.map((a) => [a.id, a]));
  const ordered = order.map((id) => byId.get(id)).filter(Boolean) as YearbookAward[];

  const isoPack = await resolveIso(admin, profile?.iso_item_id, wishRows);

  return {
    year,
    displayName,
    awards: ordered.slice(0, 9),
    ...isoPack,
    empty: ordered.length < 3,
  };
}

async function fetchProfileIso(
  admin: SupabaseClient,
  userId: string,
): Promise<{ display_name: string | null; bias_by_group: unknown; iso_item_id: number | null } | null> {
  const withIso = await admin
    .from("profiles")
    .select("display_name, bias_by_group, iso_item_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!withIso.error) {
    return {
      display_name: withIso.data?.display_name ?? null,
      bias_by_group: withIso.data?.bias_by_group ?? null,
      iso_item_id: withIso.data?.iso_item_id != null ? Number(withIso.data.iso_item_id) : null,
    };
  }
  // Columna iso_item_id aún no migrada.
  const fallback = await admin
    .from("profiles")
    .select("display_name, bias_by_group")
    .eq("user_id", userId)
    .maybeSingle();
  if (fallback.error) throw new Error(fallback.error.message);
  return {
    display_name: fallback.data?.display_name ?? null,
    bias_by_group: fallback.data?.bias_by_group ?? null,
    iso_item_id: null,
  };
}

async function fetchWishlist(admin: SupabaseClient, userId: string): Promise<number[]> {
  const ids: number[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await admin
      .from("user_item_statuses")
      .select("item_id")
      .eq("user_id", userId)
      .in("status", ["wishlist", "wish"])
      .gt("qty", 0)
      .range(from, from + page - 1);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    for (const row of data) {
      const id = Number(row.item_id);
      if (Number.isFinite(id)) ids.push(id);
    }
    if (data.length < page) break;
  }
  return [...new Set(ids)];
}

async function resolveIso(
  admin: SupabaseClient,
  rawIsoId: unknown,
  wishIds: number[],
): Promise<{ iso: YearbookIso | null; isoCandidates: YearbookIsoCandidate[] }> {
  const preferred = Number(rawIsoId);
  const candidateIds = [...wishIds];
  if (Number.isFinite(preferred) && preferred > 0 && !candidateIds.includes(preferred)) {
    candidateIds.unshift(preferred);
  }
  if (!candidateIds.length) return { iso: null, isoCandidates: [] };

  const items = await fetchItems(admin, candidateIds.slice(0, 80));
  const isoCandidates: YearbookIsoCandidate[] = [];
  for (const item of items) {
    if (!item.image_url || String(item.version || "") === "personal") continue;
    isoCandidates.push({
      itemId: Number(item.id),
      imageUrl: item.image_url,
      member: memberOf(item),
      itemName: item.name,
    });
  }

  const pickId = Number.isFinite(preferred) && preferred > 0 ? preferred : wishIds[0];
  const iso = isoCandidates.find((c) => c.itemId === pickId) || isoCandidates[0] || null;
  return { iso, isoCandidates };
}

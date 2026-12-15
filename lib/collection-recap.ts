import type { SupabaseClient } from "@supabase/supabase-js";
import { canonicalMemberStatName, prettyMemberLabel } from "@/lib/member-labels";
import { isSiteAdminUser, SITE_ADMIN_USER_ID } from "@/lib/site-admin-stock";

export type RecapSlide =
  | {
      kind: "cover";
      totalCards: number;
      displayName: string;
      imageUrls: string[];
    }
  | {
      kind: "top_member";
      name: string;
      count: number;
      pct: number;
      imageUrl: string | null;
      matchesBias: boolean;
    }
  | {
      kind: "rotation";
      members: Array<{ name: string; count: number; imageUrl: string | null }>;
    }
  | {
      kind: "top_group";
      name: string;
      count: number;
      pct: number;
      imageUrl: string | null;
      imageUrls: string[];
    }
  | {
      kind: "rare";
      itemName: string;
      groupName: string | null;
      member: string | null;
      imageUrl: string | null;
      holders: number;
    }
  | {
      kind: "iso";
      itemId: number | null;
      itemName: string;
      member: string | null;
      imageUrl: string | null;
    }
  | {
      kind: "outro";
      totalCards: number;
      topMember: string | null;
      imageUrls: string[];
    };

type HaveRow = { item_id: number; qty: number };
type ItemRow = {
  id: number;
  name: string | null;
  image_url: string | null;
  member: string | null;
  group_id: number | null;
  version: string | null;
};

function skipMemberLabel(pretty: string) {
  return !pretty || /^(ot8|all|varios|all members)$/i.test(pretty) || /ot8/i.test(pretty);
}

function biasNames(biasByGroup: Record<string, unknown> | null | undefined): Set<string> {
  const out = new Set<string>();
  if (!biasByGroup || typeof biasByGroup !== "object") return out;
  for (const value of Object.values(biasByGroup)) {
    const list = Array.isArray(value) ? value : [];
    for (const raw of list) {
      const pretty = prettyMemberLabel(String(raw || ""));
      pretty.split(" · ").forEach((part) => {
        const name = canonicalMemberStatName(part);
        if (name && !skipMemberLabel(name)) out.add(name.toLowerCase());
      });
    }
  }
  return out;
}

async function fetchAllHave(admin: SupabaseClient, userId: string): Promise<HaveRow[]> {
  const rows: HaveRow[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await admin
      .from("user_item_statuses")
      .select("item_id, qty")
      .eq("user_id", userId)
      .eq("status", "have")
      .range(from, from + page - 1);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    for (const row of data) {
      const itemId = Number(row.item_id);
      const qty = Math.max(1, Number(row.qty) || 1);
      if (!Number.isFinite(itemId)) continue;
      rows.push({ item_id: itemId, qty });
    }
    if (data.length < page) break;
  }
  return rows;
}

async function fetchItems(admin: SupabaseClient, ids: number[]): Promise<ItemRow[]> {
  const out: ItemRow[] = [];
  const chunk = 200;
  for (let i = 0; i < ids.length; i += chunk) {
    const slice = ids.slice(i, i + chunk);
    const { data, error } = await admin
      .from("items")
      .select("id, name, image_url, member, group_id, version")
      .in("id", slice);
    if (error) throw new Error(error.message);
    out.push(...((data || []) as ItemRow[]));
  }
  return out;
}

export type RecapIsoCandidate = {
  itemId: number;
  imageUrl: string;
  member: string | null;
  itemName: string | null;
};

/** Arma las slides del recap para un usuario autenticado. */
export async function buildCollectionRecap(
  admin: SupabaseClient,
  userId: string,
): Promise<{ slides: RecapSlide[]; empty: boolean; isoCandidates: RecapIsoCandidate[] }> {
  if (isSiteAdminUser(userId)) {
    return {
      slides: [
        { kind: "cover", totalCards: 0, displayName: "Admin", imageUrls: [] },
        { kind: "outro", totalCards: 0, topMember: null, imageUrls: [] },
      ],
      empty: true,
      isoCandidates: [],
    };
  }

  const [profilePack, haveRows] = await Promise.all([
    fetchRecapProfile(admin, userId),
    fetchAllHave(admin, userId),
  ]);
  const profile = profilePack;

  const displayName = String(profile?.display_name || "MKBees");
  if (!haveRows.length) {
    const isoPack = await loadIsoPack(admin, userId, profile?.iso_item_id ?? null);
    return {
      slides: [
        { kind: "cover", totalCards: 0, displayName, imageUrls: [] },
        ...(isoPack.slide ? [isoPack.slide] : []),
        { kind: "outro", totalCards: 0, topMember: null, imageUrls: [] },
      ],
      empty: true,
      isoCandidates: isoPack.candidates,
    };
  }

  const qtyByItem = new Map<number, number>();
  for (const row of haveRows) {
    qtyByItem.set(row.item_id, (qtyByItem.get(row.item_id) || 0) + row.qty);
  }
  const itemIds = [...qtyByItem.keys()];
  const items = await fetchItems(admin, itemIds);
  const itemMap = new Map(items.map((item) => [Number(item.id), item]));

  const byMember = new Map<string, { count: number; imageUrl: string | null }>();
  const byGroup = new Map<number, { count: number; images: string[] }>();
  const showcaseImages: string[] = [];
  let totalCards = 0;

  for (const [itemId, qty] of qtyByItem) {
    const item = itemMap.get(itemId);
    if (!item) continue;
    if (String(item.version || "") === "personal") continue;
    totalCards += qty;
    if (item.image_url && showcaseImages.length < 8) showcaseImages.push(item.image_url);
    if (item.group_id != null) {
      const gid = Number(item.group_id);
      if (Number.isFinite(gid)) {
        const prev = byGroup.get(gid) || { count: 0, images: [] };
        prev.count += qty;
        if (item.image_url && prev.images.length < 4) prev.images.push(item.image_url);
        byGroup.set(gid, prev);
      }
    }
    const pretty = prettyMemberLabel(item.member);
    if (skipMemberLabel(pretty)) continue;
    pretty.split(" · ").forEach((part) => {
      const name = canonicalMemberStatName(part);
      if (!name || skipMemberLabel(name)) return;
      const prev = byMember.get(name) || { count: 0, imageUrl: null };
      prev.count += qty;
      if (!prev.imageUrl && item.image_url) prev.imageUrl = item.image_url;
      byMember.set(name, prev);
    });
  }

  const slides: RecapSlide[] = [];
  slides.push({ kind: "cover", totalCards, displayName, imageUrls: showcaseImages.slice(0, 5) });

  const memberRank = [...byMember.entries()].sort((a, b) => b[1].count - a[1].count);
  const memberTotal = memberRank.reduce((sum, [, v]) => sum + v.count, 0) || totalCards || 1;
  const biases = biasNames(profile?.bias_by_group as Record<string, unknown> | null);

  if (memberRank[0]) {
    const [name, info] = memberRank[0];
    slides.push({
      kind: "top_member",
      name,
      count: info.count,
      pct: Math.max(1, Math.round((info.count / memberTotal) * 100)),
      imageUrl: info.imageUrl,
      matchesBias: biases.has(name.toLowerCase()),
    });
  }

  const rotation = memberRank.slice(1, 3).map(([name, info]) => ({
    name,
    count: info.count,
    imageUrl: info.imageUrl,
  }));
  if (rotation.length) {
    slides.push({ kind: "rotation", members: rotation });
  }

  const groupRank = [...byGroup.entries()].sort((a, b) => b[1].count - a[1].count);
  if (groupRank[0] && totalCards > 0) {
    const [groupId, groupInfo] = groupRank[0];
    const { data: groupRow } = await admin.from("groups").select("name").eq("id", groupId).maybeSingle();
    const groupName = String(groupRow?.name || "").trim() || `Grupo ${groupId}`;
    slides.push({
      kind: "top_group",
      name: groupName,
      count: groupInfo.count,
      pct: Math.max(1, Math.round((groupInfo.count / totalCards) * 100)),
      imageUrl: groupInfo.images[0] || null,
      imageUrls: groupInfo.images,
    });
  }

  // Rareza: entre las cards del usuario, la de menor holder_count (>= 1).
  let holderRows: Array<{ item_id: number; holder_count: number }> = [];
  {
    const { data } = await admin
      .from("item_holder_counts")
      .select("item_id, holder_count")
      .in("item_id", itemIds)
      .gte("holder_count", 1)
      .order("holder_count", { ascending: true })
      .limit(40);
    holderRows = (data || []).map((row) => ({
      item_id: Number(row.item_id),
      holder_count: Number(row.holder_count) || 0,
    }));
  }

  // Si el cron aún no ha poblado la cache, cuenta al vuelo solo las cards del usuario.
  if (!holderRows.length && itemIds.length) {
    const sample = itemIds.slice(0, 80);
    const live: Array<{ item_id: number; holder_count: number }> = [];
    for (const itemId of sample) {
      const { data, error } = await admin
        .from("user_item_statuses")
        .select("user_id")
        .eq("item_id", itemId)
        .in("status", ["have", "wtt", "wts", "on_its_way", "otw"])
        .neq("user_id", SITE_ADMIN_USER_ID)
        .gt("qty", 0)
        .limit(500);
      if (error) continue;
      const unique = new Set((data || []).map((row) => String(row.user_id)));
      if (unique.size > 0) live.push({ item_id: itemId, holder_count: unique.size });
    }
    live.sort((a, b) => a.holder_count - b.holder_count);
    holderRows = live.slice(0, 40);
  }

  let rarePick: { item: ItemRow; holders: number } | null = null;
  for (const row of holderRows) {
    const item = itemMap.get(Number(row.item_id));
    if (!item || String(item.version || "") === "personal") continue;
    if (!item.image_url) continue;
    rarePick = { item, holders: Number(row.holder_count) || 1 };
    break;
  }

  if (rarePick) {
    let groupName: string | null = null;
    if (rarePick.item.group_id != null) {
      const { data: g } = await admin.from("groups").select("name").eq("id", rarePick.item.group_id).maybeSingle();
      groupName = g?.name ? String(g.name) : null;
    }
    slides.push({
      kind: "rare",
      itemName: String(rarePick.item.name || "Photocard").trim() || "Photocard",
      groupName,
      member: prettyMemberLabel(rarePick.item.member) || null,
      imageUrl: rarePick.item.image_url,
      holders: rarePick.holders,
    });
  }

  const isoPack = await loadIsoPack(admin, userId, profile?.iso_item_id ?? null);
  if (isoPack.slide) slides.push(isoPack.slide);

  slides.push({
    kind: "outro",
    totalCards,
    topMember: memberRank[0]?.[0] || null,
    imageUrls: showcaseImages.slice(0, 6),
  });

  return { slides, empty: totalCards === 0, isoCandidates: isoPack.candidates };
}

async function fetchRecapProfile(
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

async function loadIsoPack(
  admin: SupabaseClient,
  userId: string,
  isoItemId: number | null,
): Promise<{
  slide: Extract<RecapSlide, { kind: "iso" }> | null;
  candidates: RecapIsoCandidate[];
}> {
  const wishIds: number[] = [];
  {
    const { data } = await admin
      .from("user_item_statuses")
      .select("item_id")
      .eq("user_id", userId)
      .in("status", ["wishlist", "wish"])
      .gt("qty", 0)
      .limit(80);
    for (const row of data || []) {
      const id = Number(row.item_id);
      if (Number.isFinite(id)) wishIds.push(id);
    }
  }

  const preferred = isoItemId && Number.isFinite(isoItemId) ? isoItemId : null;
  const ids = [...wishIds];
  if (preferred != null && !ids.includes(preferred)) ids.unshift(preferred);
  // Siempre hay slide ISO en el wrapped (aunque aún no haya wishlist).
  if (!ids.length) {
    return {
      slide: { kind: "iso", itemId: null, itemName: "", member: null, imageUrl: null },
      candidates: [],
    };
  }

  const items = await fetchItems(admin, ids);
  const candidates: RecapIsoCandidate[] = [];
  for (const item of items) {
    if (!item.image_url || String(item.version || "") === "personal") continue;
    candidates.push({
      itemId: Number(item.id),
      imageUrl: item.image_url,
      member: prettyMemberLabel(item.member) || null,
      itemName: item.name,
    });
  }
  if (!candidates.length) {
    return {
      slide: { kind: "iso", itemId: null, itemName: "", member: null, imageUrl: null },
      candidates: [],
    };
  }

  const pick =
    (preferred != null ? candidates.find((c) => c.itemId === preferred) : null) ||
    candidates[0];

  return {
    slide: {
      kind: "iso",
      itemId: pick.itemId,
      itemName: String(pick.itemName || "Photocard").trim() || "Photocard",
      member: pick.member,
      imageUrl: pick.imageUrl,
    },
    candidates,
  };
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Footer from "../components/footer";
import CatalogLoadingFun from "../components/CatalogLoadingFun";
import { useGlobal } from "../context/GlobalContext";
import { supabase } from "@/lib/supabase";
import { hasComplimentaryAccess } from "@/lib/equipo-vip";
import { canCreateShelf, resolveShelfQuota } from "@/lib/shelf-quotas";
import {
  defaultShelfTitle,
  SHELF_SLOT_COUNT,
  slotItemFace,
  type ShelfEditPart,
  type ShelfFaceMode,
  type ShelfKind,
  type ShelfLayout,
  type UserShelfRow,
} from "@/lib/shelf-layout";
import {
  applyLayoutToAllOfKind,
  createUserShelf,
  deleteUserShelf,
  loadOrSeedUserShelves,
  updateShelfLayout,
} from "@/lib/user-shelves";
import { merchAlbumCardHeading } from "@/lib/merch-album-card-display";
import { MERCH_ALBUM_DB_CATEGORY } from "@/lib/merch-album-filter-meta";
import ShelfPreview, { type ShelfPreviewItem } from "./ShelfPreview";
import ShelfConfigurator from "./ShelfConfigurator";

type BinderLite = {
  id: number;
  title: string | null;
  color?: string | null;
  cover_url?: string | null;
};

type AlbumLite = {
  id: string;
  name: string;
  image_url: string;
  album_title?: string | null;
  album_version?: string | null;
};

export default function ShelvesHubClient() {
  const router = useRouter();
  const { profile, showAlert, showConfirm, t } = useGlobal();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [shelves, setShelves] = useState<UserShelfRow[]>([]);
  const [extraBindersShelves, setExtraBindersShelves] = useState(0);
  const [extraAlbumsShelves, setExtraAlbumsShelves] = useState(0);
  const [bindersIdx, setBindersIdx] = useState(0);
  const [albumsIdx, setAlbumsIdx] = useState(0);
  const [binders, setBinders] = useState<BinderLite[]>([]);
  const [albums, setAlbums] = useState<AlbumLite[]>([]);
  const [configureShelf, setConfigureShelf] = useState<UserShelfRow | null>(null);
  const [configureEditPart, setConfigureEditPart] = useState<ShelfEditPart | null>(null);
  const [creating, setCreating] = useState<ShelfKind | null>(null);
  const [deleting, setDeleting] = useState<ShelfKind | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  const isAdmin = hasComplimentaryAccess(email);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setUserId(null);
      setEmail(null);
      setShelves([]);
      setBinders([]);
      setAlbums([]);
      setLoading(false);
      return;
    }
    setUserId(auth.user.id);
    setEmail(auth.user.email || null);

    const { data: prof } = await supabase
      .from("profiles")
      .select("extra_shelves_binders, extra_shelves_albums")
      .eq("user_id", auth.user.id)
      .maybeSingle();
    setExtraBindersShelves(Number((prof as { extra_shelves_binders?: number } | null)?.extra_shelves_binders) || 0);
    setExtraAlbumsShelves(Number((prof as { extra_shelves_albums?: number } | null)?.extra_shelves_albums) || 0);

    const { shelves: loaded } = await loadOrSeedUserShelves(auth.user.id, t);
    setShelves(loaded);

    const { data: binderRows } = await supabase
      .from("binders")
      .select("id, title, color, cover_url")
      .eq("user_id", auth.user.id)
      .order("id", { ascending: true });
    setBinders((binderRows as BinderLite[]) || []);

    const { data: statusRows } = await supabase
      .from("user_merch_statuses")
      .select("merch_id, qty")
      .eq("user_id", auth.user.id)
      .eq("status", "have")
      .gt("qty", 0);

    const merchIds = [...new Set((statusRows || []).map((r: { merch_id: string }) => String(r.merch_id)))];
    let albumRows: AlbumLite[] = [];
    if (merchIds.length) {
      const { data: merch } = await supabase
        .from("merch_items")
        .select("id, name, image_url, category, album_title, album_type, album_version")
        .in("id", merchIds.slice(0, 200));
      albumRows = ((merch || []) as Array<
        AlbumLite & { category?: string; album_type?: string | null }
      >)
        .filter((m) => m.category === MERCH_ALBUM_DB_CATEGORY || Boolean(m.album_title))
        .map((m) => ({
          id: String(m.id),
          name:
            merchAlbumCardHeading({
              album_title: m.album_title,
              album_type: m.album_type,
              album_version: m.album_version,
              name: m.name,
              image_url: m.image_url,
            }) || m.name,
          image_url: m.image_url,
          album_title: m.album_title,
          album_version: m.album_version,
        }));
    }
    setAlbums(albumRows);
    setLoading(false);
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const bindersShelves = useMemo(
    () => shelves.filter((s) => s.kind === "binders").sort((a, b) => a.sort_index - b.sort_index),
    [shelves],
  );
  const albumsShelves = useMemo(
    () => shelves.filter((s) => s.kind === "albums").sort((a, b) => a.sort_index - b.sort_index),
    [shelves],
  );

  useEffect(() => {
    if (bindersIdx >= bindersShelves.length) setBindersIdx(Math.max(0, bindersShelves.length - 1));
  }, [bindersShelves.length, bindersIdx]);
  useEffect(() => {
    if (albumsIdx >= albumsShelves.length) setAlbumsIdx(Math.max(0, albumsShelves.length - 1));
  }, [albumsShelves.length, albumsIdx]);

  const activeBindersShelf = bindersShelves[bindersIdx] || null;
  const activeAlbumsShelf = albumsShelves[albumsIdx] || null;

  const binderItems: ShelfPreviewItem[] = useMemo(
    () =>
      binders.map((b) => ({
        id: String(b.id),
        title: b.title || t("binder_shelf.default_name") || `Binder ${b.id}`,
        imageUrl: b.cover_url,
        color: b.color,
      })),
    [binders, t],
  );

  const albumItems: ShelfPreviewItem[] = useMemo(
    () =>
      albums.map((a) => ({
        id: a.id,
        title: a.name,
        imageUrl: a.image_url,
      })),
    [albums],
  );

  const bindersQuota = resolveShelfQuota({
    kind: "binders",
    isAdmin,
    extraShelvesBinders: extraBindersShelves,
    extraShelvesAlbums: extraAlbumsShelves,
  });
  const albumsQuota = resolveShelfQuota({
    kind: "albums",
    isAdmin,
    extraShelvesBinders: extraBindersShelves,
    extraShelvesAlbums: extraAlbumsShelves,
  });

  const addShelf = async (kind: ShelfKind) => {
    if (!userId) {
      showAlert(t("auth.login_required_title"), t("auth.login_required_body"));
      return;
    }
    const list = kind === "binders" ? bindersShelves : albumsShelves;
    const quota = kind === "binders" ? bindersQuota : albumsQuota;
    if (!canCreateShelf(list.length, quota.max)) {
      const go = await showConfirm(t("common.confirm"), t("shelves.limit_msg"));
      if (go) router.push(`/shop?item=shelves`);
      return;
    }
    setCreating(kind);
    try {
      const { shelf, error } = await createUserShelf({
        userId,
        kind,
        title: defaultShelfTitle(kind, list.length, t),
        sortIndex: list.length,
      });
      // createUserShelf ya guarda en local si falla la DB; no bloquear si hay shelf.
      if (!shelf) {
        showAlert(t("shelves.title"), error || t("shelves.create_error"));
        return;
      }
      setShelves((prev) => [...prev, shelf]);
      if (kind === "binders") setBindersIdx(list.length);
      else setAlbumsIdx(list.length);
    } finally {
      setCreating(null);
    }
  };

  const removeShelf = async (kind: ShelfKind) => {
    if (!userId) {
      showAlert(t("auth.login_required_title"), t("auth.login_required_body"));
      return;
    }
    const list = kind === "binders" ? bindersShelves : albumsShelves;
    const active = kind === "binders" ? activeBindersShelf : activeAlbumsShelf;
    if (!active) return;
    if (list.length <= 1) {
      showAlert(t("shelves.title"), t("shelves.delete_shelf_last"));
      return;
    }
    const ok = await showConfirm(t("common.confirm"), t("shelves.delete_shelf_confirm"));
    if (!ok) return;
    setDeleting(kind);
    try {
      const { ok: deleted, error } = await deleteUserShelf({ userId, shelfId: active.id });
      if (!deleted) {
        showAlert(t("shelves.title"), error || t("shelves.delete_error"));
        return;
      }
      const next = shelves.filter((s) => s.id !== active.id);
      setShelves(next);
      const remaining = next.filter((s) => s.kind === kind);
      if (kind === "binders") setBindersIdx((i) => Math.min(i, Math.max(0, remaining.length - 1)));
      else setAlbumsIdx((i) => Math.min(i, Math.max(0, remaining.length - 1)));
      if (configureShelf?.id === active.id) {
        setConfigureShelf(null);
        setConfigureEditPart(null);
      }
    } finally {
      setDeleting(null);
    }
  };

  const saveConfigure = async (
    layout: ShelfLayout,
    opts: { applyToAll: boolean; title: string },
  ) => {
    if (!configureShelf || !userId) return;
    if (opts.applyToAll) {
      await applyLayoutToAllOfKind(userId, configureShelf.kind, layout);
      setShelves((prev) =>
        prev.map((s) =>
          s.kind === configureShelf.kind
            ? { ...s, layout, title: s.id === configureShelf.id ? opts.title : s.title }
            : s,
        ),
      );
      await updateShelfLayout(configureShelf.id, layout, opts.title, userId);
    } else {
      const res = await updateShelfLayout(configureShelf.id, layout, opts.title, userId);
      if (res.error && /relation|does not exist/i.test(res.error)) {
        // localStorage already updated — aesthetic kept when returning
      }
      setShelves((prev) =>
        prev.map((s) => (s.id === configureShelf.id ? { ...s, layout, title: opts.title } : s)),
      );
    }
  };

  const rotateShelfItem = async (shelf: UserShelfRow, itemId: string) => {
    if (!userId) return;
    const slots = [...(shelf.layout.slots || [])];
    while (slots.length < SHELF_SLOT_COUNT) slots.push(null);
    const idx = slots.findIndex((s) => s?.kind === "item" && s.itemId === itemId);
    if (idx < 0) return;
    const cur = slots[idx]!;
    if (cur.kind !== "item") return;
    const shelfFace: ShelfFaceMode = shelf.layout.faceMode === "spine" ? "spine" : "front";
    const current = slotItemFace(cur, shelfFace);
    const next: ShelfFaceMode = current === "spine" ? "front" : "spine";
    slots[idx] = { kind: "item", itemId: cur.itemId, face: next };
    const layout: ShelfLayout = { ...shelf.layout, slots };
    setShelves((prev) => prev.map((s) => (s.id === shelf.id ? { ...s, layout } : s)));
    await updateShelfLayout(shelf.id, layout, shelf.title, userId);
  };

  const pageLabel = (idx: number, total: number) =>
    total <= 0 ? "0 / 0" : t("shelves.page_of").replace("{n}", String(idx + 1)).replace("{total}", String(total));

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-main)", color: "var(--text-main)" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: isMobile ? "24px 16px 48px" : "36px 24px 64px" }}>
        <h1
          className="tan-font shop-hero-headline"
          style={{ fontWeight: 950, fontSize: isMobile ? 28 : 36, marginBottom: 8, lineHeight: 1.12 }}
        >
          {t("shelves.title")}
        </h1>
        {!userId ? (
          <p style={{ color: "var(--text-muted)", fontWeight: 600, marginBottom: 24 }}>
            {t("auth.binders_login_body")}
          </p>
        ) : null}

        {!userId && !loading && (
          <div
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--color-border)",
              borderRadius: 20,
              padding: 24,
              marginBottom: 24,
              textAlign: "center",
            }}
          >
            <p style={{ color: "var(--text-main)", fontWeight: 800, marginBottom: 16 }}>{t("auth.login_required_body")}</p>
            <button
              type="button"
              onClick={() => router.push("/login")}
              style={{
                background: "var(--color-primary)",
                color: "#111",
                border: "none",
                borderRadius: 999,
                padding: "12px 22px",
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              {t("auth.login_cta")}
            </button>
          </div>
        )}

        {loading ? (
          <CatalogLoadingFun title={t("common.page_loading_title")} />
        ) : userId ? (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
                gap: 20,
                marginBottom: 20,
              }}
            >
              {activeBindersShelf ? (
                <ShelfPreview
                  title={activeBindersShelf.title || t("shelves.kind_binders")}
                  layout={activeBindersShelf.layout}
                  items={binderItems}
                  pageLabel={pageLabel(bindersIdx, bindersShelves.length)}
                  canPrev={bindersIdx > 0}
                  canNext={bindersIdx < bindersShelves.length - 1}
                  onPrev={() => setBindersIdx((i) => Math.max(0, i - 1))}
                  onNext={() => setBindersIdx((i) => Math.min(bindersShelves.length - 1, i + 1))}
                  onOpen={() => router.push("/binders/manage")}
                  onItemOpen={(id) => router.push(`/binder?binderId=${encodeURIComponent(id)}`)}
                  onItemRotate={(id) => void rotateShelfItem(activeBindersShelf, id)}
                  onConfigure={() => {
                    setConfigureEditPart(null);
                    setConfigureShelf(activeBindersShelf);
                  }}
                  onAddShelf={() => void addShelf("binders")}
                  addShelfBusy={creating === "binders"}
                  addShelfLabel={`${t("shelves.add_binders")} (${bindersShelves.length}/${bindersQuota.label})`}
                  onDeleteShelf={() => void removeShelf("binders")}
                  deleteShelfBusy={deleting === "binders"}
                  deleteShelfDisabled={bindersShelves.length <= 1}
                  deleteShelfLabel={t("shelves.delete_shelf")}
                  editMode
                  onEditPart={(part) => {
                    setConfigureEditPart(part);
                    setConfigureShelf(activeBindersShelf);
                  }}
                  configureLabel={t("shelves.configure")}
                  enterLabel={t("shelves.kind_binders")}
                  emptyLabel={t("shelves.empty_binders")}
                  t={t}
                />
              ) : null}

              {activeAlbumsShelf ? (
                <ShelfPreview
                  title={activeAlbumsShelf.title || t("shelves.kind_albums")}
                  layout={activeAlbumsShelf.layout}
                  items={albumItems}
                  pageLabel={pageLabel(albumsIdx, albumsShelves.length)}
                  canPrev={albumsIdx > 0}
                  canNext={albumsIdx < albumsShelves.length - 1}
                  onPrev={() => setAlbumsIdx((i) => Math.max(0, i - 1))}
                  onNext={() => setAlbumsIdx((i) => Math.min(albumsShelves.length - 1, i + 1))}
                  onOpen={() => router.push("/albums")}
                  onItemOpen={(id) => router.push(`/albums?info=${encodeURIComponent(id)}`)}
                  onItemRotate={(id) => void rotateShelfItem(activeAlbumsShelf, id)}
                  onConfigure={() => {
                    setConfigureEditPart(null);
                    setConfigureShelf(activeAlbumsShelf);
                  }}
                  onAddShelf={() => void addShelf("albums")}
                  addShelfBusy={creating === "albums"}
                  addShelfLabel={`${t("shelves.add_albums")} (${albumsShelves.length}/${albumsQuota.label})`}
                  onDeleteShelf={() => void removeShelf("albums")}
                  deleteShelfBusy={deleting === "albums"}
                  deleteShelfDisabled={albumsShelves.length <= 1}
                  deleteShelfLabel={t("shelves.delete_shelf")}
                  editMode
                  onEditPart={(part) => {
                    setConfigureEditPart(part);
                    setConfigureShelf(activeAlbumsShelf);
                  }}
                  configureLabel={t("shelves.configure")}
                  enterLabel={t("shelves.kind_albums")}
                  emptyLabel={t("shelves.empty_albums")}
                  t={t}
                />
              ) : null}
            </div>
          </>
        ) : null}
      </div>

      {configureShelf ? (
        <ShelfConfigurator
          open
          title={configureShelf.title}
          layout={configureShelf.layout}
          availableItems={configureShelf.kind === "binders" ? binderItemsAll(binders, t) : albumItemsAll(albums)}
          shelfKind={configureShelf.kind === "albums" ? "albums" : "binders"}
          onClose={() => {
            setConfigureShelf(null);
            setConfigureEditPart(null);
          }}
          onSave={saveConfigure}
          t={t}
          initialEditPart={configureEditPart}
        />
      ) : null}

      <Footer />
    </div>
  );
}

function binderItemsAll(binders: BinderLite[], t: (k: string) => string): ShelfPreviewItem[] {
  return binders.map((b) => ({
    id: String(b.id),
    title: b.title || t("binder_shelf.default_name") || `Binder ${b.id}`,
    imageUrl: b.cover_url,
    color: b.color,
  }));
}

function albumItemsAll(albums: AlbumLite[]): ShelfPreviewItem[] {
  return albums.map((a) => ({ id: a.id, title: a.name, imageUrl: a.image_url }));
}

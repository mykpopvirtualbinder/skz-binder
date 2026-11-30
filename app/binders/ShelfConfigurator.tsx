"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useOverlayDismiss } from "@/lib/use-overlay-dismiss";
import {
  SHELF_BACKDROPS,
  SHELF_BOARD_FONTS,
  SHELF_BOARD_LABEL_COLORS,
  SHELF_BOARD_LABEL_SIZES,
  SHELF_BOARD_PATTERNS,
  SHELF_COLS,
  SHELF_DECOR_COLORS,
  SHELF_DECOR_GROUPS,
  SHELF_DECORS,
  SHELF_FINISHES,
  SHELF_GROUP_LOGOS,
  SHELF_LIGHT_COLOR_PRESETS,
  SHELF_LIGHTS,
  SHELF_ROWS,
  SHELF_SKZOO_POSES,
  SHELF_SLOT_COUNT,
  emptyBoardLabels,
  emptyShelfSlots,
  isMemberMedalPath,
  isSkzooFamily,
  memberMedalGroupId,
  memberMedalGroupLabel,
  memberMedalGroupLogo,
  memberMedalLabel,
  resolveLightPaint,
  slotsItemIds,
  type ShelfBoardFont,
  type ShelfBoardLabelSize,
  type ShelfBoardPattern,
  type ShelfBoardShape,
  type ShelfBoardThickness,
  type ShelfContentAlign,
  type ShelfDecorColor,
  type ShelfDecorFamily,
  type ShelfDecorGroupId,
  type ShelfEditPart,
  type ShelfFaceMode,
  type ShelfLayout,
  type ShelfSlot,
} from "@/lib/shelf-layout";
import ShelfPreview, { ShelfLights, type ShelfPreviewItem as PreviewItem } from "./ShelfPreview";
import ShelfDecorFigurine from "./ShelfDecorFigurine";

type Props = {
  open: boolean;
  title: string;
  layout: ShelfLayout;
  availableItems: PreviewItem[];
  /** binders → label “Binder”; albums → “Álbum”. */
  shelfKind?: "binders" | "albums";
  onClose: () => void;
  onSave: (next: ShelfLayout, opts: { applyToAll: boolean; title: string }) => Promise<void> | void;
  t: (k: string) => string;
  /** Open a specific mini editor when the modal mounts (hub click on light/decor/…). */
  initialEditPart?: ShelfEditPart | null;
};

type PaintMode =
  | { mode: "item"; itemId: string }
  | { mode: "decor"; decorId: ShelfDecorFamily; color: ShelfDecorColor; asset?: string | null }
  | { mode: "erase" };

type MiniKind = Exclude<ShelfEditPart, { slot: number }> | "slot";

export default function ShelfConfigurator({
  open,
  title: initialTitle,
  layout: initialLayout,
  availableItems,
  shelfKind = "binders",
  onClose,
  onSave,
  t,
  initialEditPart = null,
}: Props) {
  const [layout, setLayout] = useState<ShelfLayout>(initialLayout);
  const [title, setTitle] = useState(initialTitle);
  const [applyToAll, setApplyToAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paint, setPaint] = useState<PaintMode>({ mode: "erase" });
  const [decorPick, setDecorPick] = useState<ShelfDecorFamily>("lightstick");
  const [decorColor, setDecorColor] = useState<ShelfDecorColor>(0);
  const [logoAsset, setLogoAsset] = useState<string | null>(SHELF_GROUP_LOGOS[0]?.path || null);
  const [medalAsset, setMedalAsset] = useState<string | null>(null);
  const [skzooAsset, setSkzooAsset] = useState<string | null>(null);
  const [memberPaths, setMemberPaths] = useState<string[]>([]);
  const [medalGroup, setMedalGroup] = useState<string | null>(null);
  const [decorGroup, setDecorGroup] = useState<ShelfDecorGroupId>("plush");
  const [mini, setMini] = useState<MiniKind | null>(null);
  const [slotFocus, setSlotFocus] = useState<number | null>(null);
  const [slotTab, setSlotTab] = useState<"item" | "decor" | "erase">("decor");
  useOverlayDismiss(open && !mini, onClose);

  const paintItemLabel = shelfKind === "albums" ? t("shelves.paint_album") : t("shelves.paint_binder");

  const memberGroups = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of memberPaths) {
      const g = memberMedalGroupId(p);
      if (!g) continue;
      const list = map.get(g) || [];
      list.push(p);
      map.set(g, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [memberPaths]);

  const medalMembers = useMemo(() => {
    if (!medalGroup) return [];
    return memberGroups.find(([g]) => g === medalGroup)?.[1] || [];
  }, [memberGroups, medalGroup]);

  useEffect(() => {
    if (!open) return;
    setLayout(initialLayout);
    setTitle(initialTitle);
    setApplyToAll(false);
    setPaint({ mode: "erase" });
    setSlotTab(availableItems.length ? "item" : "erase");
    if (availableItems.length) {
      setPaint({ mode: "item", itemId: availableItems[0]!.id });
    }
    if (initialEditPart) {
      if (typeof initialEditPart === "object" && "slot" in initialEditPart) {
        const idx = initialEditPart.slot;
        setSlotFocus(idx);
        const existing = initialLayout.slots[idx];
        if (existing?.kind === "decor") {
          setSlotTab("decor");
          setDecorPick(existing.decorId);
          if (existing.asset) setSkzooAsset(existing.asset);
          setPaint({
            mode: "decor",
            decorId: existing.decorId,
            color: (existing.color ?? 0) as ShelfDecorColor,
            asset: existing.asset ?? null,
          });
          setMini("decor");
        } else {
          setSlotTab(availableItems.length ? "item" : "erase");
          if (existing?.kind === "item") {
            setPaint({ mode: "item", itemId: existing.itemId });
          } else if (availableItems[0]) {
            setPaint({ mode: "item", itemId: availableItems[0].id });
          }
          setMini("slot");
        }
      } else {
        setMini(initialEditPart);
        setSlotFocus(null);
        if (initialEditPart === "decor") {
          setSlotTab("decor");
        } else if (initialEditPart === "slots") {
          setSlotTab(availableItems.length ? "item" : "erase");
        }
      }
    } else {
      setMini(null);
      setSlotFocus(null);
    }
  }, [open, initialLayout, initialTitle, initialEditPart]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/avatars/catalog");
        if (!res.ok) return;
        const data = (await res.json()) as { vipBadges?: { members?: string[] } };
        const members = (data.vipBadges?.members || []).filter(isMemberMedalPath);
        if (!cancelled) {
          setMemberPaths(members);
          setMedalAsset((prev) => prev || members[0] || null);
          setMedalGroup((prev) => {
            if (prev) return prev;
            const first = members[0] ? memberMedalGroupId(members[0]) : null;
            return first || null;
          });
        }
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const placedItemIds = useMemo(() => new Set(slotsItemIds(layout.slots)), [layout.slots]);
  const focusItemId =
    slotFocus != null && layout.slots[slotFocus]?.kind === "item"
      ? layout.slots[slotFocus]!.itemId
      : null;
  /** No duplicar: ocultar ya colocados, salvo el del hueco enfocado. */
  const placeableItems = useMemo(
    () => availableItems.filter((it) => !placedItemIds.has(it.id) || it.id === focusItemId),
    [availableItems, placedItemIds, focusItemId],
  );

  if (!open) return null;

  const assetForDecor = (id: ShelfDecorFamily, skzooOverride?: string | null): string | null => {
    if (id === "grouplogo") return logoAsset || SHELF_GROUP_LOGOS[0]?.path || null;
    if (id === "membermedal") return medalAsset || memberPaths[0] || null;
    if (isSkzooFamily(id)) {
      if (skzooOverride) return skzooOverride;
      if (decorPick === id && skzooAsset) return skzooAsset;
      return SHELF_SKZOO_POSES[id]?.cute || null;
    }
    return null;
  };

  const openPart = (part: ShelfEditPart) => {
    if (typeof part === "object" && "slot" in part) {
      setSlotFocus(part.slot);
      const existing = layout.slots[part.slot];
      if (existing?.kind === "decor") {
        setSlotTab("decor");
        setDecorPick(existing.decorId);
        if (existing.asset) setSkzooAsset(existing.asset);
        setPaint({
          mode: "decor",
          decorId: existing.decorId,
          color: (existing.color ?? 0) as ShelfDecorColor,
          asset: existing.asset ?? null,
        });
        setMini("decor");
      } else if (existing?.kind === "item") {
        setSlotTab("item");
        setPaint({ mode: "item", itemId: existing.itemId });
        setMini("slot");
      } else if (paint.mode === "decor") {
        // Hueco vacío mientras se coloca decoración
        setSlotTab("decor");
        setMini("decor");
      } else {
        setSlotTab(availableItems.length ? "item" : "erase");
        if (availableItems[0]) setPaint({ mode: "item", itemId: availableItems[0].id });
        setMini("slot");
      }
      return;
    }
    if (part === "decor") {
      setSlotTab("decor");
      setPaint({
        mode: "decor",
        decorId: decorPick,
        color: decorColor,
        asset: assetForDecor(decorPick),
      });
    } else if (part === "slots") {
      setSlotTab(availableItems.length ? "item" : "erase");
      if (availableItems[0]) setPaint({ mode: "item", itemId: availableItems[0].id });
      else setPaint({ mode: "erase" });
    }
    setMini(part);
  };

  const paintSlotWith = (index: number, mode: PaintMode) => {
    setLayout((prev) => {
      const slots = [...prev.slots];
      while (slots.length < SHELF_SLOT_COUNT) slots.push(null);
      if (mode.mode === "erase") slots[index] = null;
      else if (mode.mode === "item") {
        slots[index] = {
          kind: "item",
          itemId: mode.itemId,
          face: prev.faceMode === "spine" ? "spine" : "front",
        };
      } else
        slots[index] = {
          kind: "decor",
          decorId: mode.decorId,
          color: mode.color,
          asset: mode.asset ?? null,
        };
      return { ...prev, slots };
    });
  };

  /** Coloca en el hueco enfocado (flujo: primero hueco, luego elección). */
  const placeOnFocused = (mode: PaintMode) => {
    if (slotFocus == null) return;
    paintSlotWith(slotFocus, mode);
  };

  /** Gira solo el binder/álbum del hueco (frente ↔ canto), sin tocar el resto. */
  const setFocusedItemFace = (mode: ShelfFaceMode) => {
    if (slotFocus == null) return;
    setLayout((prev) => {
      const slots = [...prev.slots];
      while (slots.length < SHELF_SLOT_COUNT) slots.push(null);
      const cur = slots[slotFocus];
      if (!cur || cur.kind !== "item") return prev;
      slots[slotFocus] = { kind: "item", itemId: cur.itemId, face: mode };
      return { ...prev, slots };
    });
  };

  const focusedSlot = slotFocus != null ? layout.slots[slotFocus] ?? null : null;
  const focusedItemFace: ShelfFaceMode | null =
    focusedSlot?.kind === "item"
      ? focusedSlot.face === "spine" || focusedSlot.face === "front"
        ? focusedSlot.face
        : layout.faceMode === "spine"
          ? "spine"
          : "front"
      : null;

  const selectDecor = (decorId: ShelfDecorFamily, color: ShelfDecorColor, asset: string | null) => {
    const next: PaintMode = { mode: "decor", decorId, color, asset };
    setPaint(next);
    placeOnFocused(next);
  };

  const setBoardLabel = (row: number, value: string) => {
    setLayout((prev) => {
      const boardLabels = [...(prev.boardLabels || emptyBoardLabels())];
      while (boardLabels.length < SHELF_ROWS) boardLabels.push("");
      boardLabels[row] = value.slice(0, 48);
      return { ...prev, boardLabels };
    });
  };

  const previewAssetFor = (id: ShelfDecorFamily): string | null => {
    if (id === "grouplogo") return logoAsset;
    if (id === "membermedal") return medalAsset;
    if (isSkzooFamily(id)) {
      if (decorPick === id && skzooAsset) return skzooAsset;
      return SHELF_SKZOO_POSES[id]?.cute || null;
    }
    return null;
  };

  const fillAuto = () => {
    const slots = emptyShelfSlots();
    let i = 0;
    const face: ShelfFaceMode = layout.faceMode === "spine" ? "spine" : "front";
    for (const it of availableItems) {
      if (i >= SHELF_SLOT_COUNT) break;
      if (i === 3 || i === 9 || i === 15) {
        const d = SHELF_DECORS[i % SHELF_DECORS.length]!;
        const asset = assetForDecor(d.id);
        slots[i++] = { kind: "decor", decorId: d.id, color: (i % 4) as ShelfDecorColor, asset };
      }
      if (i >= SHELF_SLOT_COUNT) break;
      slots[i++] = { kind: "item", itemId: it.id, face };
    }
    setLayout((p) => ({ ...p, slots }));
  };

  const itemById = new Map(availableItems.map((x) => [x.id, x]));
  const colors = SHELF_DECOR_COLORS[decorPick] || [];
  const needsAsset = SHELF_DECORS.find((d) => d.id === decorPick)?.needsAsset;
  const skzooPose = SHELF_SKZOO_POSES[decorPick];
  const activeDecorAsset = assetForDecor(decorPick);
  const activeDecorGroup =
    SHELF_DECOR_GROUPS.find((g) => g.ids.includes(decorPick)) ||
    SHELF_DECOR_GROUPS.find((g) => g.id === decorGroup) ||
    SHELF_DECOR_GROUPS[0]!;
  const decorsInGroup = activeDecorGroup.ids
    .map((id) => SHELF_DECORS.find((d) => d.id === id))
    .filter((d): d is (typeof SHELF_DECORS)[number] => Boolean(d));

  const clearSlots = () => setLayout((p) => ({ ...p, slots: emptyShelfSlots() }));

  const slotActionBtn = (primary: boolean): React.CSSProperties => ({
    flex: "1 1 140px",
    padding: "10px 14px",
    borderRadius: 12,
    border: primary ? "none" : "1px solid var(--color-border)",
    background: primary ? "var(--color-primary)" : "var(--bg-card)",
    color: primary ? "#111" : "var(--text-main)",
    fontWeight: 900,
    fontSize: 13,
    cursor: "pointer",
    textAlign: "center",
  });

  return (
    <div
      role="presentation"
      className="shelf-config-modal-overlay"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1400,
        background: "color-mix(in srgb, var(--text-main) 35%, transparent)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "max(10px, env(safe-area-inset-top, 0px)) 12px max(10px, env(safe-area-inset-bottom, 0px))",
        boxSizing: "border-box",
      }}
    >
      <div
        role="dialog"
        aria-modal
        aria-label={t("shelves.configure")}
        data-modal-scroll
        className="shelf-config-modal-shell"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(720px, 100%)",
          maxHeight: "min(920px, calc(100dvh - 20px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)))",
          borderRadius: 20,
          border: "1px solid var(--color-border)",
          background: "var(--bg-main)",
          boxShadow: "0 24px 64px color-mix(in srgb, var(--text-main) 25%, transparent)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          minHeight: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 16px",
            borderBottom: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            flexShrink: 0,
            zIndex: 5,
          }}
        >
          <strong style={{ fontSize: 16 }}>{t("shelves.configure")}</strong>
          <button type="button" data-kbd="cancel" onClick={onClose} style={closeBtnStyle} aria-label={t("common.close")}>
            <X size={16} strokeWidth={2.5} />
          </button>
        </div>

        <div
          className="shelf-config-modal-body"
          style={{
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 14,
            overflowY: "auto",
            overflowX: "hidden",
            flex: 1,
            minHeight: 0,
            WebkitOverflowScrolling: "touch",
            overscrollBehavior: "contain",
            touchAction: "pan-y",
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontWeight: 700, fontSize: 13 }}>
            {t("shelves.shelf_name")}
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid var(--color-border)",
                background: "var(--bg-card)",
                color: "var(--text-main)",
                fontWeight: 700,
              }}
            />
          </label>

          <div>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>{t("shelves.preview")}</div>
            <div
              style={{
                borderRadius: 16,
                overflow: "auto",
                border: "1px solid var(--color-border)",
                maxHeight: "min(28svh, 240px)",
                WebkitOverflowScrolling: "touch",
              }}
            >
              <ShelfPreview
                title={title}
                layout={layout}
                items={availableItems}
                pageLabel="1 / 1"
                canPrev={false}
                canNext={false}
                onPrev={() => {}}
                onNext={() => {}}
                onOpen={() => {}}
                onConfigure={() => {}}
                configureLabel=""
                emptyLabel={t("shelves.empty")}
                t={t}
                compact
                hideChrome
                editMode
                onEditPart={openPart}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {(
              [
                [
                  "face",
                  shelfKind === "albums" ? t("shelves.face_mode_albums") : t("shelves.face_mode_binders"),
                ],
                ["backdrop", t("shelves.backdrop")],
                ["finish", t("shelves.board_color")],
                ["light", t("shelves.light")],
                ["labels", t("shelves.board_labels")],
                [
                  "slots",
                  shelfKind === "albums" ? t("shelves.slots_editor_albums") : t("shelves.slots_editor_binders"),
                ],
                ["decor", t("shelves.add_decoration")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => openPart(id)}
                style={chipStyle(mini === id)}
              >
                {label}
              </button>
            ))}
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={applyToAll} onChange={(e) => setApplyToAll(e.target.checked)} />
            {t("shelves.apply_all")}
          </label>
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "flex-end",
            padding: "12px 16px",
            borderTop: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            data-kbd="cancel"
            onClick={onClose}
            style={{
              padding: "10px 16px",
              borderRadius: 12,
              border: "1px solid var(--color-border)",
              background: "var(--bg-card)",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            data-kbd="confirm"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(layout, { applyToAll, title: title.trim() || initialTitle });
                onClose();
              } finally {
                setSaving(false);
              }
            }}
            style={{
              padding: "10px 16px",
              borderRadius: 12,
              border: "none",
              background: "var(--color-primary)",
              color: "#111",
              fontWeight: 900,
              cursor: saving ? "wait" : "pointer",
            }}
          >
            {saving ? t("common.saving") || t("common.loading") : t("common.save")}
          </button>
        </div>
      </div>

      {mini ? (
        <MiniPanel
          title={
            mini === "face"
              ? shelfKind === "albums"
                ? t("shelves.face_mode_albums")
                : t("shelves.face_mode_binders")
              : mini === "backdrop"
                ? t("shelves.backdrop")
                : mini === "finish"
                  ? t("shelves.board_color")
                  : mini === "light"
                    ? t("shelves.light")
                    : mini === "labels"
                      ? t("shelves.board_labels")
                      : mini === "decor"
                        ? t("shelves.add_decoration")
                        : shelfKind === "albums"
                          ? t("shelves.slots_editor_albums")
                          : t("shelves.slots_editor_binders")
          }
          onClose={() => {
            setMini(null);
            setSlotFocus(null);
          }}
          t={t}
        >
          {mini === "face" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {focusedItemFace != null ? (
                <>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>
                    {shelfKind === "albums" ? t("shelves.face_item_hint_albums") : t("shelves.face_item_hint_binders")}
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    {(["front", "spine"] as ShelfFaceMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFocusedItemFace(mode)}
                        style={{ ...chipStyle(focusedItemFace === mode), flex: 1 }}
                      >
                        {mode === "front" ? t("shelves.face_front") : t("shelves.face_spine")}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>
                    {t("shelves.face_default_hint")}
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    {(["front", "spine"] as ShelfFaceMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setLayout((p) => ({ ...p, faceMode: mode }))}
                        style={{ ...chipStyle(layout.faceMode === mode), flex: 1 }}
                      >
                        {mode === "front" ? t("shelves.face_front") : t("shelves.face_spine")}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {layout.faceMode === "spine" || focusedItemFace === "spine" ? (
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>{t("shelves.content_align")}</div>
                  <p style={{ margin: "0 0 8px", fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                    {t("shelves.content_align_hint")}
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    {(["left", "center", "right"] as ShelfContentAlign[]).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => setLayout((p) => ({ ...p, contentAlign: align }))}
                        style={{ ...chipStyle((layout.contentAlign || "center") === align), flex: 1 }}
                      >
                        {t(`shelves.content_align_${align}`)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {mini === "backdrop" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <ChipGroup
                label={t("shelves.backdrop")}
                options={Object.entries(SHELF_BACKDROPS).map(([id, meta]) => ({ id, label: t(meta.labelKey) }))}
                value={layout.backdrop}
                onChange={(id) =>
                  setLayout((p) => ({ ...p, backdrop: id as ShelfLayout["backdrop"], backdropImage: null }))
                }
              />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontWeight: 800, fontSize: 13 }}>{t("shelves.backdrop_image")}</div>
                <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                  {t("shelves.backdrop_image_hint")}
                </p>
                <input
                  value={layout.backdropImage || ""}
                  onChange={(e) => setLayout((p) => ({ ...p, backdropImage: e.target.value.trim() || null }))}
                  placeholder="https://…"
                  style={inputStyle}
                />
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px dashed var(--color-border)",
                    background: "var(--bg-card)",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: "pointer",
                    width: "fit-content",
                  }}
                >
                  {t("shelves.backdrop_pick_file")}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const dataUrl = typeof reader.result === "string" ? reader.result : null;
                        if (dataUrl) setLayout((p) => ({ ...p, backdropImage: dataUrl }));
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {layout.backdropImage ? (
                  <button
                    type="button"
                    onClick={() => setLayout((p) => ({ ...p, backdropImage: null }))}
                    style={{ ...chipStyle(false), width: "fit-content" }}
                  >
                    {t("shelves.backdrop_clear_image")}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {mini === "finish" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>{t("shelves.board_color")}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  {(Object.entries(SHELF_FINISHES) as Array<[ShelfLayout["finish"], (typeof SHELF_FINISHES)[ShelfLayout["finish"]]]>).map(
                    ([id, meta]) => {
                      const selected = !layout.boardColor && layout.finish === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          title={t(meta.labelKey)}
                          onClick={() => setLayout((p) => ({ ...p, finish: id, boardColor: null }))}
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            border: selected ? "2px solid var(--text-main)" : "1px solid var(--color-border)",
                            background: `linear-gradient(180deg, ${meta.wood}, ${meta.edge})`,
                            cursor: "pointer",
                            padding: 0,
                          }}
                          aria-label={t(meta.labelKey)}
                        />
                      );
                    },
                  )}
                  {["#c45c26", "#2d5a3d", "#1a1a1a", "#b85a7a"].map((c) => {
                    const selected = layout.boardColor === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setLayout((p) => ({ ...p, boardColor: c }))}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          border: selected ? "2px solid var(--text-main)" : "1px solid var(--color-border)",
                          background: c,
                          cursor: "pointer",
                          padding: 0,
                        }}
                      />
                    );
                  })}
                  <label
                    title={t("shelves.board_color_custom")}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      border:
                        layout.boardColor &&
                        !["#c45c26", "#2d5a3d", "#1a1a1a", "#b85a7a"].includes(layout.boardColor)
                          ? "2px solid var(--text-main)"
                          : "1px solid var(--color-border)",
                      overflow: "hidden",
                      cursor: "pointer",
                      display: "inline-block",
                      background: layout.boardColor || SHELF_FINISHES[layout.finish].wood,
                    }}
                  >
                    <input
                      type="color"
                      value={layout.boardColor || SHELF_FINISHES[layout.finish].wood}
                      onChange={(e) => setLayout((p) => ({ ...p, boardColor: e.target.value }))}
                      aria-label={t("shelves.board_color_custom")}
                      style={{ opacity: 0, width: "100%", height: "100%", cursor: "pointer", border: "none" }}
                    />
                  </label>
                </div>
              </div>
              <ChipGroup
                label={t("shelves.board_shape")}
                options={[
                  { id: "square", label: t("shelves.board_shape_square") },
                  { id: "rounded", label: t("shelves.board_shape_rounded") },
                ]}
                value={layout.boardShape || "square"}
                onChange={(id) => setLayout((p) => ({ ...p, boardShape: id as ShelfBoardShape }))}
              />
              <ChipGroup
                label={t("shelves.board_thickness")}
                options={[
                  { id: "thin", label: t("shelves.board_thickness_thin") },
                  { id: "medium", label: t("shelves.board_thickness_medium") },
                  { id: "thick", label: t("shelves.board_thickness_thick") },
                ]}
                value={layout.boardThickness || "medium"}
                onChange={(id) => setLayout((p) => ({ ...p, boardThickness: id as ShelfBoardThickness }))}
              />
              <ChipGroup
                label={t("shelves.board_pattern")}
                options={SHELF_BOARD_PATTERNS.map((p) => ({ id: p.id, label: t(p.labelKey) }))}
                value={layout.boardPattern || "plain"}
                onChange={(id) => setLayout((p) => ({ ...p, boardPattern: id as ShelfBoardPattern }))}
              />
              <div>
                <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>{t("shelves.motif_color")}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => setLayout((p) => ({ ...p, motifColor: null }))}
                    style={chipStyle(!layout.motifColor)}
                  >
                    {t("shelves.motif_color_auto")}
                  </button>
                  {["#00000055", "#ffffff88", "#ff4fd8", "#ffd700", "#7ef0ff", "#ff6b6b", "#98fb98", "#c05aff"].map(
                    (c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setLayout((p) => ({ ...p, motifColor: c.length === 9 ? c.slice(0, 7) : c }))}
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          border:
                            layout.motifColor === c || layout.motifColor === c.slice(0, 7)
                              ? "2px solid var(--text-main)"
                              : "1px solid var(--color-border)",
                          background: c.length === 9 ? c.slice(0, 7) : c,
                          cursor: "pointer",
                        }}
                      />
                    ),
                  )}
                  <input
                    type="color"
                    value={layout.motifColor && /^#[0-9a-fA-F]{6}$/.test(layout.motifColor) ? layout.motifColor : "#5a4030"}
                    onChange={(e) => setLayout((p) => ({ ...p, motifColor: e.target.value }))}
                    aria-label={t("shelves.motif_color")}
                    style={{ width: 36, height: 28, border: "none", background: "transparent", cursor: "pointer" }}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {mini === "light" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>{t("shelves.light_preview")}</div>
                <LightStripPreview layout={layout} />
              </div>
              <ChipGroup
                label={t("shelves.light")}
                options={Object.entries(SHELF_LIGHTS).map(([id, meta]) => ({ id, label: t(meta.labelKey) }))}
                value={layout.light}
                onChange={(id) => setLayout((p) => ({ ...p, light: id as ShelfLayout["light"] }))}
              />
              {layout.light !== "none" && layout.light !== "led_strip" && layout.light !== "led_rgb" ? (
                <ChipGroup
                  label={t("shelves.light_placement")}
                  options={[
                    { id: "top", label: t("shelves.light_placement_top") },
                    { id: "bottom", label: t("shelves.light_placement_bottom") },
                  ]}
                  value={layout.lightPlacement === "bottom" ? "bottom" : "top"}
                  onChange={(id) =>
                    setLayout((p) => ({ ...p, lightPlacement: id === "bottom" ? "bottom" : "top" }))
                  }
                />
              ) : null}
              {layout.light !== "none" ? (
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>{t("shelves.light_color")}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => setLayout((p) => ({ ...p, lightColor: null }))}
                      style={chipStyle(!layout.lightColor)}
                    >
                      {t("shelves.light_color_default")}
                    </button>
                    {SHELF_LIGHT_COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setLayout((p) => ({ ...p, lightColor: c }))}
                        title={c}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 10,
                          border: layout.lightColor === c ? "2px solid var(--text-main)" : "1px solid var(--color-border)",
                          background: c,
                          cursor: "pointer",
                          boxShadow: layout.lightColor === c ? "0 0 0 2px var(--color-primary)" : undefined,
                        }}
                      />
                    ))}
                    <input
                      type="color"
                      value={layout.lightColor || SHELF_LIGHTS[layout.light]?.bulbColor || "#ffb020"}
                      onChange={(e) => setLayout((p) => ({ ...p, lightColor: e.target.value }))}
                      title={t("shelves.light_color_custom")}
                      style={{ width: 36, height: 32, border: "none", background: "transparent", cursor: "pointer" }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {mini === "labels" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "grid", gap: 8 }}>
                {Array.from({ length: SHELF_ROWS }, (_, row) => (
                  <input
                    key={row}
                    value={layout.boardLabels?.[row] || ""}
                    onChange={(e) => setBoardLabel(row, e.target.value)}
                    placeholder={t("shelves.board_label_ph").replace("{n}", String(row + 1))}
                    style={{
                      ...inputStyle,
                      fontFamily: SHELF_BOARD_FONTS[layout.boardLabelFont || "sans"].css,
                      color: layout.boardLabelColor || "#111",
                      textAlign: layout.boardLabelAlign || "left",
                    }}
                  />
                ))}
              </div>
              <ChipGroup
                label={t("shelves.board_label_align")}
                options={[
                  { id: "left", label: t("shelves.content_align_left") },
                  { id: "center", label: t("shelves.content_align_center") },
                  { id: "right", label: t("shelves.content_align_right") },
                ]}
                value={layout.boardLabelAlign || "left"}
                onChange={(id) => setLayout((p) => ({ ...p, boardLabelAlign: id as ShelfContentAlign }))}
              />
              <div>
                <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>{t("shelves.board_label_color")}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  {SHELF_BOARD_LABEL_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setLayout((p) => ({ ...p, boardLabelColor: c }))}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        border:
                          (layout.boardLabelColor || "#fff8e6") === c
                            ? "2px solid var(--text-main)"
                            : "1px solid var(--color-border)",
                        background: c,
                        cursor: "pointer",
                      }}
                    />
                  ))}
                  <input
                    type="color"
                    value={layout.boardLabelColor || "#fff8e6"}
                    onChange={(e) => setLayout((p) => ({ ...p, boardLabelColor: e.target.value }))}
                    aria-label={t("shelves.board_label_color")}
                    style={{ width: 36, height: 28, border: "none", background: "transparent", cursor: "pointer" }}
                  />
                </div>
              </div>
              <ChipGroup
                label={t("shelves.board_label_font")}
                options={(Object.keys(SHELF_BOARD_FONTS) as ShelfBoardFont[]).map((id) => ({
                  id,
                  label: t(SHELF_BOARD_FONTS[id].labelKey),
                }))}
                value={layout.boardLabelFont || "sans"}
                onChange={(id) => setLayout((p) => ({ ...p, boardLabelFont: id as ShelfBoardFont }))}
              />
              <ChipGroup
                label={t("shelves.board_label_size")}
                options={(Object.keys(SHELF_BOARD_LABEL_SIZES) as ShelfBoardLabelSize[]).map((id) => ({
                  id,
                  label: t(SHELF_BOARD_LABEL_SIZES[id].labelKey),
                }))}
                value={layout.boardLabelSize || "md"}
                onChange={(id) => setLayout((p) => ({ ...p, boardLabelSize: id as ShelfBoardLabelSize }))}
              />
            </div>
          ) : null}

          {mini === "slot" || mini === "slots" || mini === "decor" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {mini !== "decor" ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button type="button" onClick={fillAuto} style={slotActionBtn(true)}>
                    {t("shelves.autofill")}
                  </button>
                  <button type="button" onClick={clearSlots} style={slotActionBtn(false)}>
                    {t("shelves.clear_slots")}
                  </button>
                </div>
              ) : null}

              <div style={{ fontWeight: 800, fontSize: 13 }}>{t("shelves.slots_grid_title")}</div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>
                {t("shelves.slots_pick_after")}
              </p>
              <div style={{ borderRadius: 14, padding: 8, background: "#1a1a1a", border: "1px solid var(--color-border)" }}>
                {Array.from({ length: SHELF_ROWS }, (_, row) => (
                  <div key={row} style={{ marginBottom: 6 }}>
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${SHELF_COLS}, 1fr)`, gap: 5, marginBottom: 3 }}>
                      {Array.from({ length: SHELF_COLS }, (_, col) => {
                        const idx = row * SHELF_COLS + col;
                        const slot = layout.slots[idx] ?? null;
                        const focused = slotFocus === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setSlotFocus(idx);
                            }}
                            style={{
                              height: 52,
                              borderRadius: 8,
                              border: focused ? "2px solid var(--color-primary)" : "1px dashed rgba(255,255,255,0.25)",
                              background: "rgba(0,0,0,0.2)",
                              cursor: "pointer",
                              padding: 3,
                              display: "flex",
                              alignItems: "flex-end",
                              justifyContent: "center",
                            }}
                            title={slotLabel(slot, itemById, t)}
                          >
                            {slot?.kind === "decor" ? (
                              <ShelfDecorFigurine decorId={slot.decorId} color={slot.color ?? 0} asset={slot.asset} compact />
                            ) : slot?.kind === "item" ? (
                              <MiniCover item={itemById.get(slot.itemId)} />
                            ) : (
                              <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 11 }}>+</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div
                      style={{
                        height: 6,
                        borderRadius: 2,
                        background: `linear-gradient(180deg, ${SHELF_FINISHES[layout.finish].wood}, ${SHELF_FINISHES[layout.finish].edge})`,
                      }}
                    />
                  </div>
                ))}
              </div>

              {mini !== "decor" && focusedItemFace != null ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 13 }}>
                    {shelfKind === "albums" ? t("shelves.face_item_albums") : t("shelves.face_item_binders")}
                  </div>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>
                    {shelfKind === "albums" ? t("shelves.face_item_hint_albums") : t("shelves.face_item_hint_binders")}
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    {(["front", "spine"] as ShelfFaceMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFocusedItemFace(mode)}
                        style={{ ...chipStyle(focusedItemFace === mode), flex: 1 }}
                      >
                        {mode === "front" ? t("shelves.face_front") : t("shelves.face_spine")}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div style={{ fontWeight: 800, fontSize: 13 }}>{t("shelves.slots_pick_title")}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(mini === "decor"
                  ? ([["decor", t("shelves.paint_decor")], ["erase", t("shelves.paint_erase")]] as const)
                  : ([["item", paintItemLabel], ["erase", t("shelves.paint_erase")]] as const)
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSlotTab(id);
                      if (id === "erase") {
                        const next: PaintMode = { mode: "erase" };
                        setPaint(next);
                        // Mismo flujo que añadir: hueco enfocado → acción
                        placeOnFocused(next);
                      } else if (id === "item" && availableItems[0]) {
                        setPaint({ mode: "item", itemId: availableItems[0]!.id });
                      } else if (id === "decor") {
                        setPaint({
                          mode: "decor",
                          decorId: decorPick,
                          color: decorColor,
                          asset: assetForDecor(decorPick),
                        });
                      }
                    }}
                    style={chipStyle(slotTab === id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mini !== "decor" && slotTab === "item" ? (
                availableItems.length === 0 ? (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("shelves.empty")}</span>
                ) : placeableItems.length === 0 ? (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("shelves.all_placed")}</span>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{paintItemLabel}</span>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                        maxHeight: "min(40svh, 280px)",
                        overflow: "auto",
                        WebkitOverflowScrolling: "touch",
                        overscrollBehavior: "contain",
                        touchAction: "pan-y",
                        border: "1px solid var(--color-border)",
                        borderRadius: 12,
                        padding: 6,
                        background: "var(--bg-card)",
                      }}
                    >
                      {placeableItems.map((it) => {
                        const on = paint.mode === "item" && paint.itemId === it.id;
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => {
                              const next: PaintMode = { mode: "item", itemId: it.id };
                              setPaint(next);
                              placeOnFocused(next);
                            }}
                            style={{
                              ...chipStyle(on),
                              justifyContent: "flex-start",
                              width: "100%",
                              textAlign: "left",
                              borderRadius: 10,
                            }}
                          >
                            {it.title || it.id}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )
              ) : null}

              {mini === "decor" && slotTab === "decor" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontWeight: 700, fontSize: 13 }}>
                    {t("shelves.decor_group")}
                    <select
                      value={activeDecorGroup.id}
                      onChange={(e) => {
                        const next = e.target.value as ShelfDecorGroupId;
                        setDecorGroup(next);
                        const group = SHELF_DECOR_GROUPS.find((g) => g.id === next);
                        const first = group?.ids[0];
                        if (first) {
                          const d = SHELF_DECORS.find((x) => x.id === first);
                          if (!d) return;
                          setDecorPick(d.id);
                          let asset: string | null = null;
                          if (d.needsAsset === "grouplogo") asset = logoAsset || SHELF_GROUP_LOGOS[0]?.path || null;
                          else if (d.needsAsset === "membermedal") {
                            asset = medalAsset || memberPaths[0] || null;
                            const g = asset ? memberMedalGroupId(asset) : null;
                            setMedalGroup(g || memberGroups[0]?.[0] || null);
                          } else if (isSkzooFamily(d.id)) {
                            asset = SHELF_SKZOO_POSES[d.id]?.cute || null;
                            setSkzooAsset(asset);
                          }
                          selectDecor(d.id, decorColor, asset);
                        }
                      }}
                      style={{ ...inputStyle, height: 42, fontWeight: 800, cursor: "pointer" }}
                    >
                      {SHELF_DECOR_GROUPS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {t(g.labelKey)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))",
                      gap: 8,
                      maxHeight: "min(36svh, 240px)",
                      overflow: "auto",
                      WebkitOverflowScrolling: "touch",
                      overscrollBehavior: "contain",
                      touchAction: "pan-y",
                    }}
                  >
                    {decorsInGroup.map((d) => {
                      const on = decorPick === d.id && paint.mode === "decor";
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setDecorPick(d.id);
                            let asset: string | null = null;
                            if (d.needsAsset === "grouplogo") {
                              asset = logoAsset || SHELF_GROUP_LOGOS[0]?.path || null;
                            } else if (d.needsAsset === "membermedal") {
                              asset = medalAsset || memberPaths[0] || null;
                              const g = asset ? memberMedalGroupId(asset) : null;
                              setMedalGroup(g || memberGroups[0]?.[0] || null);
                            } else if (isSkzooFamily(d.id)) {
                              asset = SHELF_SKZOO_POSES[d.id]?.cute || null;
                              setSkzooAsset(asset);
                            }
                            selectDecor(d.id, decorColor, asset);
                          }}
                          style={{
                            ...chipStyle(on),
                            flexDirection: "column",
                            height: 78,
                            borderRadius: 12,
                            padding: 6,
                            gap: 4,
                            fontSize: 10,
                          }}
                          title={t(d.labelKey)}
                        >
                          <span style={{ width: 36, height: 40, display: "block" }}>
                            <ShelfDecorFigurine
                              decorId={d.id}
                              color={decorColor}
                              asset={previewAssetFor(d.id)}
                              compact
                            />
                          </span>
                          <span style={{ lineHeight: 1.1 }}>{t(d.labelKey)}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: 12, fontWeight: 700 }}>{t("shelves.decor_color")}</span>
                    {colors.map((c, idx) => {
                      const col = idx as ShelfDecorColor;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setDecorColor(col);
                            selectDecor(decorPick, col, activeDecorAsset);
                          }}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 8,
                            border: decorColor === col ? "2px solid var(--text-main)" : "1px solid var(--color-border)",
                            background: c,
                            cursor: "pointer",
                          }}
                        />
                      );
                    })}
                  </div>
                  {skzooPose ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{t("shelves.skzoo_pose")}</span>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {(
                          [
                            ["cute", skzooPose.cute, "shelves.skzoo_pose_cute"],
                            ["evil", skzooPose.evil, "shelves.skzoo_pose_evil"],
                            ["full", skzooPose.full, "shelves.skzoo_pose_full"],
                          ] as const
                        ).map(([id, path, key]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              setSkzooAsset(path);
                              selectDecor(decorPick, decorColor, path);
                            }}
                            style={{
                              ...chipStyle(skzooAsset === path || (!skzooAsset && id === "cute")),
                              height: 52,
                              display: "inline-flex",
                              gap: 6,
                              alignItems: "center",
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={path} alt="" style={{ width: 28, height: 36, objectFit: "contain" }} />
                            {t(key)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {needsAsset === "grouplogo" ? (
                    <ImagePickSelect
                      label={t("shelves.filter_group")}
                      value={logoAsset || SHELF_GROUP_LOGOS[0]?.path || ""}
                      options={SHELF_GROUP_LOGOS.map((g) => ({
                        value: g.path,
                        label: g.label,
                        image: g.path,
                        imageFit: "contain" as const,
                      }))}
                      onChange={(path) => {
                        setLogoAsset(path);
                        selectDecor("grouplogo", decorColor, path);
                      }}
                    />
                  ) : null}
                  {needsAsset === "membermedal" ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {memberGroups.length === 0 ? (
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{t("shelves.no_members")}</span>
                      ) : (
                        <ImagePickSelect
                          label={t("shelves.filter_group")}
                          value={medalGroup || memberGroups[0]?.[0] || ""}
                          options={memberGroups.map(([g]) => ({
                            value: g,
                            label: memberMedalGroupLabel(g),
                            image: memberMedalGroupLogo(g),
                            imageFit: "contain" as const,
                          }))}
                          onChange={(g) => {
                            setMedalGroup(g);
                            const first = memberGroups.find(([id]) => id === g)?.[1]?.[0];
                            if (first) {
                              setMedalAsset(first);
                              selectDecor("membermedal", decorColor, first);
                            }
                          }}
                        />
                      )}
                      {medalGroup && medalMembers.length > 0 ? (
                        <ImagePickSelect
                          label={t("shelves.filter_member")}
                          value={medalAsset && medalMembers.includes(medalAsset) ? medalAsset : medalMembers[0] || ""}
                          options={medalMembers.map((p) => ({
                            value: p,
                            label: memberMedalLabel(p).split(" (")[0] || p,
                            image: p,
                            imageFit: "cover" as const,
                          }))}
                          onChange={(p) => {
                            setMedalAsset(p);
                            selectDecor("membermedal", decorColor, p);
                          }}
                        />
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {slotTab === "erase" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>
                    {t("shelves.erase_hint")}
                  </p>
                  <button
                    type="button"
                    disabled={slotFocus == null}
                    onClick={() => placeOnFocused({ mode: "erase" })}
                    style={{
                      ...chipStyle(true),
                      opacity: slotFocus == null ? 0.5 : 1,
                      cursor: slotFocus == null ? "not-allowed" : "pointer",
                      alignSelf: "flex-start",
                    }}
                  >
                    {t("shelves.paint_erase")}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </MiniPanel>
      ) : null}
    </div>
  );
}

/** Desplegable con miniatura visible (logos / miembros). */
function ImagePickSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string; image?: string | null; imageFit?: "contain" | "cover" }>;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [open]);

  return (
    <div ref={rootRef} style={{ display: "flex", flexDirection: "column", gap: 6, position: "relative" }}>
      <span style={{ fontSize: 12, fontWeight: 700 }}>{label}</span>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          ...inputStyle,
          height: 48,
          display: "flex",
          alignItems: "center",
          gap: 10,
          fontWeight: 800,
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        {selected?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={selected.image}
            alt=""
            style={{
              width: 32,
              height: 32,
              objectFit: selected.imageFit || "contain",
              borderRadius: selected.imageFit === "cover" ? "50%" : 6,
              background: "var(--bg-soft)",
              flex: "0 0 auto",
            }}
          />
        ) : (
          <span style={{ width: 32, height: 32, borderRadius: 6, background: "var(--bg-soft)", flex: "0 0 auto" }} />
        )}
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {selected?.label || value}
        </span>
        <span style={{ opacity: 0.55, fontSize: 12 }}>▾</span>
      </button>
      {open ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "100%",
            marginTop: 4,
            zIndex: 20,
            maxHeight: 220,
            overflow: "auto",
            borderRadius: 12,
            border: "1px solid var(--color-border)",
            background: "var(--bg-main)",
            boxShadow: "0 12px 28px rgba(0,0,0,0.25)",
          }}
        >
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 10px",
                  border: "none",
                  borderBottom: "1px solid var(--color-border)",
                  background: on ? "color-mix(in srgb, var(--color-primary) 18%, transparent)" : "transparent",
                  cursor: "pointer",
                  fontWeight: 800,
                  fontSize: 13,
                  textAlign: "left",
                  color: "var(--text-main)",
                }}
              >
                {o.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={o.image}
                    alt=""
                    style={{
                      width: 36,
                      height: 36,
                      objectFit: o.imageFit || "contain",
                      borderRadius: o.imageFit === "cover" ? "50%" : 6,
                      background: "var(--bg-soft)",
                      flex: "0 0 auto",
                    }}
                  />
                ) : null}
                <span>{o.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}


function MiniPanel({
  title,
  onClose,
  t,
  children,
}: {
  title: string;
  onClose: () => void;
  t: (k: string) => string;
  children: React.ReactNode;
}) {
  useOverlayDismiss(true, onClose);
  return (
    <div
      role="presentation"
      className="shelf-config-modal-overlay"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1450,
        background: "color-mix(in srgb, var(--text-main) 40%, transparent)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "max(10px, env(safe-area-inset-top, 0px)) 12px max(10px, env(safe-area-inset-bottom, 0px))",
        boxSizing: "border-box",
      }}
    >
      <div
        role="dialog"
        aria-modal
        data-modal-scroll
        className="shelf-config-modal-shell"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(560px, 100%)",
          maxHeight: "min(820px, calc(100dvh - 20px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)))",
          borderRadius: 18,
          border: "1px solid var(--color-border)",
          background: "var(--bg-main)",
          boxShadow: "0 20px 48px color-mix(in srgb, var(--text-main) 28%, transparent)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          minHeight: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 14px",
            borderBottom: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            flexShrink: 0,
          }}
        >
          <strong style={{ fontSize: 15, color: "var(--text-main)" }}>{title}</strong>
          <button type="button" data-kbd="cancel" onClick={onClose} style={closeBtnStyle} aria-label={t("common.close")}>
            <X size={16} strokeWidth={2.5} />
          </button>
        </div>
        <div
          className="shelf-config-modal-body"
          style={{
            padding: 14,
            overflowY: "auto",
            overflowX: "hidden",
            flex: 1,
            minHeight: 0,
            WebkitOverflowScrolling: "touch",
            overscrollBehavior: "contain",
            touchAction: "pan-y",
          }}
        >
          {children}
        </div>
        <div
          style={{
            padding: "10px 14px 14px",
            display: "flex",
            justifyContent: "flex-end",
            borderTop: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            data-kbd="confirm"
            onClick={onClose}
            style={{
              padding: "8px 14px",
              borderRadius: 12,
              border: "none",
              background: "var(--color-primary)",
              color: "#111",
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            {t("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Same fixtures as the real shelf board (FairyBulb / BulbFixture / LED strip). */
function LightStripPreview({ layout }: { layout: ShelfLayout }) {
  const { bulb, glow, meta } = resolveLightPaint(layout);
  const wood = SHELF_FINISHES[layout.finish];
  const placement = layout.lightPlacement === "bottom" ? "bottom" : "top";
  const spine = layout.faceMode === "spine";

  if (meta.style === "none") {
    return (
      <div
        style={{
          height: 56,
          borderRadius: 12,
          background: "#1a1a1a",
          border: "1px solid var(--color-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "rgba(255,255,255,0.45)",
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        —
      </div>
    );
  }

  return (
    <div
      style={{
        position: "relative",
        height: spine ? 64 : 78,
        borderRadius: 12,
        background: "linear-gradient(180deg, #2a2420, #121010)",
        border: "1px solid var(--color-border)",
        overflow: "hidden",
      }}
    >
      <ShelfLights light={meta} placement={placement} bulbColor={bulb} glow={glow} spine={spine} />
      <div
        style={{
          position: "absolute",
          left: 8,
          right: 8,
          bottom: 6,
          height: 10,
          borderRadius: 2,
          background: `linear-gradient(180deg, ${wood.wood}, ${wood.edge})`,
          boxShadow: `inset 0 1px 0 ${wood.grain}`,
        }}
      />
    </div>
  );
}

function MiniCover({ item }: { item?: PreviewItem }) {
  return (
    <div
      style={{
        width: "85%",
        height: "90%",
        borderRadius: 4,
        overflow: "hidden",
        background: item?.color || "#666",
        boxShadow: "2px 3px 6px rgba(0,0,0,0.35)",
      }}
    >
      {item?.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <span style={{ fontSize: 8, color: "#fff", padding: 2, display: "block" }}>
          {(item?.title || "").slice(0, 10)}
        </span>
      )}
    </div>
  );
}

function slotLabel(slot: ShelfSlot | null, itemById: Map<string, PreviewItem>, t: (k: string) => string): string {
  if (!slot) return t("shelves.slot_empty");
  if (slot.kind === "decor") return t(`shelves.decor_${slot.decorId}`);
  return itemById.get(slot.itemId)?.title || slot.itemId;
}

function ChipGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ id: string; label: string }>;
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div>
      <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => (
          <button key={o.id} type="button" onClick={() => onChange(o.id)} style={chipStyle(value === o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function chipStyle(on: boolean): React.CSSProperties {
  return {
    padding: "8px 12px",
    borderRadius: 999,
    border: on ? "2px solid var(--color-primary)" : "1px solid var(--color-border)",
    background: on ? "var(--bg-soft)" : "var(--bg-card)",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 13,
    color: "var(--text-main)",
  };
}

const inputStyle: React.CSSProperties = {
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid var(--color-border)",
  background: "var(--bg-card)",
  color: "var(--text-main)",
  fontWeight: 700,
  fontSize: 13,
};

const linkish: React.CSSProperties = {
  border: "none",
  background: "transparent",
  color: "var(--color-primary)",
  fontWeight: 800,
  cursor: "pointer",
  fontSize: 12,
};

const closeBtnStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: 12,
  border: "1px solid var(--color-border)",
  background: "var(--bg-card)",
  color: "var(--text-main)",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  lineHeight: 0,
  flexShrink: 0,
};

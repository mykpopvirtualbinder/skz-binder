"use client";

import { useEffect, useId, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Disc3,
  ExternalLink,
  Loader2,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
} from "lucide-react";
import {
  SHELF_BOARD_FONTS,
  SHELF_BOARD_LABEL_SIZES,
  SHELF_BOARD_THICKNESS_PX,
  SHELF_COLS,
  SHELF_FINISHES,
  SHELF_LIGHTS,
  SHELF_ROWS,
  SHELF_SLOT_COUNT,
  SHELF_FRONT_TOME_PX,
  SHELF_SPINE_DECOR_PX,
  SHELF_SPINE_TOME_PX,
  backdropStyle,
  boardMotifStyle,
  countFilledInRow,
  packSlotsPerRow,
  resolveLightPaint,
  slotItemFace,
  spineRowContentWidthPx,
  type ShelfBoardFont,
  type ShelfBoardLabelSize,
  type ShelfBoardPattern,
  type ShelfBoardShape,
  type ShelfBoardThickness,
  type ShelfContentAlign,
  type ShelfEditPart,
  type ShelfFaceMode,
  type ShelfLayout,
  type ShelfLightMeta,
  type ShelfLightPlacement,
  type ShelfSlot,
} from "@/lib/shelf-layout";
import ShelfDecorFigurine from "./ShelfDecorFigurine";

export type ShelfPreviewItem = {
  id: string;
  title: string;
  imageUrl?: string | null;
  color?: string | null;
};

type Props = {
  title: string;
  layout: ShelfLayout;
  items: ShelfPreviewItem[];
  pageLabel: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** Enter the binders/albums area (shelf background / enter button). */
  onOpen: () => void;
  /** Open a specific binder or album from a shelf slot. */
  onItemOpen?: (itemId: string) => void;
  /** Toggle front/spine for one placed binder/album (hub hover). */
  onItemRotate?: (itemId: string) => void;
  onConfigure: () => void;
  configureLabel: string;
  /** Añadir otra estantería de este tipo (junto a Configurar). */
  onAddShelf?: () => void;
  addShelfLabel?: string;
  addShelfBusy?: boolean;
  onDeleteShelf?: () => void;
  deleteShelfLabel?: string;
  deleteShelfBusy?: boolean;
  deleteShelfDisabled?: boolean;
  enterLabel?: string;
  emptyLabel: string;
  t: (k: string) => string;
  compact?: boolean;
  hideChrome?: boolean;
  editMode?: boolean;
  onEditPart?: (part: ShelfEditPart) => void;
};

export default function ShelfPreview({
  title,
  layout,
  items,
  pageLabel,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onOpen,
  onItemOpen,
  onItemRotate,
  onConfigure,
  configureLabel,
  onAddShelf,
  addShelfLabel,
  addShelfBusy = false,
  onDeleteShelf,
  deleteShelfLabel,
  deleteShelfBusy = false,
  deleteShelfDisabled = false,
  enterLabel = "",
  emptyLabel: _emptyLabel,
  t,
  compact = false,
  hideChrome = false,
  editMode = false,
  onEditPart,
}: Props) {
  const finish = SHELF_FINISHES[layout.finish];
  const lightPaint = resolveLightPaint(layout);
  const light = lightPaint.meta;
  const placement = layout.lightPlacement === "bottom" ? "bottom" : "top";
  const shelfFace: ShelfFaceMode = layout.faceMode === "spine" ? "spine" : "front";
  const itemMap = new Map(items.map((it) => [it.id, it]));
  /** Tras girar, no remostrar acciones hasta mouseleave (sobrevive remount del ítem). */
  const rotateHoverLockRef = useRef<Set<string>>(new Set());
  let slots = resolveDisplaySlots(layout.slots, items);
  const anyFrontOrDecor = slots.some(
    (s) => s?.kind === "decor" || (s?.kind === "item" && slotItemFace(s, shelfFace) === "front"),
  );
  /** Empaquetar solo si todo es canto (sin frente mezclado). */
  const packSpine = shelfFace === "spine" && !anyFrontOrDecor;
  if (packSpine) slots = packSlotsPerRow(slots);
  const stageMinH = compact ? (packSpine ? 220 : 260) : packSpine ? 340 : 400;

  return (
    <div
      style={{
        borderRadius: hideChrome ? 0 : 22,
        border: hideChrome ? "none" : "1px solid var(--color-border)",
        background: hideChrome ? "transparent" : "var(--bg-card)",
        boxShadow: hideChrome ? "none" : "0 12px 36px var(--shadow-card)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        minHeight: hideChrome ? undefined : compact ? 280 : 320,
      }}
    >
      <style>{`
        @keyframes mkbShelfFlicker {
          0%, 100% { opacity: 1; transform: scaleY(1); }
          50% { opacity: 0.75; transform: scaleY(1.08); }
        }
        @keyframes mkbShelfBlob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes mkbShelfGlow {
          0%, 100% { opacity: 0.85; }
          50% { opacity: 1; }
        }
        .mkb-shelf-add-hit {
          width: 100%;
          height: 100%;
          min-height: 48px;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          padding-bottom: 4px;
          box-sizing: border-box;
        }
        .mkb-shelf-add-plus {
          width: 28px;
          height: 36px;
          border-radius: 7px;
          border: 1.5px dashed color-mix(in srgb, var(--text-main) 55%, transparent);
          background: color-mix(in srgb, var(--bg-card) 55%, transparent);
          color: var(--text-main);
          font-size: 18px;
          font-weight: 800;
          line-height: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transform: translateY(4px) scale(0.92);
          transition: opacity 140ms ease, transform 140ms ease, border-color 140ms ease, background 140ms ease;
          pointer-events: none;
        }
        @media (hover: hover) {
          .mkb-shelf-slot-empty:hover .mkb-shelf-add-plus,
          .mkb-shelf-slot-empty:focus-visible .mkb-shelf-add-plus {
            opacity: 1;
            transform: translateY(0) scale(1);
            border-color: var(--color-primary);
            background: color-mix(in srgb, var(--color-primary) 35%, var(--bg-card));
            color: var(--text-main);
          }
        }
        @media (hover: none) {
          .mkb-shelf-slot-empty:focus-visible .mkb-shelf-add-plus,
          .mkb-shelf-slot-empty[data-active="1"] .mkb-shelf-add-plus {
            opacity: 0.85;
            transform: none;
          }
        }
        .mkb-shelf-item-hit {
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: flex-end;
          justify-content: center;
        }
        .mkb-shelf-item-actions {
          position: absolute;
          left: 50%;
          top: 46%;
          display: flex;
          gap: 4px;
          padding: 3px;
          border-radius: 999px;
          background: color-mix(in srgb, var(--bg-card) 88%, var(--text-main));
          border: 1px solid var(--color-border);
          box-shadow: 0 8px 18px var(--shadow-card);
          z-index: 30;
          transition: opacity 140ms ease, transform 140ms ease;
          white-space: nowrap;
        }
        .mkb-shelf-item-action {
          width: 28px;
          height: 28px;
          border-radius: 999px;
          border: 1px solid var(--color-border);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          background: var(--bg-soft);
          color: var(--text-main);
          padding: 0;
        }
        .mkb-shelf-item-action:hover {
          background: var(--color-primary);
          color: var(--text-main);
          border-color: var(--color-primary);
        }
      `}</style>

      {!hideChrome ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "14px 16px",
            borderBottom: "1px solid var(--color-border)",
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 950, color: "var(--text-main)" }}>{title}</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            {enterLabel ? (
              <button
                type="button"
                onClick={onOpen}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 999,
                  border: "none",
                  background: "var(--color-primary)",
                  color: "#111",
                  fontWeight: 900,
                  fontSize: 13,
                  padding: "8px 14px",
                  cursor: "pointer",
                }}
              >
                {/album/i.test(enterLabel) ? <Disc3 size={15} /> : <BookMarked size={15} />}
                {enterLabel}
              </button>
            ) : null}
            {onAddShelf ? (
              <button
                type="button"
                aria-label={addShelfLabel || t("shelves.add_shelf")}
                title={addShelfLabel || t("shelves.add_shelf")}
                disabled={addShelfBusy}
                onClick={(e) => {
                  e.stopPropagation();
                  onAddShelf();
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 999,
                  border: "1px dashed var(--color-primary)",
                  background: "var(--bg-soft)",
                  color: "var(--color-primary)",
                  width: 36,
                  height: 36,
                  padding: 0,
                  cursor: addShelfBusy ? "wait" : "pointer",
                  opacity: addShelfBusy ? 0.7 : 1,
                }}
              >
                {addShelfBusy ? <Loader2 size={16} className="spinner" /> : <Plus size={16} strokeWidth={2.5} />}
              </button>
            ) : null}
            {onDeleteShelf ? (
              <button
                type="button"
                aria-label={deleteShelfLabel || t("shelves.delete_shelf")}
                title={deleteShelfLabel || t("shelves.delete_shelf")}
                disabled={deleteShelfBusy || deleteShelfDisabled}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteShelf();
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 999,
                  border: "1px solid color-mix(in srgb, #e11d48 45%, var(--color-border))",
                  background: "var(--bg-soft)",
                  color: deleteShelfDisabled ? "var(--text-muted)" : "#e11d48",
                  width: 36,
                  height: 36,
                  padding: 0,
                  cursor: deleteShelfBusy ? "wait" : deleteShelfDisabled ? "not-allowed" : "pointer",
                  opacity: deleteShelfBusy || deleteShelfDisabled ? 0.55 : 1,
                }}
              >
                {deleteShelfBusy ? <Loader2 size={15} className="spinner" /> : <Trash2 size={15} strokeWidth={2.4} />}
              </button>
            ) : null}
            <button
              type="button"
              data-kbd="confirm"
              aria-label={configureLabel || t("shelves.configure")}
              title={configureLabel || t("shelves.configure")}
              onClick={(e) => {
                e.stopPropagation();
                onConfigure();
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 999,
                border: "1px solid var(--color-border)",
                background: "var(--bg-soft)",
                color: "var(--color-primary)",
                width: 36,
                height: 36,
                padding: 0,
                cursor: "pointer",
              }}
            >
              <Settings2 size={16} />
            </button>
          </div>
        </div>
      ) : null}

      <div
        role={editMode ? undefined : "button"}
        tabIndex={editMode ? undefined : 0}
        onClick={
          editMode
            ? (e) => {
                if (e.target === e.currentTarget) onEditPart?.("backdrop");
              }
            : onOpen
        }
        onKeyDown={
          editMode
            ? undefined
            : (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpen();
                }
              }
        }
        aria-label={title}
        style={{
          flex: 1,
          border: "none",
          cursor: editMode ? "default" : "pointer",
          padding: compact ? "8px 8px 6px" : "14px 12px 10px",
          textAlign: "left",
          position: "relative",
          minHeight: stageMinH,
          overflow: "hidden",
          ...backdropStyle(layout),
        }}
      >
        {editMode && onEditPart ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditPart("backdrop");
            }}
            aria-label={t("shelves.backdrop")}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 14,
              zIndex: 5,
              border: "none",
              padding: 0,
              margin: 0,
              cursor: "pointer",
              background: "transparent",
            }}
          />
        ) : null}
        <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 0 }}>
            {(() => {
              const rowSlotLists = Array.from({ length: SHELF_ROWS }, (_, row) =>
                slots.slice(row * SHELF_COLS, row * SHELF_COLS + SHELF_COLS),
              );
              const uniformBoardPx = packSpine
                ? Math.max(72, ...rowSlotLists.map((rs) => spineRowContentWidthPx(rs, shelfFace)))
                : anyFrontOrDecor && shelfFace === "spine"
                  ? Math.max(72, ...rowSlotLists.map((rs) => spineRowContentWidthPx(rs, shelfFace)))
                  : undefined;
              const contentAlign: ShelfContentAlign = layout.contentAlign || "center";
              return rowSlotLists.map((rowSlots, row) => {
                const filled = countFilledInRow(slots, row);
                return (
                  <ShelfBoard
                    key={row}
                    row={row}
                    slots={rowSlots}
                    itemMap={itemMap}
                    shelfFace={shelfFace}
                    packSpine={packSpine}
                    finish={finish}
                    light={light}
                    bulbColor={lightPaint.bulb}
                    glowColor={lightPaint.glow}
                    lightPlacement={placement}
                    boardLabel={(layout.boardLabels?.[row] || "").trim()}
                    boardLabelAlign={layout.boardLabelAlign || "left"}
                    boardLabelColor={layout.boardLabelColor || "#fff8e6"}
                    boardLabelFont={layout.boardLabelFont || "sans"}
                    boardLabelSize={layout.boardLabelSize || "md"}
                    boardShape={layout.boardShape || "square"}
                    boardThickness={layout.boardThickness || "medium"}
                    boardPattern={layout.boardPattern || "plain"}
                    boardColor={layout.boardColor || null}
                    motifColor={layout.motifColor || null}
                    filledCount={filled || 1}
                    uniformBoardPx={uniformBoardPx}
                    contentAlign={contentAlign}
                    onItemOpen={onItemOpen}
                    onItemRotate={onItemRotate}
                    rotateHoverLockRef={rotateHoverLockRef}
                    editMode={editMode}
                    onEditPart={onEditPart}
                    compact={compact}
                    t={t}
                  />
                );
              });
            })()}
          </div>
      </div>

      {!hideChrome ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            padding: "10px 12px 14px",
            borderTop: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
          }}
        >
          <button type="button" onClick={onPrev} disabled={!canPrev} aria-label={t("common.previous")} style={pagerBtn(canPrev)}>
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontWeight: 800, fontSize: 13, color: "var(--text-main)", minWidth: 64, textAlign: "center" }}>
            {pageLabel}
          </span>
          <button type="button" onClick={onNext} disabled={!canNext} aria-label={t("common.next")} style={pagerBtn(canNext)}>
            <ChevronRight size={16} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function resolveDisplaySlots(
  layoutSlots: Array<ShelfSlot | null>,
  _items: ShelfPreviewItem[],
): Array<ShelfSlot | null> {
  // Vacía = vacía (sin autofill). Las nuevas estanterías empiezan sin ítems.
  const out = (layoutSlots || []).slice(0, SHELF_SLOT_COUNT);
  while (out.length < SHELF_SLOT_COUNT) out.push(null);
  return out;
}

function ShelfItemHoverActions({
  itemId,
  title,
  onItemOpen,
  onItemRotate,
  rotateHoverLockRef,
  rotateLabel,
  openLabel,
  children,
}: {
  itemId: string;
  title: string;
  onItemOpen?: (itemId: string) => void;
  onItemRotate?: (itemId: string) => void;
  rotateHoverLockRef: MutableRefObject<Set<string>>;
  rotateLabel: string;
  openLabel: string;
  children: ReactNode;
}) {
  /** Visible solo por hover; un clic en girar lo apaga hasta salir y volver a entrar. */
  const [showActions, setShowActions] = useState(false);

  return (
    <div
      className="mkb-shelf-item-hit"
      onMouseEnter={() => {
        if (rotateHoverLockRef.current.has(itemId)) return;
        setShowActions(true);
      }}
      onMouseLeave={() => {
        rotateHoverLockRef.current.delete(itemId);
        setShowActions(false);
      }}
    >
      <button
        type="button"
        title={title}
        tabIndex={onItemOpen ? 0 : -1}
        onClick={(e) => {
          e.stopPropagation();
          onItemOpen?.(itemId);
        }}
        style={{
          all: "unset",
          cursor: onItemOpen ? "pointer" : "default",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          width: "100%",
          height: "100%",
        }}
      >
        {children}
      </button>
      <div
        className="mkb-shelf-item-actions"
        role="group"
        aria-label={title}
        aria-hidden={!showActions}
        style={{
          opacity: showActions ? 1 : 0,
          pointerEvents: showActions ? "auto" : "none",
          transform: showActions ? "translate(-50%, -50%) scale(1)" : "translate(-50%, -40%) scale(0.92)",
        }}
      >
        {onItemRotate ? (
          <button
            type="button"
            className="mkb-shelf-item-action"
            title={rotateLabel}
            aria-label={rotateLabel}
            tabIndex={-1}
            onMouseDown={(e) => {
              // Evita que el botón retenga foco y que el hover “se quede pegado”.
              e.preventDefault();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              rotateHoverLockRef.current.add(itemId);
              setShowActions(false);
              e.currentTarget.blur();
              onItemRotate(itemId);
            }}
          >
            <RotateCcw size={14} strokeWidth={2.4} />
          </button>
        ) : null}
        {onItemOpen ? (
          <button
            type="button"
            className="mkb-shelf-item-action"
            title={openLabel}
            aria-label={openLabel}
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              onItemOpen(itemId);
            }}
          >
            <ExternalLink size={14} strokeWidth={2.4} />
          </button>
        ) : null}
      </div>
    </div>
  );
}


function ShelfBoard({
  row,
  slots,
  itemMap,
  shelfFace,
  packSpine,
  finish,
  light,
  bulbColor,
  glowColor,
  lightPlacement,
  boardLabel,
  boardLabelAlign,
  boardLabelColor,
  boardLabelFont,
  boardLabelSize,
  boardShape,
  boardThickness,
  boardPattern,
  boardColor,
  motifColor,
  filledCount,
  uniformBoardPx,
  contentAlign,
  onItemOpen,
  onItemRotate,
  rotateHoverLockRef,
  editMode,
  onEditPart,
  compact,
  t,
}: {
  row: number;
  slots: Array<ShelfSlot | null>;
  itemMap: Map<string, ShelfPreviewItem>;
  shelfFace: ShelfFaceMode;
  packSpine: boolean;
  finish: { wood: string; edge: string; grain: string };
  light: ShelfLightMeta;
  bulbColor: string;
  glowColor: string;
  lightPlacement: ShelfLightPlacement;
  boardLabel: string;
  boardLabelAlign: ShelfContentAlign;
  boardLabelColor: string;
  boardLabelFont: ShelfBoardFont;
  boardLabelSize: ShelfBoardLabelSize;
  boardShape: ShelfBoardShape;
  boardThickness: ShelfBoardThickness;
  boardPattern: ShelfBoardPattern;
  boardColor: string | null;
  motifColor: string | null;
  filledCount: number;
  /** Shared width across all boards (largest row wins). */
  uniformBoardPx?: number;
  contentAlign: ShelfContentAlign;
  onItemOpen?: (itemId: string) => void;
  onItemRotate?: (itemId: string) => void;
  rotateHoverLockRef: MutableRefObject<Set<string>>;
  editMode?: boolean;
  onEditPart?: (part: ShelfEditPart) => void;
  compact?: boolean;
  t: (k: string) => string;
}) {
  const n = Math.max(1, filledCount || SHELF_COLS);
  const spineUnitPx = SHELF_SPINE_TOME_PX;
  const frontUnitPx = SHELF_FRONT_TOME_PX;
  /** Decor keeps front footprint even in spine mode. */
  const decorUnitPx = SHELF_SPINE_DECOR_PX;
  const packedLayout = packSpine || (shelfFace === "spine" && Boolean(uniformBoardPx));
  const boardWidthRaw = packedLayout ? uniformBoardPx ?? spineRowContentWidthPx(slots, shelfFace) : undefined;
  const boardWidth = packedLayout ? `min(100%, ${boardWidthRaw}px)` : "100%";
  const slotMinH = compact ? 64 : 78;
  const slotCellH = compact ? 62 : 74;
  const spine = shelfFace === "spine";
  /** Grosor solo en la tabla inferior; no reduce el hueco de ítems. */
  const woodHBase = SHELF_BOARD_THICKNESS_PX[boardThickness] || 14;
  const woodH = boardLabel ? Math.max(woodHBase, 12) : woodHBase;
  const woodRadius = boardShape === "rounded" ? Math.min(14, Math.round(woodH / 2) + 2) : 2;
  const woodBase = boardColor || finish.wood;
  const woodEdge = boardColor
    ? `color-mix(in srgb, ${boardColor} 70%, #111)`
    : finish.edge;
  /** Motivo: color elegido o grain del acabado (vetas solo tintean con #hex de usuario). */
  const motif = motifColor || finish.grain;
  const motifLayer = boardMotifStyle(boardPattern, motif, woodH);
  const labelFont = SHELF_BOARD_FONTS[boardLabelFont]?.css || SHELF_BOARD_FONTS.sans.css;
  const labelSizeBase = SHELF_BOARD_LABEL_SIZES[boardLabelSize]?.px || SHELF_BOARD_LABEL_SIZES.md.px;
  const fillLabel = boardLabelSize === "fill";
  const labelJustify =
    boardLabelAlign === "center" ? "center" : boardLabelAlign === "right" ? "flex-end" : "flex-start";
  const labelTextAlign = boardLabelAlign === "center" ? "center" : boardLabelAlign === "right" ? "right" : "left";
  const alignJustify =
    contentAlign === "left" ? "flex-start" : contentAlign === "right" ? "flex-end" : "center";
  const lightsOnTop = light.style !== "none" && light.style !== "led" && lightPlacement === "top";
  const lightsOnBottom =
    light.style === "led" || (light.style !== "none" && lightPlacement === "bottom");
  /**
   * Pie siempre pegado a la base (sin aire abajo).
   * Con luces arriba: aire bajo la tira. Con luces abajo: aire arriba;
   * las luces van delante del pie (z-index), no empujan el elemento.
   */
  const topClearance = lightsOnTop
    ? spine
      ? 28
      : 36
    : lightsOnBottom
      ? spine
        ? 22
        : 30
      : 6;
  const bottomClearance = 2;
  /** Con texto grande / ancho total, la tabla crece para que quepa. */
  const woodHForLabel = Math.max(woodH, fillLabel ? 34 : labelSizeBase + 10);

  const boardInner = (
    <div style={{ position: "relative", width: boardWidth, maxWidth: "100%", margin: spine ? "0 auto" : undefined }}>
      <ShelfLights
        light={light}
        placement={lightPlacement}
        bulbColor={bulbColor}
        glow={glowColor}
        spine={spine}
        editMode={editMode}
        onEditLight={onEditPart ? () => onEditPart("light") : undefined}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: packedLayout ? alignJustify : "space-between",
          gap: packedLayout ? 1 : 6,
          minHeight: slotMinH,
          padding: `${topClearance}px 6px ${bottomClearance}px`,
          position: "relative",
          zIndex: 2,
          width: "100%",
          boxSizing: "border-box",
        }}
      >
        {slots.map((slot, col) => {
          if (packSpine && !slot && !editMode) return null;
          const globalIndex = row * SHELF_COLS + col;
          const itemId = slot?.kind === "item" ? slot.itemId : null;
          const isDecor = slot?.kind === "decor";
          const isEmpty = !slot;
          const itemAsSpine = slot?.kind === "item" ? slotItemFace(slot, shelfFace) === "spine" : false;
          const openItem = Boolean(itemId && onItemOpen);
          // If onItemOpen is set (hub), items navigate; empty/decor open edit. In configurator (no onItemOpen) all slots edit.
          const editAesthetic = Boolean(editMode && onEditPart && !openItem);
          const canQuickAdd = Boolean(editMode && onEditPart && isEmpty);
          const addSlotPx = 34;
          const cellW = isDecor
            ? packedLayout
              ? decorUnitPx
              : undefined
            : itemAsSpine
              ? spineUnitPx
              : canQuickAdd && packedLayout
                ? addSlotPx
                : packedLayout
                  ? frontUnitPx
                  : undefined;
          const inner = isEmpty ? (
            canQuickAdd ? (
              <div className="mkb-shelf-add-hit" aria-hidden>
                <span className="mkb-shelf-add-plus">+</span>
              </div>
            ) : (
              <div style={{ width: "70%", height: 2, opacity: 0.12, background: "#fff", borderRadius: 2 }} />
            )
          ) : slot.kind === "decor" ? (
            <ShelfDecorFigurine
              decorId={slot.decorId}
              color={slot.color ?? 0}
              asset={slot.asset}
              title={t(`shelves.decor_${slot.decorId}`)}
            />
          ) : (
            <Tome3D
              item={itemMap.get(slot.itemId)}
              spine={itemAsSpine}
              fallbackId={slot.itemId}
              packedCount={n}
            />
          );

          const handleSlotClick = (e: React.MouseEvent) => {
            if (!editAesthetic || !onEditPart) return;
            e.stopPropagation();
            onEditPart({ slot: globalIndex });
          };

          return (
            <div
              key={col}
              className={canQuickAdd ? "mkb-shelf-slot-empty" : undefined}
              role={editAesthetic ? "button" : undefined}
              tabIndex={editAesthetic ? 0 : undefined}
              aria-label={canQuickAdd ? t("shelves.add_slot_hover") : undefined}
              title={canQuickAdd ? t("shelves.add_slot_hover") : undefined}
              onClick={editAesthetic ? handleSlotClick : undefined}
              onKeyDown={
                editAesthetic
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onEditPart?.({ slot: globalIndex });
                      }
                    }
                  : undefined
              }
              style={{
                height: slotCellH,
                width: cellW,
                flex: cellW != null ? "0 0 auto" : "1 1 0",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                minWidth: itemAsSpine ? 11 : canQuickAdd ? 28 : isDecor && packedLayout ? 48 : 0,
                cursor: editAesthetic ? "pointer" : undefined,
              }}
            >
              {itemId && (onItemOpen || onItemRotate) ? (
                <ShelfItemHoverActions
                  itemId={itemId}
                  title={itemMap.get(itemId)?.title || itemId}
                  onItemOpen={onItemOpen}
                  onItemRotate={onItemRotate}
                  rotateHoverLockRef={rotateHoverLockRef}
                  rotateLabel={t("shelves.hover_rotate")}
                  openLabel={t("shelves.hover_open")}
                >
                  {inner}
                </ShelfItemHoverActions>
              ) : (
                inner
              )}
            </div>
          );
        })}
      </div>

      <div
        role={editMode && onEditPart ? "button" : undefined}
        tabIndex={editMode && onEditPart ? 0 : undefined}
        onClick={
          editMode && onEditPart
            ? (e) => {
                e.stopPropagation();
                onEditPart("finish");
              }
            : undefined
        }
        onKeyDown={
          editMode && onEditPart
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onEditPart("finish");
                }
              }
            : undefined
        }
        aria-hidden={!editMode}
        style={{
          height: woodHForLabel,
          flexShrink: 0,
          marginTop: 0,
          borderRadius: woodRadius,
          width: "100%",
          backgroundImage: `${motifLayer.backgroundImage}, linear-gradient(180deg, ${woodBase}, ${woodEdge})`,
          backgroundSize: motifLayer.backgroundSize
            ? `${motifLayer.backgroundSize}, auto`
            : undefined,
          backgroundRepeat: "repeat",
          backgroundBlendMode: motifLayer.backgroundBlendMode
            ? `${motifLayer.backgroundBlendMode}, normal`
            : undefined,
          boxShadow: `0 ${Math.max(2, Math.round(woodHForLabel / 5))}px 0 ${woodEdge}, 0 6px 12px rgba(0,0,0,0.4)`,
          position: "relative",
          zIndex: 1,
          cursor: editMode && onEditPart ? "pointer" : undefined,
          display: "flex",
          alignItems: "center",
          justifyContent: labelJustify,
          padding: "0 8px",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        {boardLabel ? (
          <BoardLabelButton
            text={boardLabel}
            fill={fillLabel}
            color={boardLabelColor}
            fontFamily={labelFont}
            fontSize={labelSizeBase}
            textAlign={labelTextAlign}
            editable={Boolean(editMode && onEditPart)}
            onEdit={() => onEditPart?.("labels")}
          />
        ) : null}
      </div>
    </div>
  );

  // No global scale in spine mode — tomes go thin, decorations keep front size.
  return (
    <div style={{ position: "relative", padding: lightsOnTop ? "4px 4px 0" : "6px 4px 0" }}>
      {boardInner}
    </div>
  );
}

/** Texto de balda; con `fill` escala hasta ocupar ~el ancho de la madera. */
function BoardLabelButton({
  text,
  fill,
  color,
  fontFamily,
  fontSize,
  textAlign,
  editable,
  onEdit,
}: {
  text: string;
  fill: boolean;
  color: string;
  fontFamily: string;
  fontSize: number;
  textAlign: CanvasTextAlign;
  editable: boolean;
  onEdit: () => void;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [fitPx, setFitPx] = useState(fontSize);

  useEffect(() => {
    if (!fill) {
      setFitPx(fontSize);
      return;
    }
    const btn = btnRef.current;
    const parent = btn?.parentElement;
    if (!btn || !parent) return;

    const measure = () => {
      const avail = Math.max(40, parent.clientWidth - 16);
      const maxPx = Math.min(48, Math.max(18, parent.clientHeight - 4));
      let lo = 10;
      let hi = maxPx;
      let best = 10;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setFitPx(maxPx);
        return;
      }
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        ctx.font = `800 ${mid}px ${fontFamily}`;
        const w = ctx.measureText(text).width;
        if (w <= avail) {
          best = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      setFitPx(best);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    return () => ro.disconnect();
  }, [fill, text, fontFamily, fontSize]);

  const sizePx = fill ? fitPx : fontSize;

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={(e) => {
        if (!editable) return;
        e.stopPropagation();
        onEdit();
      }}
      style={{
        width: fill ? "100%" : "auto",
        maxWidth: "100%",
        padding: 0,
        margin: 0,
        border: "none",
        background: "transparent",
        color,
        fontFamily,
        fontSize: sizePx,
        fontWeight: 800,
        letterSpacing: fill ? 0.6 : 0.35,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: fill ? "clip" : "ellipsis",
        textShadow: "0 1px 1px rgba(0,0,0,0.55)",
        pointerEvents: editable ? "auto" : "none",
        cursor: editable ? "pointer" : "default",
        textAlign,
        lineHeight: 1,
      }}
    >
      {text}
    </button>
  );
}

/** Mistbook-style: wire + bulbs in scalloped waves (top) or resting near the board (bottom). LED: flush strip on the wood. */
export function ShelfLights({
  light,
  placement,
  bulbColor,
  glow,
  spine,
  editMode,
  onEditLight,
}: {
  light: ShelfLightMeta;
  placement: ShelfLightPlacement;
  bulbColor?: string;
  glow?: string;
  /** Spine view: shrink bulbs so tomes behind stay visible. */
  spine?: boolean;
  editMode?: boolean;
  onEditLight?: () => void;
}) {
  const uid = useId();
  if (light.style === "none") return null;

  const bulb = bulbColor ?? light.bulbColor ?? "#ffb020";
  const glowColor = glow ?? light.glow;
  const fromTop = placement === "top";
  const interactive = Boolean(editMode && onEditLight);
  const bulbScale = spine ? 0.45 : 1;
  const viewH = spine ? 22 : 36;

  const wrapBase: React.CSSProperties = {
    position: "absolute",
    left: 4,
    right: 4,
    zIndex: 3,
    overflow: "visible",
    pointerEvents: interactive ? "auto" : "none",
    cursor: interactive ? "pointer" : undefined,
  };

  if (light.style === "led") {
    const rainbow = bulb === "#f0c";
    const gradId = `mkbLedGrad-${uid.replace(/:/g, "")}`;
    const ledH = spine ? 3 : 5;
    return (
      <div
        aria-hidden={!interactive}
        onClick={
          interactive
            ? (e) => {
                e.stopPropagation();
                onEditLight?.();
              }
            : undefined
        }
        style={{
          ...wrapBase,
          left: 4,
          right: 4,
          bottom: spine ? 8 : 11,
          height: ledH,
          top: undefined,
        }}
      >
        <svg viewBox="0 0 100 6" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          {rainbow ? (
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f06" />
                <stop offset="20%" stopColor="#fc0" />
                <stop offset="40%" stopColor="#0f6" />
                <stop offset="60%" stopColor="#0cf" />
                <stop offset="80%" stopColor="#60f" />
                <stop offset="100%" stopColor="#f06" />
              </linearGradient>
            </defs>
          ) : null}
          <line
            x1={3}
            y1={3}
            x2={97}
            y2={3}
            stroke={rainbow ? `url(#${gradId})` : bulb}
            strokeWidth={spine ? 1.4 : 2.4}
            strokeLinecap="round"
            opacity={0.95}
            style={{ filter: `drop-shadow(0 0 ${spine ? 2 : 4}px ${glowColor})` }}
          />
          {Array.from({ length: spine ? 8 : 12 }, (_, i) => (
            <circle
              key={i}
              cx={5 + (i / (spine ? 7 : 11)) * 90}
              cy={3}
              r={spine ? 0.55 : 0.9}
              fill={rainbow ? ["#f06", "#fc0", "#0f6", "#0cf", "#60f"][i % 5] : "#fff"}
              opacity={0.9}
            />
          ))}
        </svg>
      </div>
    );
  }

  const count = light.style === "bulb" ? (spine ? 4 : 5) : spine ? 7 : 11;
  const amp = fromTop ? (light.style === "bulb" ? (spine ? 5 : 10) : spine ? 7 : 14) : spine ? 1 : 2;
  const baseY = fromTop ? 2 : 2;

  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const x = 4 + t * 92;
    const wave = fromTop
      ? Math.sin(t * Math.PI * 2.2) * amp + Math.sin(t * Math.PI * 4.4) * (amp * 0.28)
      : Math.sin(t * Math.PI * 1.5) * amp * 0.35;
    const y = fromTop ? baseY + Math.abs(wave) + 2 : 2 + Math.abs(wave);
    points.push({ x, y });
  }

  const pathD = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");

  const wrapStyle: React.CSSProperties = fromTop
    ? { ...wrapBase, top: 0, height: viewH }
    : { ...wrapBase, bottom: spine ? 8 : 10, height: spine ? 14 : 22 };

  return (
    <div
      aria-hidden={!interactive}
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation();
              onEditLight?.();
            }
          : undefined
      }
      style={wrapStyle}
    >
      <svg viewBox={`0 0 100 ${viewH}`} preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <path d={pathD} fill="none" stroke="rgba(200,180,140,0.55)" strokeWidth={spine ? 0.45 : 0.7} strokeLinecap="round" />
      </svg>
      {points.map((p, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: `${(p.y / viewH) * 100}%`,
            transform: `translate(-50%, -10%) scale(${bulbScale})`,
            transformOrigin: "top center",
            display: "block",
            pointerEvents: "none",
          }}
        >
          {light.style === "bulb" ? (
            <BulbFixture fixture={light.fixture || "round"} color={bulb} glow={glowColor} />
          ) : (
            <FairyBulb color={bulb} glow={glowColor} />
          )}
        </span>
      ))}
    </div>
  );
}

function FairyBulb({ color, glow }: { color: string; glow: string }) {
  return (
    <span
      style={{
        display: "block",
        width: 7,
        height: 7,
        borderRadius: "50%",
        background: `radial-gradient(circle at 35% 30%, #fff8d0, ${color} 55%, #c06010)`,
        boxShadow: `0 0 8px 3px ${glow}`,
        animation: "mkbShelfGlow 2.4s ease-in-out infinite",
      }}
    />
  );
}

/** Distinct fixtures: pear Edison + filaments, round globe + coils, hanging lantern cage. */
function BulbFixture({
  fixture,
  color,
  glow,
}: {
  fixture: "edison" | "round" | "lantern" | "asian";
  color: string;
  glow: string;
}) {
  if (fixture === "asian") {
    return (
      <span
        style={{
          position: "relative",
          display: "block",
          width: 13,
          height: 22,
          filter: `drop-shadow(0 0 8px ${glow})`,
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 0,
            left: "50%",
            transform: "translateX(-50%)",
            width: 2,
            height: 4,
            background: "#c9a227",
            borderRadius: 1,
          }}
        />
        {/* gold top ring */}
        <span
          style={{
            position: "absolute",
            top: 3,
            left: 2,
            width: 9,
            height: 3,
            borderRadius: "50%",
            background: "linear-gradient(180deg, #e8c84a, #b8922e)",
            boxShadow: "0 0 2px rgba(200,160,40,0.6)",
          }}
        />
        {/* red paper cylinder with ribs */}
        <span
          style={{
            position: "absolute",
            top: 5,
            left: 1,
            width: 11,
            height: 12,
            borderRadius: 2,
            background: `repeating-linear-gradient(90deg, #c41e1a 0 2px, #d42822 2px 4px), radial-gradient(circle at 50% 45%, ${color}, #8b1010 85%)`,
            boxShadow: `inset 0 0 8px ${color}, 0 0 10px ${glow}`,
            border: "0.5px solid rgba(200,60,50,0.5)",
          }}
        />
        {/* gold bottom ring */}
        <span
          style={{
            position: "absolute",
            top: 16,
            left: 2,
            width: 9,
            height: 2,
            borderRadius: 1,
            background: "linear-gradient(180deg, #e8c84a, #b8922e)",
          }}
        />
        {/* tassels */}
        <span style={{ position: "absolute", bottom: 0, left: 4, width: 1.5, height: 4, background: "#c9a227", borderRadius: 1, opacity: 0.9 }} />
        <span style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", width: 1.5, height: 5, background: "#daa520", borderRadius: 1 }} />
        <span style={{ position: "absolute", bottom: 0, right: 4, width: 1.5, height: 4, background: "#c9a227", borderRadius: 1, opacity: 0.9 }} />
      </span>
    );
  }

  if (fixture === "lantern") {
    return (
      <span
        style={{
          position: "relative",
          display: "block",
          width: 14,
          height: 20,
          filter: `drop-shadow(0 0 6px ${glow})`,
        }}
      >
        {/* hook */}
        <span
          style={{
            position: "absolute",
            top: 0,
            left: "50%",
            transform: "translateX(-50%)",
            width: 2,
            height: 4,
            background: "#8a7060",
            borderRadius: 1,
          }}
        />
        {/* roof */}
        <span
          style={{
            position: "absolute",
            top: 3,
            left: 1,
            width: 12,
            height: 4,
            background: "linear-gradient(180deg, #6a5040, #3a2818)",
            clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
          }}
        />
        {/* body cage */}
        <span
          style={{
            position: "absolute",
            top: 6,
            left: 2,
            width: 10,
            height: 11,
            borderRadius: 2,
            border: "1.5px solid #5a4030",
            background: `radial-gradient(circle at 50% 40%, ${color}, ${color}88 55%, #3a2010)`,
            boxShadow: `inset 0 0 6px ${color}, 0 0 8px ${glow}`,
          }}
        />
        {/* vertical bars */}
        <span style={{ position: "absolute", top: 7, left: 4, width: 1, height: 9, background: "rgba(40,24,12,0.55)" }} />
        <span style={{ position: "absolute", top: 7, right: 4, width: 1, height: 9, background: "rgba(40,24,12,0.55)" }} />
        {/* base */}
        <span
          style={{
            position: "absolute",
            bottom: 0,
            left: 3,
            width: 8,
            height: 3,
            borderRadius: "0 0 2px 2px",
            background: "linear-gradient(180deg, #5a4030, #2a1810)",
          }}
        />
      </span>
    );
  }

  if (fixture === "edison") {
    // Pear / teardrop vintage bulb with visible filaments
    return (
      <span
        style={{
          position: "relative",
          display: "block",
          width: 12,
          height: 18,
          filter: `drop-shadow(0 0 7px ${glow})`,
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 0,
            left: "50%",
            transform: "translateX(-50%)",
            width: 1.5,
            height: 3,
            background: "#6a6050",
          }}
        />
        {/* screw base */}
        <span
          style={{
            position: "absolute",
            top: 2,
            left: "50%",
            transform: "translateX(-50%)",
            width: 6,
            height: 4,
            borderRadius: "1px 1px 0 0",
            background: "repeating-linear-gradient(180deg, #a09070 0 1px, #706050 1px 2px)",
            boxShadow: "0 0 0 0.5px #504030",
          }}
        />
        {/* glass pear */}
        <span
          style={{
            position: "absolute",
            top: 5,
            left: "50%",
            transform: "translateX(-50%)",
            width: 11,
            height: 13,
            borderRadius: "45% 45% 48% 48% / 35% 35% 60% 60%",
            background: `radial-gradient(circle at 35% 28%, rgba(255,255,255,0.95), ${color} 48%, color-mix(in srgb, ${color} 70%, #a06010) 85%)`,
            boxShadow: `inset 0 -2px 4px rgba(120,60,0,0.25), 0 0 10px ${glow}`,
            border: "0.5px solid rgba(255,255,255,0.35)",
            overflow: "hidden",
          }}
        >
          {/* filament zig-zag */}
          <svg width="11" height="13" viewBox="0 0 11 13" style={{ position: "absolute", inset: 0 }}>
            <path
              d="M5.5 3.5 V6 M4 6 Q5.5 7.5 7 6 Q5.5 8.5 4 7 Q5.5 9.5 7 8"
              fill="none"
              stroke="#ffcc66"
              strokeWidth="0.7"
              strokeLinecap="round"
              opacity="0.95"
            />
          </svg>
        </span>
      </span>
    );
  }

  // Round globe bulb with coiled filament
  return (
    <span
      style={{
        position: "relative",
        display: "block",
        width: 13,
        height: 16,
        filter: `drop-shadow(0 0 7px ${glow})`,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: 1.5,
          height: 2.5,
          background: "#6a6050",
        }}
      />
      <span
        style={{
          position: "absolute",
          top: 2,
          left: "50%",
          transform: "translateX(-50%)",
          width: 5.5,
          height: 3.5,
          borderRadius: "1px 1px 0 0",
          background: "repeating-linear-gradient(180deg, #c0b090 0 1px, #807060 1px 2px)",
        }}
      />
      <span
        style={{
          position: "absolute",
          top: 4.5,
          left: "50%",
          transform: "translateX(-50%)",
          width: 12,
          height: 12,
          borderRadius: "50%",
          background: `radial-gradient(circle at 32% 28%, #fffef8, ${color} 42%, color-mix(in srgb, ${color} 65%, #886020))`,
          boxShadow: `inset -2px -2px 4px rgba(80,40,0,0.2), 0 0 10px ${glow}`,
          border: "0.5px solid rgba(255,255,255,0.4)",
        }}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" style={{ position: "absolute", inset: 0 }}>
          <path
            d="M6 3.2 V5 M3.8 5.2 Q6 4.2 8.2 5.2 Q6 6.2 3.8 5.8 Q6 7 8.2 6.4 Q6 7.6 4.2 7"
            fill="none"
            stroke="#ffe08a"
            strokeWidth="0.65"
            strokeLinecap="round"
            opacity="0.9"
          />
        </svg>
      </span>
    </span>
  );
}

function Tome3D({
  item,
  spine,
  fallbackId,
  packedCount = 5,
}: {
  item?: ShelfPreviewItem;
  spine: boolean;
  fallbackId: string;
  packedCount?: number;
}) {
  const title = item?.title || fallbackId;
  const color = item?.color || "#7a5a9a";
  const depth = 8;

  if (spine) {
    const maxChars = packedCount >= 5 ? 11 : packedCount >= 3 ? 14 : 18;
    const short = title.length > maxChars ? `${title.slice(0, maxChars - 1)}…` : title;
    const fontSize = short.length > 14 ? 5 : short.length > 10 ? 5.5 : short.length > 7 ? 6.5 : 7.5;
    const letterSpacing = short.length > 12 ? 0 : short.length > 8 ? 0.05 : 0.15;
    return (
      <div
        title={title}
        style={{
          width: 12,
          height: 64,
          position: "relative",
          transformStyle: "preserve-3d",
          transform: "rotateY(-6deg)",
          flex: "0 0 auto",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 2,
            background: `linear-gradient(90deg, color-mix(in srgb, ${color} 55%, #111), ${color} 40%, color-mix(in srgb, ${color} 75%, #fff))`,
            boxShadow: `${depth}px 0 0 color-mix(in srgb, ${color} 45%, #111), ${depth + 1}px 2px 6px rgba(0,0,0,0.4)`,
            writingMode: "vertical-rl",
            textOrientation: "mixed",
            color: "#fff",
            fontSize,
            fontWeight: 800,
            letterSpacing,
            lineHeight: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "2px 0",
            overflow: "hidden",
            textShadow: "0 1px 2px rgba(0,0,0,0.55)",
            whiteSpace: "nowrap",
            maxHeight: "100%",
          }}
        >
          {short}
        </div>
      </div>
    );
  }

  return (
    <div
      title={title}
      style={{
        width: "100%",
        maxWidth: 58,
        height: 72,
        position: "relative",
        transformStyle: "preserve-3d",
        transform: "rotateY(-14deg) rotateX(4deg)",
        margin: "0 auto",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "3px 2px 2px 3px",
          overflow: "hidden",
          background: color,
          boxShadow: "0 6px 14px rgba(0,0,0,0.4)",
          border: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        {item?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "flex-end",
              padding: 5,
              color: "#fff",
              fontSize: 8,
              fontWeight: 800,
              background: `linear-gradient(160deg, color-mix(in srgb, ${color} 65%, white), ${color})`,
            }}
          >
            {title.slice(0, 18)}
          </div>
        )}
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(115deg, rgba(255,255,255,0.22) 0%, transparent 42%)",
            pointerEvents: "none",
          }}
        />
      </div>
      <div
        aria-hidden
        style={{
          position: "absolute",
          top: 2,
          bottom: 2,
          right: -depth,
          width: depth,
          borderRadius: "0 2px 2px 0",
          background: "linear-gradient(180deg, #f2ebe0, #d8d0c4 40%, #c8c0b4)",
          transform: "skewY(-2deg)",
          boxShadow: "2px 2px 4px rgba(0,0,0,0.25)",
        }}
      />
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 1,
          right: -2,
          bottom: -4,
          height: 5,
          borderRadius: "0 0 2px 2px",
          background: `linear-gradient(90deg, color-mix(in srgb, ${color} 40%, #111), ${color})`,
          opacity: 0.9,
        }}
      />
    </div>
  );
}

function pagerBtn(enabled: boolean): React.CSSProperties {
  return {
    width: 34,
    height: 34,
    borderRadius: 12,
    border: "1px solid var(--color-border)",
    background: "var(--bg-card)",
    color: "var(--text-main)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: enabled ? "pointer" : "default",
    opacity: enabled ? 1 : 0.4,
  };
}

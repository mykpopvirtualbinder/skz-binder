export type ShelfKind = "binders" | "albums";
export type ShelfFaceMode = "spine" | "front";

/** Familia de adorno (variantes de color / asset aparte). */
export type ShelfDecorFamily =
  | "terrarium"
  | "candle"
  | "vase"
  | "lava"
  | "plush"
  | "frame"
  | "crystal"
  | "lightstick"
  | "pcstack"
  | "mic"
  | "starbadge"
  | "skzoo"
  | "albumstand"
  | "heartballoon"
  | "plush_bunny"
  | "plush_chick"
  | "plush_fox"
  | "plush_puppy"
  | "plush_wolf"
  | "plush_pig"
  | "plush_quokka"
  | "plush_hamster"
  | "grouplogo"
  | "membermedal";

/** Index into SHELF_DECOR_COLORS[family] (0…n). */
export type ShelfDecorColor = number;

export type ShelfLightId =
  | "none"
  | "fairy"
  | "warm"
  | "cool"
  | "led_strip"
  | "led_rgb"
  | "bulb_edison"
  | "bulb_round"
  | "bulb_lantern"
  | "bulb_asian";

export type ShelfFinishId = "oak" | "walnut" | "white" | "lavender" | "mist";

export type ShelfBackdropId =
  | "cream"
  | "blush"
  | "night"
  | "sage"
  | "sky"
  | "stage"
  | "neon"
  | "starry"
  | "woodwall"
  | "purplehaze";

export const SHELF_ROWS = 4;
export const SHELF_COLS = 5;
export const SHELF_SLOT_COUNT = SHELF_ROWS * SHELF_COLS;

export type ShelfSlot =
  | { kind: "item"; itemId: string; face?: ShelfFaceMode }
  | { kind: "decor"; decorId: ShelfDecorFamily; color: ShelfDecorColor; asset?: string | null };

/** Cara de un ítem: propia o la de la estantería. */
export function slotItemFace(slot: Extract<ShelfSlot, { kind: "item" }>, shelfFace: ShelfFaceMode): ShelfFaceMode {
  return slot.face === "spine" || slot.face === "front" ? slot.face : shelfFace;
}

export type ShelfLightPlacement = "top" | "bottom";

export type ShelfContentAlign = "left" | "center" | "right";
export type ShelfBoardShape = "square" | "rounded";
export type ShelfBoardThickness = "thin" | "medium" | "thick";
export type ShelfBoardPattern =
  | "plain"
  | "stripes"
  | "circles"
  | "lines"
  | "veins"
  | "hearts"
  | "clouds"
  | "stars"
  | "moons";
export type ShelfBoardFont = "sans" | "serif" | "display" | "mono" | "rounded";
export type ShelfBoardLabelSize = "sm" | "md" | "lg" | "fill";

export type ShelfLayout = {
  faceMode: ShelfFaceMode;
  backdrop: ShelfBackdropId;
  backdropImage: string | null;
  finish: ShelfFinishId;
  light: ShelfLightId;
  lightPlacement: ShelfLightPlacement;
  /** Hex personalizado para bombillas / brillo. null = color por defecto del tipo. */
  lightColor: string | null;
  /** Alineación del contenido cuando la balda es más ancha que los ítems (vista canto). */
  contentAlign: ShelfContentAlign;
  boardShape: ShelfBoardShape;
  boardThickness: ShelfBoardThickness;
  boardPattern: ShelfBoardPattern;
  /** Color de la madera (null = color del acabado). */
  boardColor: string | null;
  /** Color del motivo / vetas. */
  motifColor: string | null;
  boardLabels: string[];
  boardLabelAlign: ShelfContentAlign;
  boardLabelColor: string;
  boardLabelFont: ShelfBoardFont;
  boardLabelSize: ShelfBoardLabelSize;
  slots: Array<ShelfSlot | null>;
};

export type UserShelfRow = {
  id: string;
  user_id: string;
  kind: ShelfKind;
  title: string;
  sort_index: number;
  layout: ShelfLayout;
  created_at?: string;
  updated_at?: string;
};

export type ShelfEditPart =
  | "face"
  | "backdrop"
  | "finish"
  | "light"
  | "labels"
  | "slots"
  | "decor"
  | { slot: number };

export function emptyShelfSlots(): Array<ShelfSlot | null> {
  return Array.from({ length: SHELF_SLOT_COUNT }, () => null);
}

export function emptyBoardLabels(): string[] {
  return ["", "", "", ""];
}

export const DEFAULT_SHELF_LAYOUT: ShelfLayout = {
  faceMode: "front",
  /** Fondo beige liso + baldas marrón, sin luces (estantería nueva vacía). */
  backdrop: "cream",
  backdropImage: null,
  finish: "oak",
  light: "none",
  lightPlacement: "top",
  lightColor: null,
  contentAlign: "center",
  boardShape: "rounded",
  boardThickness: "medium",
  boardPattern: "plain",
  boardColor: null,
  motifColor: null,
  boardLabels: emptyBoardLabels(),
  boardLabelAlign: "left",
  boardLabelColor: "#fff8e6",
  boardLabelFont: "sans",
  boardLabelSize: "md",
  slots: emptyShelfSlots(),
};

export const SHELF_BOARD_FONTS: Record<ShelfBoardFont, { labelKey: string; css: string }> = {
  sans: { labelKey: "shelves.board_font_sans", css: "system-ui, 'Segoe UI', sans-serif" },
  serif: { labelKey: "shelves.board_font_serif", css: "Georgia, 'Times New Roman', serif" },
  display: { labelKey: "shelves.board_font_display", css: "'Arial Black', Impact, sans-serif" },
  mono: { labelKey: "shelves.board_font_mono", css: "ui-monospace, Menlo, Consolas, monospace" },
  rounded: { labelKey: "shelves.board_font_rounded", css: "'Trebuchet MS', 'Segoe UI Rounded', 'Segoe UI', sans-serif" },
};

/** px fijo; `fill` se escala al ancho de la balda en el preview. */
export const SHELF_BOARD_LABEL_SIZES: Record<ShelfBoardLabelSize, { labelKey: string; px: number }> = {
  sm: { labelKey: "shelves.board_label_size_sm", px: 11 },
  md: { labelKey: "shelves.board_label_size_md", px: 16 },
  lg: { labelKey: "shelves.board_label_size_lg", px: 22 },
  fill: { labelKey: "shelves.board_label_size_fill", px: 28 },
};

export const SHELF_BOARD_LABEL_COLORS = [
  "#fff8e6",
  "#ffffff",
  "#111111",
  "#ffd700",
  "#ff4fd8",
  "#7ef0ff",
  "#ff9030",
  "#98fb98",
];

/** Grosor solo de la tabla (abajo); no reduce el hueco de binders. */
export const SHELF_BOARD_THICKNESS_PX: Record<ShelfBoardThickness, number> = {
  thin: 6,
  medium: 14,
  thick: 24,
};

export const SHELF_BOARD_PATTERNS: Array<{ id: ShelfBoardPattern; labelKey: string }> = [
  { id: "plain", labelKey: "shelves.board_pattern_plain" },
  { id: "veins", labelKey: "shelves.board_pattern_veins" },
  { id: "stripes", labelKey: "shelves.board_pattern_stripes" },
  { id: "lines", labelKey: "shelves.board_pattern_lines" },
  { id: "circles", labelKey: "shelves.board_pattern_circles" },
  { id: "hearts", labelKey: "shelves.board_pattern_hearts" },
  { id: "clouds", labelKey: "shelves.board_pattern_clouds" },
  { id: "stars", labelKey: "shelves.board_pattern_stars" },
  { id: "moons", labelKey: "shelves.board_pattern_moons" },
];

function svgMotifDataUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export type BoardMotifStyle = {
  backgroundImage: string;
  backgroundSize?: string;
  backgroundBlendMode?: string;
};

/** Capa de motivo: el tile cabe entero en el alto de la balda. */
export function boardMotifStyle(
  pattern: ShelfBoardPattern,
  motifColor: string,
  woodH = 14,
): BoardMotifStyle {
  const c = motifColor || "rgba(0,0,0,0.28)";
  const tile = Math.max(6, Math.min(Math.floor(woodH) - 1, 22));
  const gap = Math.max(1, Math.round(tile * 0.12));
  if (pattern === "stripes") {
    const band = Math.max(2, Math.round(tile * 0.35));
    return {
      backgroundImage: `repeating-linear-gradient(90deg, transparent 0 ${tile}px, ${c} ${tile}px ${tile + band}px)`,
    };
  }
  if (pattern === "lines") {
    const line = Math.max(1, Math.round(tile * 0.2));
    return {
      backgroundImage: `repeating-linear-gradient(0deg, transparent 0 ${Math.max(2, tile - line)}px, ${c} ${Math.max(2, tile - line)}px ${tile}px)`,
    };
  }
  if (pattern === "circles") {
    const r = Math.max(1.2, tile * 0.22);
    const cx = tile / 2;
    return {
      backgroundImage: `radial-gradient(circle at ${cx}px ${cx}px, ${c} ${r}px, transparent ${r + 0.4}px)`,
      backgroundSize: `${tile}px ${tile}px`,
    };
  }
  if (pattern === "veins") {
    /**
     * Textura en grises × color de madera (acabado / boardColor).
     * Solo si el usuario eligió un color de motivo (#hex), se tintea con `color`.
     */
    const h = Math.max(8, Math.floor(woodH));
    const userTint = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/.test(c);
    if (userTint) {
      return {
        backgroundImage: `linear-gradient(0deg, ${c}, ${c}), url("/textures/wood-grain.png")`,
        backgroundSize: `auto ${h}px, auto ${h}px`,
        backgroundBlendMode: "color, multiply",
      };
    }
    return {
      backgroundImage: `url("/textures/wood-grain.png")`,
      backgroundSize: `auto ${h}px`,
      backgroundBlendMode: "multiply",
    };
  }
  if (pattern === "hearts") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}" viewBox="0 0 22 20"><path fill="${c}" d="M11 18 C4 12 1 8.5 1 5.2 1 2.5 3 1 5.2 1 7.2 1 9.2 2.2 11 4.2 12.8 2.2 14.8 1 16.8 1 19 1 21 2.5 21 5.2 21 8.5 18 12 11 18z"/></svg>`;
    return { backgroundImage: svgMotifDataUrl(svg), backgroundSize: `${tile}px ${tile}px` };
  }
  if (pattern === "clouds") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${Math.max(6, tile - 2)}" viewBox="0 0 28 18"><ellipse cx="10" cy="11" rx="7" ry="5" fill="${c}"/><ellipse cx="17" cy="10" rx="8" ry="6" fill="${c}"/><ellipse cx="14" cy="8" rx="5" ry="4" fill="${c}"/></svg>`;
    return {
      backgroundImage: svgMotifDataUrl(svg),
      backgroundSize: `${tile + 4}px ${Math.max(6, tile - 2)}px`,
    };
  }
  if (pattern === "stars") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}" viewBox="0 0 20 20"><path fill="${c}" d="M10 1.5l2.2 5.4 5.8.5-4.4 3.8 1.4 5.6L10 13.8 4.9 16.8l1.4-5.6L2 7.4l5.8-.5z"/></svg>`;
    return { backgroundImage: svgMotifDataUrl(svg), backgroundSize: `${tile}px ${tile}px` };
  }
  if (pattern === "moons") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}" viewBox="0 0 20 20"><path fill="${c}" d="M12.5 2a8 8 0 1 0 5.3 14.1A7 7 0 0 1 12.5 2z"/></svg>`;
    return { backgroundImage: svgMotifDataUrl(svg), backgroundSize: `${tile}px ${tile}px` };
  }
  // plain — sin motivo
  return { backgroundImage: "none" };
}

/** @deprecated use boardMotifStyle */
export function boardWoodPatternCss(pattern: ShelfBoardPattern, grain: string): string {
  return boardMotifStyle(pattern, grain).backgroundImage;
}

export const SHELF_SPINE_TOME_PX = 13;
/** Ancho de hueco decor en canto (logo/medalla a altura de binder). */
export const SHELF_SPINE_DECOR_PX = 72;

/** Ancho de un binder/álbum de frente en fila mixta (px). */
export const SHELF_FRONT_TOME_PX = 58;

/** Ancho de contenido de una fila (px), respetando lomo/frente por ítem. */
export function spineRowContentWidthPx(
  rowSlots: Array<ShelfSlot | null>,
  shelfFace: ShelfFaceMode = "spine",
): number {
  const visible = rowSlots.filter((s): s is ShelfSlot => s != null);
  let px = 8;
  for (const s of visible) {
    if (s.kind === "decor") px += SHELF_SPINE_DECOR_PX;
    else if (slotItemFace(s, shelfFace) === "front") px += SHELF_FRONT_TOME_PX;
    else px += SHELF_SPINE_TOME_PX;
    px += 2;
  }
  return Math.max(72, px + 16);
}

export const SHELF_BACKDROPS: Record<
  ShelfBackdropId,
  { labelKey: string; css: string; image?: string }
> = {
  cream: {
    labelKey: "shelves.backdrop_cream",
    css: "linear-gradient(180deg, #f3efe6 0%, #efe9df 100%)",
  },
  blush: {
    labelKey: "shelves.backdrop_blush",
    css: "linear-gradient(180deg, #f8ecef 0%, #f0dde3 55%, #e8d0d8 100%)",
  },
  night: {
    labelKey: "shelves.backdrop_night",
    css: "radial-gradient(ellipse at 50% 20%, #2a4030 0%, #121410 55%, #0a0c0a 100%)",
  },
  sage: {
    labelKey: "shelves.backdrop_sage",
    css: "radial-gradient(ellipse at 50% 30%, #354838 0%, #1a2218 60%, #0e120e 100%)",
  },
  sky: {
    labelKey: "shelves.backdrop_sky",
    css: "linear-gradient(180deg, #243040 0%, #121820 100%)",
  },
  stage: {
    labelKey: "shelves.backdrop_stage",
    css: "radial-gradient(ellipse at 50% 100%, #5a3060 0%, #1a1028 45%, #080610 100%)",
    image:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cdefs%3E%3CradialGradient id='g' cx='50%25' cy='80%25'%3E%3Cstop offset='0%25' stop-color='%23ff66aa55'/%3E%3Cstop offset='100%25' stop-color='%23000000'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect fill='url(%23g)' width='120' height='120'/%3E%3C/svg%3E\")",
  },
  neon: {
    labelKey: "shelves.backdrop_neon",
    css: "linear-gradient(160deg, #1a0a2e 0%, #0d1b2a 50%, #1b263b 100%)",
    image:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Cpath d='M0 40h80M40 0v80' stroke='%23ff00aa22' stroke-width='1'/%3E%3C/svg%3E\")",
  },
  starry: {
    labelKey: "shelves.backdrop_starry",
    css: "radial-gradient(ellipse at 30% 20%, #2a2a50 0%, #0a0a18 70%)",
    image:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Ccircle cx='10' cy='20' r='1' fill='white'/%3E%3Ccircle cx='40' cy='60' r='1.2' fill='%23ffe'/%3E%3Ccircle cx='80' cy='30' r='0.8' fill='white'/%3E%3Ccircle cx='70' cy='80' r='1' fill='%23cdf'/%3E%3C/svg%3E\")",
  },
  woodwall: {
    labelKey: "shelves.backdrop_woodwall",
    css: "linear-gradient(90deg, #3a2818 0%, #4a3420 50%, #3a2818 100%)",
    image:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='120'%3E%3Crect fill='%234a3420' width='40' height='120'/%3E%3Cpath d='M0 0v120M20 0v120M40 0v120' stroke='%232a180e' stroke-width='2'/%3E%3C/svg%3E\")",
  },
  purplehaze: {
    labelKey: "shelves.backdrop_purplehaze",
    css: "radial-gradient(ellipse at 50% 40%, #6b4c9a 0%, #2d1b4e 55%, #12081f 100%)",
  },
};

export const SHELF_FINISHES: Record<ShelfFinishId, { labelKey: string; wood: string; edge: string; grain: string }> = {
  oak: { labelKey: "shelves.finish_oak", wood: "#a67c52", edge: "#6b4a2e", grain: "rgba(80,50,20,0.25)" },
  walnut: { labelKey: "shelves.finish_walnut", wood: "#4a2f1c", edge: "#2a180e", grain: "rgba(0,0,0,0.35)" },
  white: { labelKey: "shelves.finish_white", wood: "#d8d0c4", edge: "#9a9288", grain: "rgba(0,0,0,0.08)" },
  lavender: { labelKey: "shelves.finish_lavender", wood: "#8a7098", edge: "#5a4868", grain: "rgba(40,20,60,0.2)" },
  mist: { labelKey: "shelves.finish_mist", wood: "#6a8494", edge: "#3a5060", grain: "rgba(0,20,40,0.2)" },
};

export type ShelfLightMeta = {
  labelKey: string;
  glow: string;
  style: "none" | "fairy" | "led" | "bulb";
  fixture?: "edison" | "round" | "lantern" | "asian";
  bulbColor?: string;
};

export const SHELF_LIGHTS: Record<ShelfLightId, ShelfLightMeta> = {
  none: { labelKey: "shelves.light_none", glow: "transparent", style: "none" },
  fairy: { labelKey: "shelves.light_fairy", glow: "rgba(255, 210, 120, 0.55)", style: "fairy", bulbColor: "#ffb020" },
  warm: { labelKey: "shelves.light_warm", glow: "rgba(255, 190, 100, 0.45)", style: "fairy", bulbColor: "#ffc060" },
  cool: { labelKey: "shelves.light_cool", glow: "rgba(140, 190, 255, 0.4)", style: "fairy", bulbColor: "#a0c8ff" },
  led_strip: { labelKey: "shelves.light_led_strip", glow: "rgba(120, 220, 255, 0.5)", style: "led", bulbColor: "#7ef" },
  led_rgb: { labelKey: "shelves.light_led_rgb", glow: "rgba(255, 80, 200, 0.4)", style: "led", bulbColor: "#f0c" },
  bulb_edison: {
    labelKey: "shelves.light_bulb_edison",
    glow: "rgba(255, 180, 80, 0.55)",
    style: "bulb",
    fixture: "edison",
    bulbColor: "#ffb040",
  },
  bulb_round: {
    labelKey: "shelves.light_bulb_round",
    glow: "rgba(255, 240, 200, 0.5)",
    style: "bulb",
    fixture: "round",
    bulbColor: "#fff5d0",
  },
  bulb_lantern: {
    labelKey: "shelves.light_bulb_lantern",
    glow: "rgba(255, 140, 60, 0.5)",
    style: "bulb",
    fixture: "lantern",
    bulbColor: "#ff9030",
  },
  bulb_asian: {
    labelKey: "shelves.light_bulb_asian",
    glow: "rgba(255, 60, 60, 0.5)",
    style: "bulb",
    fixture: "asian",
    bulbColor: "#ff3a3a",
  },
};

/** Presets de color para personalizar bombillas / brillo. */
export const SHELF_LIGHT_COLOR_PRESETS = [
  "#ffb020",
  "#ffc060",
  "#fff5d0",
  "#a0c8ff",
  "#7ef0ff",
  "#ff4fd8",
  "#ff3a3a",
  "#ff9030",
  "#98fb98",
  "#c05aff",
];

export const SHELF_GROUP_LOGOS: Array<{ id: string; path: string; label: string }> = [
  { id: "straykids", path: "/groups/straykids-logo.png?v=sharp1", label: "Stray Kids" },
  { id: "bts", path: "/groups/bts-logo.png?v=sharp1", label: "BTS" },
  { id: "blackpink", path: "/groups/blackpink-logo.png?v=sharp1", label: "BlackPink" },
];

/** SKZOO / peluches: cute (regular), evil, cuerpo entero. */
export type ShelfSkzooPoseKind = "cute" | "evil" | "full";

export const SHELF_SKZOO_POSES: Partial<
  Record<ShelfDecorFamily, { cute: string; evil: string; full: string }>
> = {
  skzoo: {
    cute: "/zootopia/stray-kids/regular/wolfchan.png",
    evil: "/zootopia/stray-kids/evil/wolfchan.png",
    full: "/zootopia/stray-kids/full/wolfchan.png",
  },
  plush: {
    cute: "/zootopia/stray-kids/regular/jiniret.png",
    evil: "/zootopia/stray-kids/evil/jiniret.png",
    full: "/zootopia/stray-kids/full/jiniret.png",
  },
  plush_bunny: {
    cute: "/zootopia/stray-kids/regular/leebit.png",
    evil: "/zootopia/stray-kids/evil/leebit.png",
    full: "/zootopia/stray-kids/full/leebit.png",
  },
  plush_chick: {
    cute: "/zootopia/stray-kids/regular/bbokari.png",
    evil: "/zootopia/stray-kids/evil/bbokari.png",
    full: "/zootopia/stray-kids/full/bbokari.png",
  },
  plush_fox: {
    cute: "/zootopia/stray-kids/regular/foxi.ny.png",
    evil: "/zootopia/stray-kids/evil/foxi.ny.png",
    full: "/zootopia/stray-kids/full/foxi.ny.png",
  },
  plush_puppy: {
    cute: "/zootopia/stray-kids/regular/puppym.png",
    evil: "/zootopia/stray-kids/evil/puppym.png",
    full: "/zootopia/stray-kids/full/puppym.png",
  },
  plush_wolf: {
    cute: "/zootopia/stray-kids/regular/wolfchan.png",
    evil: "/zootopia/stray-kids/evil/wolfchan.png",
    full: "/zootopia/stray-kids/full/wolfchan.png",
  },
  plush_pig: {
    cute: "/zootopia/stray-kids/regular/dwaekki.png",
    evil: "/zootopia/stray-kids/evil/dwaekki.png",
    full: "/zootopia/stray-kids/full/dwaekki.png",
  },
  plush_quokka: {
    cute: "/zootopia/stray-kids/regular/hanquokka.png",
    evil: "/zootopia/stray-kids/evil/hanquokka.png",
    full: "/zootopia/stray-kids/full/hanquokka.png",
  },
  plush_hamster: {
    cute: "/zootopia/stray-kids/regular/jiniret.png",
    evil: "/zootopia/stray-kids/evil/jiniret.png",
    full: "/zootopia/stray-kids/full/jiniret.png",
  },
};

/** @deprecated use SHELF_SKZOO_POSES */
export const SHELF_SKZOO_PLUSH: Partial<Record<ShelfDecorFamily, string>> = Object.fromEntries(
  Object.entries(SHELF_SKZOO_POSES).map(([k, v]) => [k, v.cute]),
) as Partial<Record<ShelfDecorFamily, string>>;

export function isSkzooFamily(family: ShelfDecorFamily): boolean {
  return Boolean(SHELF_SKZOO_POSES[family]);
}

export function skzooPlushSrc(family: ShelfDecorFamily, asset?: string | null): string | null {
  if (asset && asset.includes("/zootopia/")) return asset;
  return SHELF_SKZOO_POSES[family]?.cute || null;
}

const ANIMAL_COLORS = ["#f0c8a0", "#c8a0f0", "#a0f0c8", "#f0a0c8"];

export const SHELF_DECOR_COLORS: Record<ShelfDecorFamily, string[]> = {
  terrarium: ["#3d8b5a", "#2a6a9a", "#b85a2a", "#8a4aaa"],
  candle: ["#f5e6c8", "#e8b0c8", "#c8e0f5", "#ffe0a0"],
  vase: ["#e8a0b8", "#a0c8e8", "#c8e8a0", "#e8c0a0"],
  lava: ["#4a90d9", "#d94a90", "#4ad9a0", "#d9a04a"],
  plush: ANIMAL_COLORS,
  frame: ["#c9a227", "#a0a0a0", "#c07040", "#7090c0"],
  crystal: ["#b8e0ff", "#ffb8e0", "#b8ffd0", "#ffe0b8"],
  lightstick: ["#ff4fd8", "#4fd8ff", "#ffe04f", "#a04fff"],
  pcstack: ["#f4ebf8", "#ffe8f0", "#e8f4ff", "#f0ffe8"],
  mic: ["#c0c0c8", "#e8c060", "#808890", "#d0a0ff"],
  starbadge: ["#ffd700", "#ff69b4", "#7ec8ff", "#98fb98"],
  skzoo: ["#ffb6c1", "#87ceeb", "#98d8a0", "#dda0dd"],
  albumstand: ["#5a4030", "#3a3a4a", "#6a3040", "#2a4a3a"],
  heartballoon: ["#ff5a8a", "#ff8a5a", "#c05aff", "#5ac8ff"],
  plush_bunny: ["#fff0f5", "#e8d0ff", "#d0f0ff", "#ffe0c8"],
  plush_chick: ["#ffe566", "#ffd0a0", "#fff0a0", "#ffc0e0"],
  plush_fox: ["#ff8a40", "#e07030", "#ffb080", "#c85820"],
  plush_puppy: ["#e8c8a0", "#c8a878", "#f0e0c8", "#a88868"],
  plush_wolf: ["#a0a8b8", "#788098", "#c0c8d8", "#586878"],
  plush_pig: ["#ffb0c8", "#ff90b0", "#ffd0e0", "#f080a0"],
  plush_quokka: ["#e8b888", "#d0a070", "#f0d0a8", "#c89060"],
  plush_hamster: ["#f0d0a0", "#e0b880", "#fff0d0", "#d0a060"],
  grouplogo: ["#ffffff", "#ffd700", "#ff69b4", "#7ec8ff", "#ff3a3a", "#4fd8ff", "#98fb98", "#c05aff"],
  membermedal: [
    "#c9a227",
    "#e8e8e8",
    "#b87333",
    "#9bb7d4",
    "#ff4fd8",
    "#ff3a3a",
    "#4fd8ff",
    "#98fb98",
    "#c05aff",
    "#ff9030",
    "#111111",
    "#ffffff",
    "#7b68ee",
    "#00c853",
    "#ff1744",
    "#00bcd4",
  ],
};

export const SHELF_DECORS: Array<{
  id: ShelfDecorFamily;
  labelKey: string;
  kpop?: boolean;
  needsAsset?: "grouplogo" | "membermedal";
}> = [
  { id: "terrarium", labelKey: "shelves.decor_terrarium" },
  { id: "candle", labelKey: "shelves.decor_candle" },
  { id: "vase", labelKey: "shelves.decor_vase" },
  { id: "lava", labelKey: "shelves.decor_lava" },
  { id: "plush", labelKey: "shelves.decor_plush" },
  { id: "frame", labelKey: "shelves.decor_frame" },
  { id: "crystal", labelKey: "shelves.decor_crystal" },
  { id: "lightstick", labelKey: "shelves.decor_lightstick", kpop: true },
  { id: "pcstack", labelKey: "shelves.decor_pcstack", kpop: true },
  { id: "mic", labelKey: "shelves.decor_mic", kpop: true },
  { id: "starbadge", labelKey: "shelves.decor_starbadge", kpop: true },
  { id: "skzoo", labelKey: "shelves.decor_skzoo", kpop: true },
  { id: "albumstand", labelKey: "shelves.decor_albumstand", kpop: true },
  { id: "heartballoon", labelKey: "shelves.decor_heartballoon", kpop: true },
  { id: "plush_bunny", labelKey: "shelves.decor_plush_bunny", kpop: true },
  { id: "plush_chick", labelKey: "shelves.decor_plush_chick", kpop: true },
  { id: "plush_fox", labelKey: "shelves.decor_plush_fox", kpop: true },
  { id: "plush_puppy", labelKey: "shelves.decor_plush_puppy", kpop: true },
  { id: "plush_wolf", labelKey: "shelves.decor_plush_wolf", kpop: true },
  { id: "plush_pig", labelKey: "shelves.decor_plush_pig", kpop: true },
  { id: "plush_quokka", labelKey: "shelves.decor_plush_quokka", kpop: true },
  { id: "plush_hamster", labelKey: "shelves.decor_plush_hamster", kpop: true },
  { id: "grouplogo", labelKey: "shelves.decor_grouplogo", kpop: true, needsAsset: "grouplogo" },
  { id: "membermedal", labelKey: "shelves.decor_membermedal", kpop: true, needsAsset: "membermedal" },
];

export type ShelfDecorGroupId = "home" | "kpop" | "plush" | "brand";

export const SHELF_DECOR_GROUPS: Array<{
  id: ShelfDecorGroupId;
  labelKey: string;
  ids: ShelfDecorFamily[];
}> = [
  {
    id: "home",
    labelKey: "shelves.decor_group_home",
    ids: ["terrarium", "candle", "vase", "lava", "frame", "crystal"],
  },
  {
    id: "kpop",
    labelKey: "shelves.decor_group_kpop",
    ids: ["lightstick", "pcstack", "mic", "starbadge", "albumstand", "heartballoon"],
  },
  {
    id: "plush",
    labelKey: "shelves.decor_group_plush",
    ids: [
      "plush_wolf",
      "plush_bunny",
      "plush_pig",
      "plush_hamster",
      "plush_quokka",
      "plush_chick",
      "plush_puppy",
      "plush_fox",
    ],
  },
  {
    id: "brand",
    labelKey: "shelves.decor_group_brand",
    ids: ["grouplogo", "membermedal"],
  },
];

/** @deprecated */
export type ShelfDecorId = ShelfDecorFamily;
export type ShelfOrnamentId = ShelfDecorFamily;
export const SHELF_ORNAMENTS = SHELF_DECORS;

export function decorAccent(family: ShelfDecorFamily, color: ShelfDecorColor = 0): string {
  const list = SHELF_DECOR_COLORS[family] || ["#ccc"];
  return list[color % list.length] || list[0]!;
}

function isDecorFamily(v: unknown): v is ShelfDecorFamily {
  return SHELF_DECORS.some((d) => d.id === v);
}

function asColor(v: unknown): ShelfDecorColor {
  const n = Math.floor(Number(v));
  if (Number.isFinite(n) && n >= 0 && n <= 31) return n;
  return 0;
}

function asHexColor(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s) || /^#[0-9a-fA-F]{3}$/.test(s)) return s;
  return null;
}

function hexToRgba(hex: string, alpha: number): string {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return `rgba(255,180,80,${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

export function resolveLightPaint(layout: Pick<ShelfLayout, "light" | "lightColor">): {
  bulb: string;
  glow: string;
  meta: ShelfLightMeta;
} {
  const meta = SHELF_LIGHTS[layout.light] || SHELF_LIGHTS.none;
  const bulb = layout.lightColor || meta.bulbColor || "#ffb020";
  const glow = layout.lightColor ? hexToRgba(layout.lightColor, 0.55) : meta.glow;
  return { bulb, glow, meta };
}

function migrateLegacySlots(o: Record<string, unknown>): Array<ShelfSlot | null> {
  const slots = emptyShelfSlots();
  let i = 0;
  const itemIds = Array.isArray(o.itemIds) ? o.itemIds.map(String).filter(Boolean) : [];
  for (const id of itemIds) {
    if (i >= SHELF_SLOT_COUNT) break;
    slots[i++] = { kind: "item", itemId: id };
  }
  const ornaments = Array.isArray(o.ornaments) ? o.ornaments : [];
  for (const raw of ornaments) {
    if (i >= SHELF_SLOT_COUNT) break;
    if (isDecorFamily(raw)) slots[i++] = { kind: "decor", decorId: raw, color: 0 };
  }
  return slots;
}

export function normalizeShelfLayout(raw: unknown): ShelfLayout {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const faceMode = o.faceMode === "spine" ? "spine" : "front";
  const backdrop = (Object.keys(SHELF_BACKDROPS) as ShelfBackdropId[]).includes(o.backdrop as ShelfBackdropId)
    ? (o.backdrop as ShelfBackdropId)
    : DEFAULT_SHELF_LAYOUT.backdrop;
  const finish = (["oak", "walnut", "white", "lavender", "mist"] as ShelfFinishId[]).includes(
    o.finish as ShelfFinishId,
  )
    ? (o.finish as ShelfFinishId)
    : DEFAULT_SHELF_LAYOUT.finish;
  const light = (Object.keys(SHELF_LIGHTS) as ShelfLightId[]).includes(o.light as ShelfLightId)
    ? (o.light as ShelfLightId)
    : DEFAULT_SHELF_LAYOUT.light;
  const lightPlacement: ShelfLightPlacement = o.lightPlacement === "bottom" ? "bottom" : "top";
  const lightColor = asHexColor(o.lightColor);
  const backdropImage =
    typeof o.backdropImage === "string" && o.backdropImage.trim() ? o.backdropImage.trim() : null;

  const boardLabels = emptyBoardLabels();
  if (Array.isArray(o.boardLabels)) {
    for (let i = 0; i < SHELF_ROWS; i++) {
      boardLabels[i] = String(o.boardLabels[i] ?? "").slice(0, 48);
    }
  }

  let slots: Array<ShelfSlot | null>;
  if (Array.isArray(o.slots)) {
    slots = emptyShelfSlots();
    for (let i = 0; i < SHELF_SLOT_COUNT; i++) {
      const s = o.slots[i];
      if (!s || typeof s !== "object") {
        slots[i] = null;
        continue;
      }
      const rec = s as Record<string, unknown>;
      if (rec.kind === "item" && rec.itemId) {
        const face = rec.face === "spine" || rec.face === "front" ? rec.face : undefined;
        slots[i] = { kind: "item", itemId: String(rec.itemId), ...(face ? { face } : {}) };
      } else if (rec.kind === "decor" && isDecorFamily(rec.decorId)) {
        const asset =
          typeof rec.asset === "string" && rec.asset.trim() ? rec.asset.trim() : null;
        slots[i] = { kind: "decor", decorId: rec.decorId, color: asColor(rec.color), asset };
      } else {
        slots[i] = null;
      }
    }
  } else {
    slots = migrateLegacySlots(o);
  }

  const contentAlign: ShelfContentAlign =
    o.contentAlign === "left" || o.contentAlign === "right" || o.contentAlign === "center"
      ? o.contentAlign
      : DEFAULT_SHELF_LAYOUT.contentAlign;
  const boardShape: ShelfBoardShape = o.boardShape === "rounded" ? "rounded" : "square";
  const boardThickness: ShelfBoardThickness =
    o.boardThickness === "thin" || o.boardThickness === "thick" ? o.boardThickness : "medium";
  const boardPattern: ShelfBoardPattern = SHELF_BOARD_PATTERNS.some((p) => p.id === o.boardPattern)
    ? (o.boardPattern as ShelfBoardPattern)
    : "plain";
  const boardColor = asHexColor(o.boardColor);
  const motifColor = asHexColor(o.motifColor);
  const boardLabelAlign: ShelfContentAlign =
    o.boardLabelAlign === "center" || o.boardLabelAlign === "right" ? o.boardLabelAlign : "left";
  const boardLabelColor = asHexColor(o.boardLabelColor) || DEFAULT_SHELF_LAYOUT.boardLabelColor;
  const boardLabelFont: ShelfBoardFont =
    o.boardLabelFont === "serif" ||
    o.boardLabelFont === "display" ||
    o.boardLabelFont === "mono" ||
    o.boardLabelFont === "rounded"
      ? o.boardLabelFont
      : "sans";
  const boardLabelSize: ShelfBoardLabelSize =
    o.boardLabelSize === "sm" ||
    o.boardLabelSize === "lg" ||
    o.boardLabelSize === "fill"
      ? o.boardLabelSize
      : "md";

  return {
    faceMode,
    backdrop,
    backdropImage,
    finish,
    light,
    lightPlacement,
    lightColor,
    contentAlign,
    boardShape,
    boardThickness,
    boardPattern,
    boardColor,
    motifColor,
    boardLabels,
    boardLabelAlign,
    boardLabelColor,
    boardLabelFont,
    boardLabelSize,
    slots,
  };
}

export function autoFillSlotsFromItems(
  itemIds: string[],
  opts?: { seedDecors?: boolean },
): Array<ShelfSlot | null> {
  const slots = emptyShelfSlots();
  let i = 0;
  const decorCycle: ShelfDecorFamily[] = ["lightstick", "plush_quokka", "skzoo", "plush_bunny"];
  for (const id of itemIds) {
    if (i >= SHELF_SLOT_COUNT) break;
    if (opts?.seedDecors && (i === 3 || i === 8 || i === 14)) {
      const fam = decorCycle[i % decorCycle.length]!;
      slots[i++] = { kind: "decor", decorId: fam, color: (i % 4) as ShelfDecorColor };
    }
    if (i >= SHELF_SLOT_COUNT) break;
    slots[i++] = { kind: "item", itemId: id };
  }
  if (opts?.seedDecors && itemIds.length > 0) {
    const emptyIdx = slots.findIndex((s) => s === null);
    if (emptyIdx >= 0) {
      slots[emptyIdx] = {
        kind: "decor",
        decorId: "grouplogo",
        color: 0,
        asset: SHELF_GROUP_LOGOS[0]?.path || null,
      };
    }
  }
  return slots;
}

export function slotsItemIds(slots: Array<ShelfSlot | null>): string[] {
  return slots.filter((s): s is Extract<ShelfSlot, { kind: "item" }> => s?.kind === "item").map((s) => s.itemId);
}

export function packSlotsPerRow(slots: Array<ShelfSlot | null>): Array<ShelfSlot | null> {
  const out = emptyShelfSlots();
  for (let row = 0; row < SHELF_ROWS; row++) {
    const rowItems: ShelfSlot[] = [];
    for (let col = 0; col < SHELF_COLS; col++) {
      const s = slots[row * SHELF_COLS + col];
      if (s) rowItems.push(s);
    }
    for (let col = 0; col < rowItems.length && col < SHELF_COLS; col++) {
      out[row * SHELF_COLS + col] = rowItems[col]!;
    }
  }
  return out;
}

export function countFilledInRow(slots: Array<ShelfSlot | null>, row: number): number {
  let n = 0;
  for (let col = 0; col < SHELF_COLS; col++) {
    if (slots[row * SHELF_COLS + col]) n++;
  }
  return n;
}

export function defaultShelfTitle(kind: ShelfKind, index: number, t: (k: string) => string): string {
  const base = kind === "binders" ? t("shelves.kind_binders") : t("shelves.kind_albums");
  return index <= 0 ? base : `${base} ${index + 1}`;
}

export function backdropStyle(layout: ShelfLayout): Record<string, string | undefined> {
  const preset = SHELF_BACKDROPS[layout.backdrop];
  if (layout.backdropImage) {
    return {
      backgroundColor: "#121212",
      backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.35), rgba(0,0,0,0.55)), url(${JSON.stringify(layout.backdropImage)})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }
  const layers = [preset.css];
  if (preset.image) layers.unshift(preset.image);
  return {
    backgroundImage: layers.join(", "),
    backgroundSize: preset.image ? "auto, cover" : undefined,
  };
}

export function memberMedalLabel(path: string): string {
  const parts = path.split("/").filter(Boolean);
  const file = (parts[parts.length - 1] || "").replace(/\.[a-z0-9]+$/i, "");
  const group = memberMedalGroupId(path);
  const nice = file.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  if (group) {
    return `${nice} (${memberMedalGroupLabel(group)})`;
  }
  return nice;
}

const MEMBER_FILE_RE = /\.(png|jpe?g|webp|gif|svg)$/i;

/** True if path is `/members/<group>/<file>` (not a loose file under /members/). */
export function isMemberMedalPath(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  const gi = parts.indexOf("members");
  if (gi < 0) return false;
  const group = parts[gi + 1];
  const file = parts[gi + 2];
  if (!group || !file) return false;
  if (MEMBER_FILE_RE.test(group)) return false;
  return MEMBER_FILE_RE.test(file) || file.includes(".");
}

/** Group folder id from `/members/<group>/file.ext`. */
export function memberMedalGroupId(path: string): string {
  if (!isMemberMedalPath(path)) return "";
  const parts = path.split("/").filter(Boolean);
  const gi = parts.indexOf("members");
  return parts[gi + 1] || "";
}

export function memberMedalGroupLabel(groupId: string): string {
  if (!groupId || MEMBER_FILE_RE.test(groupId)) return "";
  return groupId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Logo del grupo para el desplegable (no foto de miembro). */
const MEMBER_GROUP_LOGO: Record<string, string> = {
  "stray-kids": "/groups/straykids-logo.png?v=sharp1",
  straykids: "/groups/straykids-logo.png?v=sharp1",
  bts: "/groups/bts-logo.png?v=sharp1",
  "black-pink": "/groups/blackpink-logo.png?v=sharp1",
  blackpink: "/groups/blackpink-logo.png?v=sharp1",
};

export function memberMedalGroupLogo(groupId: string): string | null {
  if (!groupId) return null;
  const key = groupId.toLowerCase();
  if (MEMBER_GROUP_LOGO[key]) return MEMBER_GROUP_LOGO[key];
  const compact = key.replace(/-/g, "");
  if (MEMBER_GROUP_LOGO[compact]) return MEMBER_GROUP_LOGO[compact];
  const fromCatalog = SHELF_GROUP_LOGOS.find(
    (g) => g.id === key || g.id === compact || g.label.toLowerCase().replace(/\s+/g, "-") === key,
  );
  return fromCatalog?.path || null;
}

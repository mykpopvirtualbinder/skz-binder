"use client";

import type { CSSProperties, ReactNode } from "react";

type Variant = "card" | "modal" | "slot";
/** `iso` = cartel premium negro/oro (wrapped); `standard` = pergamino oeste (binder/merch). */
type Tone = "standard" | "iso";

type Props = {
  children: ReactNode;
  name?: string;
  variant?: Variant;
  tone?: Tone;
  /** Si true, pinta el nombre sobre el cartel (plantillas antiguas). Las nuevas ya traen el texto. */
  showName?: boolean;
  style?: CSSProperties;
};

export const WANTED_ASSETS = {
  standard: "/wanted.png",
  iso: "/wanted-iso.png",
} as const;

/** Hueco de la PC medido sobre las plantillas 716×1024. */
export const WANTED_SLOT = {
  standard: { top: 0.2842, width: 0.3492, height: 0.3623 },
  iso: { top: 0.2764, width: 0.3687, height: 0.3789 },
} as const;

/** Cartel WANTED — mismo hueco que binder/merch (standard) o premium ISO (wrapped). */
export default function WesternWantedFrame({
  children,
  name = "WANTED",
  variant = "card",
  tone = "standard",
  showName = false,
  style,
}: Props) {
  const compact = variant === "card" || variant === "slot";
  const slot = WANTED_SLOT[tone];
  const len = name?.length ?? 0;
  const fontSize = compact
    ? len > 12
      ? "7px"
      : "9px"
    : len > 12
      ? "22px"
      : "28px";

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        backgroundImage: `url("${WANTED_ASSETS[tone]}")`,
        backgroundSize: "100% 100%",
        backgroundPosition: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: `${slot.top * 100}%`,
          left: "50%",
          transform: "translateX(-50%)",
          width: `${slot.width * 100}%`,
          height: `${slot.height * 100}%`,
          overflow: "hidden",
          boxShadow: "inset 0 0 12px rgba(0,0,0,0.45)",
        }}
      >
        {children}
      </div>
      {showName ? (
        <div
          className="tan-font"
          style={{
            position: "absolute",
            top: "65.2%",
            width: "88%",
            height: "10%",
            color: tone === "iso" ? "#e8c76a" : "#1a1208",
            fontWeight: 950,
            textAlign: "center",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textTransform: "uppercase",
            lineHeight: 1,
            fontSize,
            letterSpacing: compact ? "0px" : "-0.5px",
            pointerEvents: "none",
          }}
        >
          {(name || "WANTED").slice(0, 48)}
        </div>
      ) : null}
    </div>
  );
}

export async function loadImageCors(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Dibuja el cartel Wanted con la photocard en el hueco. */
export async function drawWantedPosterOnCanvas(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    photoUrl: string;
    name?: string;
    tone?: Tone;
    showName?: boolean;
  },
) {
  const tone: Tone = opts.tone === "iso" ? "iso" : "standard";
  const slot = WANTED_SLOT[tone];
  const frame = await loadImageCors(WANTED_ASSETS[tone]);
  if (frame) ctx.drawImage(frame, opts.x, opts.y, opts.w, opts.h);

  const photo = await loadImageCors(opts.photoUrl);
  if (photo) {
    const slotW = opts.w * slot.width;
    const slotH = opts.h * slot.height;
    const slotX = opts.x + (opts.w - slotW) / 2;
    const slotY = opts.y + opts.h * slot.top;
    ctx.save();
    ctx.beginPath();
    ctx.rect(slotX, slotY, slotW, slotH);
    ctx.clip();
    const scale = Math.max(slotW / photo.width, slotH / photo.height);
    const dw = photo.width * scale;
    const dh = photo.height * scale;
    ctx.drawImage(photo, slotX + (slotW - dw) / 2, slotY + (slotH - dh) / 2, dw, dh);
    ctx.restore();
  }

  if (opts.showName) {
    const label = (opts.name || "WANTED").slice(0, 48).toUpperCase();
    if (label) {
      ctx.fillStyle = tone === "iso" ? "#e8c76a" : "#1a1208";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const size = Math.max(14, Math.floor(opts.w * (label.length > 12 ? 0.045 : 0.055)));
      ctx.font = `950 ${size}px "TanTangkiwood", system-ui, sans-serif`;
      ctx.fillText(label, opts.x + opts.w / 2, opts.y + opts.h * 0.702);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }
  }
}

/** Pie de marca para shares sociales. */
export async function drawBrandFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts?: { light?: boolean },
) {
  const logo = await loadImageCors("/icons/icon-192.png");
  const y = height - 56;
  const logoSize = 36;
  if (logo) {
    ctx.drawImage(logo, 48, y - logoSize / 2 - 4, logoSize, logoSize);
  }
  ctx.fillStyle = opts?.light ? "rgba(26,18,8,0.75)" : "rgba(255,255,255,0.85)";
  ctx.font = "800 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("mykpopbinder.com", 48 + logoSize + 14, y + 6);
}

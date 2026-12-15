"use client";

import type { CSSProperties, ReactNode } from "react";

type Variant = "card" | "modal" | "slot";
/** `iso` = cartel premium (dorado) para anuario/wrapped; `standard` = wishlist binder/merch. */
type Tone = "standard" | "iso";

type Props = {
  children: ReactNode;
  name?: string;
  variant?: Variant;
  tone?: Tone;
  style?: CSSProperties;
};

/** Cartel WANTED (`/wanted.png`) — mismo hueco que binder/merch. */
export default function WesternWantedFrame({
  children,
  name = "WANTED",
  variant = "card",
  tone = "standard",
  style,
}: Props) {
  const compact = variant === "card" || variant === "slot";
  const premium = tone === "iso";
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
        borderRadius: premium ? 10 : 0,
        padding: premium ? 3 : 0,
        background: premium
          ? "linear-gradient(145deg, #f8e7a8 0%, #c9a227 35%, #8a6a12 70%, #f0d878 100%)"
          : "transparent",
        boxShadow: premium
          ? "0 0 0 1px rgba(255, 220, 120, 0.55), 0 12px 36px rgba(120, 80, 10, 0.45)"
          : undefined,
        ...style,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          backgroundImage: 'url("/wanted.png")',
          backgroundSize: "100% 100%",
          backgroundPosition: "center",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          overflow: "hidden",
          borderRadius: premium ? 7 : 0,
          filter: premium ? "sepia(0.18) saturate(1.15) contrast(1.04)" : undefined,
        }}
      >
        {premium ? (
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background:
                "radial-gradient(ellipse at 50% 28%, rgba(255, 215, 120, 0.22) 0%, transparent 55%), linear-gradient(180deg, rgba(255, 220, 140, 0.12) 0%, transparent 40%)",
              mixBlendMode: "soft-light",
              zIndex: 1,
            }}
          />
        ) : null}

        {premium ? (
          <div
            style={{
              position: "absolute",
              top: "7.5%",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 3,
              padding: compact ? "2px 8px" : "4px 14px",
              borderRadius: 999,
              fontWeight: 950,
              fontSize: compact ? 8 : 12,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#3a2a08",
              background: "linear-gradient(180deg, #fff1c2 0%, #e0b84a 55%, #b8891a 100%)",
              border: "1px solid rgba(90, 60, 10, 0.35)",
              boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
              whiteSpace: "nowrap",
              pointerEvents: "none",
            }}
          >
            ★ ISO ★
          </div>
        ) : null}

        <div
          style={{
            position: "absolute",
            top: "26.5%",
            left: "50%",
            transform: "translateX(-50%)",
            width: "41.4%",
            height: "38.2%",
            overflow: "hidden",
            zIndex: 2,
            boxShadow: premium
              ? "inset 0 0 0 2px rgba(232, 190, 70, 0.95), inset 0 0 14px rgba(0,0,0,0.5), 0 0 16px rgba(232, 190, 70, 0.45)"
              : "inset 0 0 12px rgba(0,0,0,0.45)",
          }}
        >
          {children}
        </div>
        <div
          className="tan-font"
          style={{
            position: "absolute",
            top: "65.2%",
            width: "88%",
            height: "10%",
            zIndex: 2,
            color: premium ? "#5c3d08" : "#1a1208",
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
            textShadow: premium ? "0 0 10px rgba(255, 210, 100, 0.55)" : undefined,
          }}
        >
          {(name || "WANTED").slice(0, 48)}
        </div>
      </div>
    </div>
  );
}

/** Geometría del hueco de la PC sobre wanted.png (porcentajes 0–1). */
export const WANTED_SLOT = {
  top: 0.265,
  width: 0.414,
  height: 0.382,
  nameTop: 0.652,
} as const;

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
  },
) {
  const premium = opts.tone === "iso";
  const pad = premium ? Math.max(4, Math.floor(opts.w * 0.012)) : 0;
  const innerX = opts.x + pad;
  const innerY = opts.y + pad;
  const innerW = opts.w - pad * 2;
  const innerH = opts.h - pad * 2;

  if (premium) {
    const grad = ctx.createLinearGradient(opts.x, opts.y, opts.x + opts.w, opts.y + opts.h);
    grad.addColorStop(0, "#f8e7a8");
    grad.addColorStop(0.35, "#c9a227");
    grad.addColorStop(0.7, "#8a6a12");
    grad.addColorStop(1, "#f0d878");
    ctx.fillStyle = grad;
    roundRectPath(ctx, opts.x, opts.y, opts.w, opts.h, 12);
    ctx.fill();
  }

  const frame = await loadImageCors("/wanted.png");
  if (frame) {
    ctx.save();
    if (premium) {
      roundRectPath(ctx, innerX, innerY, innerW, innerH, 8);
      ctx.clip();
    }
    ctx.drawImage(frame, innerX, innerY, innerW, innerH);
    if (premium) {
      // velo dorado suave
      const wash = ctx.createRadialGradient(
        innerX + innerW / 2,
        innerY + innerH * 0.28,
        10,
        innerX + innerW / 2,
        innerY + innerH * 0.28,
        innerH * 0.55,
      );
      wash.addColorStop(0, "rgba(255, 215, 120, 0.28)");
      wash.addColorStop(1, "rgba(255, 215, 120, 0)");
      ctx.fillStyle = wash;
      ctx.fillRect(innerX, innerY, innerW, innerH);
    }
    ctx.restore();
  }

  const photo = await loadImageCors(opts.photoUrl);
  if (photo) {
    const slotW = innerW * WANTED_SLOT.width;
    const slotH = innerH * WANTED_SLOT.height;
    const slotX = innerX + (innerW - slotW) / 2;
    const slotY = innerY + innerH * WANTED_SLOT.top;
    ctx.save();
    ctx.beginPath();
    ctx.rect(slotX, slotY, slotW, slotH);
    ctx.clip();
    const scale = Math.max(slotW / photo.width, slotH / photo.height);
    const dw = photo.width * scale;
    const dh = photo.height * scale;
    ctx.drawImage(photo, slotX + (slotW - dw) / 2, slotY + (slotH - dh) / 2, dw, dh);
    ctx.restore();

    if (premium) {
      ctx.strokeStyle = "rgba(232, 190, 70, 0.95)";
      ctx.lineWidth = Math.max(2, opts.w * 0.006);
      ctx.strokeRect(slotX, slotY, slotW, slotH);
    }
  }

  if (premium) {
    const badgeW = Math.min(innerW * 0.42, 180);
    const badgeH = Math.max(22, innerH * 0.045);
    const badgeX = innerX + (innerW - badgeW) / 2;
    const badgeY = innerY + innerH * 0.072;
    const bg = ctx.createLinearGradient(badgeX, badgeY, badgeX, badgeY + badgeH);
    bg.addColorStop(0, "#fff1c2");
    bg.addColorStop(0.55, "#e0b84a");
    bg.addColorStop(1, "#b8891a");
    ctx.fillStyle = bg;
    roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 60, 10, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#3a2a08";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `950 ${Math.max(11, Math.floor(badgeH * 0.55))}px system-ui, sans-serif`;
    ctx.fillText("★ ISO ★", badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);
  }

  const label = (opts.name || "WANTED").slice(0, 48).toUpperCase();
  if (label) {
    ctx.fillStyle = premium ? "#5c3d08" : "#1a1208";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const size = Math.max(14, Math.floor(innerW * (label.length > 12 ? 0.045 : 0.055)));
    ctx.font = `950 ${size}px "TanTangkiwood", system-ui, sans-serif`;
    ctx.fillText(label, innerX + innerW / 2, innerY + innerH * WANTED_SLOT.nameTop + innerH * 0.05);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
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

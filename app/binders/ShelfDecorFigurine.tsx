"use client";

import { useId, type CSSProperties } from "react";
import {
  decorAccent,
  skzooPlushSrc,
  type ShelfDecorColor,
  type ShelfDecorFamily,
} from "@/lib/shelf-layout";

/** Miniatura 3D CSS de adorno (ocupa 1 slot). Mismo tamaño canto/frente. */
export default function ShelfDecorFigurine({
  decorId,
  color = 0,
  title,
  compact,
  asset,
}: {
  decorId: ShelfDecorFamily;
  color?: ShelfDecorColor;
  title?: string;
  compact?: boolean;
  asset?: string | null;
}) {
  const accent = decorAccent(decorId, color);
  // Never shrink for spine — decorations keep front footprint.
  const scale = compact ? 0.92 : 1;
  const skzooSrc = skzooPlushSrc(decorId, asset);

  return (
    <div
      title={title || decorId}
      className="mkb-shelf-decor"
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        perspective: 400,
        transformStyle: "preserve-3d",
        transform: `scale(${scale})`,
      }}
    >
      {skzooSrc ? <SkzooPlushFigure src={skzooSrc} accent={accent} /> : null}
      {!skzooSrc && decorId === "terrarium" ? <Terrarium accent={accent} /> : null}
      {!skzooSrc && decorId === "candle" ? <Candle accent={accent} /> : null}
      {!skzooSrc && decorId === "vase" ? <Vase accent={accent} /> : null}
      {!skzooSrc && decorId === "lava" ? <LavaLamp accent={accent} /> : null}
      {!skzooSrc && decorId === "frame" ? <GoldFrame accent={accent} /> : null}
      {!skzooSrc && decorId === "crystal" ? <Crystal accent={accent} /> : null}
      {!skzooSrc && decorId === "lightstick" ? <Lightstick accent={accent} /> : null}
      {!skzooSrc && decorId === "pcstack" ? <PcStack accent={accent} /> : null}
      {!skzooSrc && decorId === "mic" ? <Mic accent={accent} /> : null}
      {!skzooSrc && decorId === "starbadge" ? <StarBadge accent={accent} /> : null}
      {!skzooSrc && decorId === "albumstand" ? <AlbumStand accent={accent} /> : null}
      {!skzooSrc && decorId === "heartballoon" ? <HeartBalloon accent={accent} /> : null}
      {decorId === "grouplogo" ? <GroupLogo accent={accent} asset={asset} /> : null}
      {decorId === "membermedal" ? <MemberMedal accent={accent} asset={asset} /> : null}
    </div>
  );
}

/** SKZOO real — sin tinte de acento (el glow de color deformaba grises como Wolf Chan). */
function SkzooPlushFigure({ src }: { src: string; accent?: string }) {
  return (
    <div
      style={{
        position: "relative",
        width: 44,
        height: 58,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        filter: "drop-shadow(1px 3px 4px rgba(0,0,0,0.35))",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        draggable={false}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
          objectPosition: "bottom center",
          display: "block",
          pointerEvents: "none",
          userSelect: "none",
        }}
      />
    </div>
  );
}

function Terrarium({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 36, height: 48, transform: "rotateX(8deg)", transformStyle: "preserve-3d" }}>
      <div style={{ position: "absolute", bottom: 0, left: "10%", width: "80%", height: 10, borderRadius: "2px 2px 4px 4px", background: "linear-gradient(180deg, #5a4030, #2a1810)", boxShadow: "0 3px 6px rgba(0,0,0,0.4)" }} />
      <div style={{ position: "absolute", bottom: 8, left: "8%", width: "84%", height: 36, borderRadius: "50% 50% 8% 8% / 60% 60% 12% 12%", background: `radial-gradient(ellipse at 40% 30%, rgba(180,255,200,0.35), transparent 50%), linear-gradient(160deg, rgba(120,200,160,0.45), ${accent}88)`, border: "1.5px solid rgba(200,230,210,0.5)", boxShadow: "inset 0 -8px 12px rgba(40,80,40,0.35), 2px 4px 8px rgba(0,0,0,0.35)" }} />
      <div style={{ position: "absolute", bottom: 14, left: "28%", width: 10, height: 16, borderRadius: "40% 40% 20% 20%", background: accent, boxShadow: `0 0 6px ${accent}` }} />
    </div>
  );
}

function Candle({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 28, height: 46, transformStyle: "preserve-3d" }}>
      <div style={{ position: "absolute", bottom: 0, left: "15%", width: "70%", height: 8, borderRadius: 3, background: "linear-gradient(180deg, #6a5040, #3a2818)" }} />
      <div style={{ position: "absolute", bottom: 6, left: "28%", width: "44%", height: 26, borderRadius: "4px 4px 2px 2px", background: `linear-gradient(90deg, #d8c8a8, ${accent}, #c8b898)`, boxShadow: "2px 0 0 rgba(0,0,0,0.15)" }} />
      <div style={{ position: "absolute", bottom: 30, left: "42%", width: 5, height: 10, borderRadius: "50% 50% 40% 40%", background: "radial-gradient(circle at 40% 30%, #fff8c8, #ff9a2a 55%, #e04010 90%)", boxShadow: "0 0 10px 3px rgba(255,160,40,0.75)", animation: "mkbShelfFlicker 1.6s ease-in-out infinite" }} />
    </div>
  );
}

function Vase({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 32, height: 48, transformStyle: "preserve-3d" }}>
      <div style={{ position: "absolute", bottom: 0, left: "22%", width: "56%", height: 28, borderRadius: "40% 40% 35% 35% / 20% 20% 55% 55%", background: `linear-gradient(135deg, color-mix(in srgb, ${accent} 80%, white), ${accent})`, boxShadow: "3px 4px 8px rgba(0,0,0,0.35)" }} />
      <div style={{ position: "absolute", bottom: 32, left: "38%", width: 4, height: 12, background: "#3a7a40", borderRadius: 2 }} />
      <div style={{ position: "absolute", bottom: 40, left: "28%", width: 14, height: 8, borderRadius: "50%", background: `radial-gradient(circle at 30% 40%, #ffb0c8, ${accent})` }} />
    </div>
  );
}

function LavaLamp({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 26, height: 50, transformStyle: "preserve-3d" }}>
      <div style={{ position: "absolute", bottom: 0, left: "10%", width: "80%", height: 10, borderRadius: "3px 3px 6px 6px", background: "linear-gradient(180deg, #555, #222)" }} />
      <div style={{ position: "absolute", bottom: 8, left: "22%", width: "56%", height: 34, borderRadius: "45% 45% 30% 30% / 15% 15% 40% 40%", background: `radial-gradient(ellipse at 50% 70%, ${accent}, #1a2030 80%)`, border: "1px solid rgba(180,220,255,0.35)", boxShadow: `inset 0 0 12px ${accent}88`, overflow: "hidden" }}>
        <div style={{ position: "absolute", bottom: 6, left: "20%", width: 10, height: 10, borderRadius: "50%", background: accent, animation: "mkbShelfBlob 2.4s ease-in-out infinite" }} />
      </div>
    </div>
  );
}

function Plush({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 30);
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-body`} x1="25%" y1="5%" x2="75%" y2="100%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="24" rx="5" ry="6" fill={accent} />
      <ellipse cx="44" cy="24" rx="5" ry="6" fill={accent} />
      <ellipse cx="32" cy="50" rx="15" ry="12" fill={`url(#${uid}-body)`} />
      <circle cx="32" cy="34" r="14" fill={`url(#${uid}-body)`} />
      <PlushFace cy={33} />
      <ellipse cx="32" cy="39" rx="1.8" ry="1.3" fill="#e87898" />
      <path d="M28 42 Q32 45 36 42" fill="none" stroke="#5a4050" strokeWidth="1.2" strokeLinecap="round" />
    </CutePlushShell>
  );
}

function GoldFrame({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 34, height: 44, transform: "rotateY(-12deg)" }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 3, border: `3px solid ${accent}`, background: "linear-gradient(160deg, #2a3540, #1a2028)", boxShadow: `3px 4px 0 ${accent}55, 4px 6px 10px rgba(0,0,0,0.4)` }} />
    </div>
  );
}

function Crystal({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 30, height: 46 }}>
      <div style={{ position: "absolute", bottom: 0, left: "20%", width: "60%", height: 8, borderRadius: 2, background: "linear-gradient(180deg, #5a5048, #2a2420)" }} />
      <div style={{ position: "absolute", bottom: 6, left: "25%", width: "50%", height: 34, clipPath: "polygon(50% 0%, 100% 35%, 80% 100%, 20% 100%, 0% 35%)", background: `linear-gradient(135deg, rgba(255,255,255,0.85), ${accent})`, boxShadow: `0 0 12px ${accent}88` }} />
    </div>
  );
}

function Lightstick({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 22, height: 52, transformStyle: "preserve-3d" }}>
      <div style={{ position: "absolute", bottom: 0, left: "35%", width: "30%", height: 28, borderRadius: 3, background: "linear-gradient(90deg, #333, #666, #333)", boxShadow: "2px 2px 4px rgba(0,0,0,0.4)" }} />
      <div style={{ position: "absolute", bottom: 26, left: "18%", width: "64%", height: 20, borderRadius: "40% 40% 30% 30%", background: `radial-gradient(circle at 40% 30%, #fff, ${accent})`, boxShadow: `0 0 14px 4px ${accent}`, border: "1px solid rgba(255,255,255,0.5)" }} />
      <div style={{ position: "absolute", bottom: 44, left: "40%", width: 6, height: 6, borderRadius: "50%", background: accent, boxShadow: `0 0 8px ${accent}` }} />
    </div>
  );
}

function PcStack({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 38, height: 46, transformStyle: "preserve-3d" }}>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            bottom: 4 + i * 3,
            left: 4 + i * 3,
            width: 26,
            height: 34,
            borderRadius: 3,
            background: i === 2 ? `linear-gradient(160deg, ${accent}, color-mix(in srgb, ${accent} 60%, #84699B))` : "#eee",
            border: "1px solid rgba(0,0,0,0.15)",
            boxShadow: "2px 3px 6px rgba(0,0,0,0.3)",
            transform: `rotate(${(-6 + i * 4)}deg)`,
          }}
        />
      ))}
    </div>
  );
}

function Mic({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 28, height: 50 }}>
      <div style={{ position: "absolute", bottom: 0, left: "40%", width: "20%", height: 22, background: "linear-gradient(90deg, #222, #555)", borderRadius: 2 }} />
      <div style={{ position: "absolute", bottom: 18, left: "22%", width: "56%", height: 22, borderRadius: "40%", background: `linear-gradient(135deg, #eee, ${accent}, #444)`, boxShadow: "2px 4px 8px rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.3)" }} />
      <div style={{ position: "absolute", bottom: 36, left: "30%", width: "40%", height: 8, borderRadius: 4, background: accent, opacity: 0.7 }} />
    </div>
  );
}

function StarBadge({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 40, height: 44, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div
        style={{
          width: 36,
          height: 36,
          background: accent,
          clipPath: "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
          boxShadow: `0 4px 10px ${accent}88, 0 0 12px ${accent}`,
          filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.4))",
        }}
      />
    </div>
  );
}

function Skzoo({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 40, height: 44 }}>
      <div style={{ position: "absolute", bottom: 0, left: "18%", width: "64%", height: 22, borderRadius: "45%", background: accent, boxShadow: "2px 4px 8px rgba(0,0,0,0.35)" }} />
      <div style={{ position: "absolute", bottom: 16, left: "22%", width: "56%", height: 22, borderRadius: "50%", background: `color-mix(in srgb, ${accent} 75%, white)`, boxShadow: "1px 2px 4px rgba(0,0,0,0.25)" }} />
      <div style={{ position: "absolute", bottom: 28, left: "18%", width: 10, height: 10, borderRadius: "50%", background: accent }} />
      <div style={{ position: "absolute", bottom: 28, right: "18%", width: 10, height: 10, borderRadius: "50%", background: accent }} />
      <div style={{ position: "absolute", bottom: 26, left: "36%", width: 4, height: 4, borderRadius: "50%", background: "#222" }} />
      <div style={{ position: "absolute", bottom: 26, right: "36%", width: 4, height: 4, borderRadius: "50%", background: "#222" }} />
    </div>
  );
}

function AlbumStand({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 36, height: 48, transformStyle: "preserve-3d" }}>
      <div style={{ position: "absolute", bottom: 0, left: "10%", width: "80%", height: 6, borderRadius: 2, background: accent }} />
      <div
        style={{
          position: "absolute",
          bottom: 4,
          left: "20%",
          width: "55%",
          height: 40,
          borderRadius: 3,
          background: `linear-gradient(160deg, color-mix(in srgb, ${accent} 40%, #fff), ${accent})`,
          transform: "rotateY(-18deg) rotateZ(-4deg)",
          boxShadow: "4px 4px 10px rgba(0,0,0,0.4)",
          border: "1px solid rgba(255,255,255,0.2)",
        }}
      />
    </div>
  );
}

function HeartBalloon({ accent }: { accent: string }) {
  return (
    <div style={{ position: "relative", width: 34, height: 50 }}>
      <div style={{ position: "absolute", bottom: 0, left: "48%", width: 2, height: 18, background: "#ddd", transform: "rotate(4deg)" }} />
      <div
        style={{
          position: "absolute",
          bottom: 14,
          left: "15%",
          width: 28,
          height: 26,
          background: accent,
          borderRadius: "50% 50% 50% 0",
          transform: "rotate(-45deg)",
          boxShadow: `0 0 10px ${accent}88, 2px 4px 8px rgba(0,0,0,0.3)`,
        }}
      />
    </div>
  );
}

function mix(accent: string, whitePct: number): string {
  return `color-mix(in srgb, ${accent} ${100 - whitePct}%, white)`;
}

function CutePlushShell({
  children,
  shadow = true,
}: {
  children: React.ReactNode;
  shadow?: boolean;
}) {
  return (
    <div
      style={{
        position: "relative",
        width: 44,
        height: 48,
        filter: shadow ? "drop-shadow(1px 3px 3px rgba(0,0,0,0.28))" : undefined,
      }}
    >
      <svg viewBox="0 0 64 70" width="44" height="48" aria-hidden style={{ display: "block", overflow: "visible" }}>
        {children}
      </svg>
    </div>
  );
}

function PlushFace({ cx = 32, cy = 38 }: { cx?: number; cy?: number }) {
  return (
    <g>
      <ellipse cx={cx - 5.5} cy={cy} rx="2.2" ry="2.6" fill="#2a2430" />
      <ellipse cx={cx + 5.5} cy={cy} rx="2.2" ry="2.6" fill="#2a2430" />
      <circle cx={cx - 4.7} cy={cy - 0.7} r="0.7" fill="#fff" />
      <circle cx={cx + 6.3} cy={cy - 0.7} r="0.7" fill="#fff" />
      <ellipse cx={cx - 5.5} cy={cy + 5} rx="3.2" ry="1.8" fill="#ff9eb5" opacity="0.55" />
      <ellipse cx={cx + 5.5} cy={cy + 5} rx="3.2" ry="1.8" fill="#ff9eb5" opacity="0.55" />
    </g>
  );
}

function PlushBunny({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 28);
  const blush = mix(accent, 55);
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-b`} x1="20%" y1="10%" x2="80%" y2="90%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
        <linearGradient id={`${uid}-e`} x1="30%" y1="0%" x2="70%" y2="100%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <ellipse cx="22" cy="16" rx="6" ry="14" fill={`url(#${uid}-e)`} transform="rotate(-12 22 16)" />
      <ellipse cx="42" cy="16" rx="6" ry="14" fill={`url(#${uid}-e)`} transform="rotate(12 42 16)" />
      <ellipse cx="22" cy="17" rx="3" ry="9" fill="#ffc0d4" opacity="0.9" transform="rotate(-12 22 17)" />
      <ellipse cx="42" cy="17" rx="3" ry="9" fill="#ffc0d4" opacity="0.9" transform="rotate(12 42 17)" />
      <ellipse cx="32" cy="52" rx="16" ry="13" fill={`url(#${uid}-b)`} />
      <circle cx="32" cy="36" r="14.5" fill={`url(#${uid}-b)`} />
      <ellipse cx="32" cy="40" rx="8" ry="6" fill={blush} opacity="0.45" />
      <PlushFace cy={35} />
      <ellipse cx="32" cy="39.5" rx="1.6" ry="1.2" fill="#e87898" />
      <path d="M28 42.5 Q32 45 36 42.5" fill="none" stroke="#5a4050" strokeWidth="1.2" strokeLinecap="round" />
    </CutePlushShell>
  );
}

function PlushChick({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 35);
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-b`} x1="25%" y1="15%" x2="75%" y2="90%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="14" rx="4" ry="5" fill={accent} />
      <ellipse cx="27" cy="16" rx="3" ry="4" fill={soft} transform="rotate(-25 27 16)" />
      <ellipse cx="37" cy="16" rx="3" ry="4" fill={soft} transform="rotate(25 37 16)" />
      <ellipse cx="32" cy="48" rx="15" ry="14" fill={`url(#${uid}-b)`} />
      <ellipse cx="16" cy="48" rx="6" ry="8" fill={accent} transform="rotate(-20 16 48)" opacity="0.95" />
      <ellipse cx="48" cy="48" rx="6" ry="8" fill={accent} transform="rotate(20 48 48)" opacity="0.95" />
      <circle cx="32" cy="32" r="13" fill={`url(#${uid}-b)`} />
      <PlushFace cy={31} />
      <path d="M28.5 36.5 L32 40.5 L35.5 36.5 Z" fill="#ff9a2a" stroke="#e07810" strokeWidth="0.4" />
      <path d="M26 60 L24 65 M26 60 L26 65 M26 60 L28 65" stroke="#ff9a2a" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M38 60 L36 65 M38 60 L38 65 M38 60 L40 65" stroke="#ff9a2a" strokeWidth="1.4" strokeLinecap="round" />
    </CutePlushShell>
  );
}

function PlushFox({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 25);
  const cream = "#fff4e8";
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-b`} x1="20%" y1="10%" x2="80%" y2="95%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="52" rx="10" ry="7" fill={`url(#${uid}-b)`} transform="rotate(25 50 52)" />
      <ellipse cx="54" cy="50" rx="4" ry="3.5" fill={cream} transform="rotate(25 54 50)" />
      <ellipse cx="30" cy="52" rx="14" ry="12" fill={`url(#${uid}-b)`} />
      <ellipse cx="30" cy="54" rx="8" ry="7" fill={cream} />
      <ellipse cx="32" cy="34" rx="14" ry="13" fill={`url(#${uid}-b)`} />
      <path d="M18 28 L22 10 L28 26 Z" fill={accent} stroke={soft} strokeWidth="0.5" />
      <path d="M36 26 L42 10 L46 28 Z" fill={accent} stroke={soft} strokeWidth="0.5" />
      <path d="M21 25 L22.5 15 L26 24 Z" fill="#ffb8a0" opacity="0.85" />
      <path d="M38 24 L41.5 15 L43 25 Z" fill="#ffb8a0" opacity="0.85" />
      <ellipse cx="32" cy="40" rx="7" ry="5.5" fill={cream} />
      <ellipse cx="32" cy="39" rx="2" ry="1.5" fill="#3a2818" />
      <PlushFace cy={32} />
      <path d="M32 40.5 L32 43 M29 42.5 Q32 44.5 35 42.5" fill="none" stroke="#5a4030" strokeWidth="1" strokeLinecap="round" />
    </CutePlushShell>
  );
}

function PlushPuppy({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 30);
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-b`} x1="25%" y1="5%" x2="70%" y2="100%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <ellipse cx="14" cy="36" rx="7" ry="11" fill={accent} transform="rotate(-18 14 36)" />
      <ellipse cx="50" cy="36" rx="7" ry="11" fill={accent} transform="rotate(18 50 36)" />
      <ellipse cx="14" cy="37" rx="4" ry="7" fill={mix(accent, 45)} transform="rotate(-18 14 37)" />
      <ellipse cx="50" cy="37" rx="4" ry="7" fill={mix(accent, 45)} transform="rotate(18 50 37)" />
      <ellipse cx="32" cy="52" rx="15" ry="12" fill={`url(#${uid}-b)`} />
      <circle cx="32" cy="34" r="14" fill={`url(#${uid}-b)`} />
      <ellipse cx="32" cy="40" rx="7" ry="5.5" fill={mix(accent, 50)} />
      <ellipse cx="32" cy="39" rx="2.4" ry="1.8" fill="#3a2818" />
      <PlushFace cy={32} />
      <path d="M29 42.5 Q32 44.5 35 42.5" fill="none" stroke="#5a4030" strokeWidth="1.1" strokeLinecap="round" />
      <ellipse cx="40" cy="28" rx="4" ry="3.5" fill={mix(accent, 15)} opacity="0.55" />
    </CutePlushShell>
  );
}

function PlushWolf({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 22);
  const belly = mix(accent, 48);
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-b`} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <path d="M18 30 L22 8 L30 26 Z" fill={`url(#${uid}-b)`} />
      <path d="M34 26 L42 8 L46 30 Z" fill={`url(#${uid}-b)`} />
      <path d="M21 26 L23 14 L27 24 Z" fill="#ffd0e0" opacity="0.8" />
      <path d="M37 24 L41 14 L43 26 Z" fill="#ffd0e0" opacity="0.8" />
      <ellipse cx="32" cy="52" rx="15" ry="12" fill={`url(#${uid}-b)`} />
      <ellipse cx="32" cy="54" rx="9" ry="7" fill={belly} />
      <ellipse cx="32" cy="34" rx="14" ry="13" fill={`url(#${uid}-b)`} />
      <ellipse cx="18" cy="38" rx="5" ry="6" fill={soft} />
      <ellipse cx="46" cy="38" rx="5" ry="6" fill={soft} />
      <ellipse cx="32" cy="40" rx="6.5" ry="5" fill={belly} />
      <ellipse cx="32" cy="39" rx="2" ry="1.5" fill="#2a2430" />
      <PlushFace cy={32} />
      <path d="M29.5 42 Q32 44 34.5 42" fill="none" stroke="#4a4050" strokeWidth="1.1" strokeLinecap="round" />
    </CutePlushShell>
  );
}

function PlushPig({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 32);
  const snout = mix(accent, 18);
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-b`} x1="25%" y1="10%" x2="75%" y2="95%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="24" rx="6" ry="5" fill={accent} transform="rotate(-30 20 24)" />
      <ellipse cx="44" cy="24" rx="6" ry="5" fill={accent} transform="rotate(30 44 24)" />
      <ellipse cx="20" cy="24" rx="3" ry="2.5" fill="#ff9eb8" transform="rotate(-30 20 24)" />
      <ellipse cx="44" cy="24" rx="3" ry="2.5" fill="#ff9eb8" transform="rotate(30 44 24)" />
      <ellipse cx="32" cy="50" rx="16" ry="13" fill={`url(#${uid}-b)`} />
      <circle cx="32" cy="34" r="14.5" fill={`url(#${uid}-b)`} />
      <PlushFace cy={32} />
      <ellipse cx="32" cy="42" rx="8" ry="6" fill={snout} stroke={mix(accent, 5)} strokeWidth="0.6" />
      <ellipse cx="29" cy="42" rx="1.4" ry="2.2" fill="#d07088" />
      <ellipse cx="35" cy="42" rx="1.4" ry="2.2" fill="#d07088" />
      <path d="M46 54 Q52 50 50 56 Q48 60 52 58" fill="none" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
    </CutePlushShell>
  );
}

function PlushQuokka({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 30);
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-b`} x1="20%" y1="5%" x2="80%" y2="100%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <circle cx="18" cy="26" r="7" fill={`url(#${uid}-b)`} />
      <circle cx="46" cy="26" r="7" fill={`url(#${uid}-b)`} />
      <circle cx="18" cy="26" r="4" fill="#ffc8b8" opacity="0.85" />
      <circle cx="46" cy="26" r="4" fill="#ffc8b8" opacity="0.85" />
      <ellipse cx="32" cy="52" rx="15" ry="12" fill={`url(#${uid}-b)`} />
      <ellipse cx="32" cy="54" rx="8" ry="6" fill={mix(accent, 45)} />
      <circle cx="32" cy="34" r="15" fill={`url(#${uid}-b)`} />
      <PlushFace cy={33} />
      <ellipse cx="32" cy="40" rx="2" ry="1.4" fill="#4a3020" />
      <path d="M24 41.5 Q32 49 40 41.5" fill="none" stroke="#4a3020" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 41.5 Q32 46.5 40 41.5" fill="#fff" opacity="0.35" />
    </CutePlushShell>
  );
}

function PlushHamster({ accent }: { accent: string }) {
  const uid = useId().replace(/:/g, "");
  const soft = mix(accent, 35);
  const cheek = mix(accent, 48);
  return (
    <CutePlushShell>
      <defs>
        <linearGradient id={`${uid}-b`} x1="25%" y1="0%" x2="70%" y2="100%">
          <stop offset="0%" stopColor={soft} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      <circle cx="20" cy="22" r="5" fill={accent} />
      <circle cx="44" cy="22" r="5" fill={accent} />
      <circle cx="20" cy="22" r="2.5" fill="#ffb8c8" />
      <circle cx="44" cy="22" r="2.5" fill="#ffb8c8" />
      <ellipse cx="32" cy="50" rx="17" ry="13" fill={`url(#${uid}-b)`} />
      <circle cx="32" cy="34" r="14" fill={`url(#${uid}-b)`} />
      <ellipse cx="16" cy="38" rx="7" ry="8" fill={cheek} />
      <ellipse cx="48" cy="38" rx="7" ry="8" fill={cheek} />
      <PlushFace cy={33} />
      <ellipse cx="32" cy="39" rx="2" ry="1.5" fill="#c87840" />
      <path d="M28 41.5 Q32 44 36 41.5" fill="none" stroke="#6a5040" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M22 38 H14 M22 40 H15 M42 38 H50 M42 40 H49" stroke="#8a7060" strokeWidth="0.7" strokeLinecap="round" opacity="0.7" />
    </CutePlushShell>
  );
}

/**
 * Solo letras/emblema (sin placa). Canto corto + metal brillante legible.
 */
function GroupLogo({ accent, asset }: { accent: string; asset?: string | null }) {
  const isSkz = Boolean(asset && /straykids|stray-kids/i.test(asset));
  const isBp = Boolean(asset && /blackpink|black-pink/i.test(asset));
  const isBts = Boolean(asset && /\/bts/i.test(asset));
  const src = asset
    ? `${asset.split("?")[0]}?v=sharp1`
    : asset;
  /** Un pelín menos que 4px. */
  const depth = 2;
  const side = isSkz ? "#5a5a62" : isBp ? "#7a1848" : "#333";

  const extrudeParts: string[] = [];
  for (let i = 1; i <= depth; i += 1) {
    extrudeParts.push(`drop-shadow(${i}px 0 0 ${side})`);
  }
  // Contorno claro para separar letras (sobre todo "Kids") + sombra suave tipo binder
  if (isSkz) {
    extrudeParts.push(
      "drop-shadow(0 0 0.6px rgba(255,255,255,0.55))",
      "drop-shadow(0 0 1.2px rgba(200,200,210,0.35))",
    );
  }
  extrudeParts.push("drop-shadow(1px 3px 4px rgba(0,0,0,0.35))");

  const imgBox: CSSProperties = {
    width: isBp || isBts ? "100%" : "auto",
    height: isBp ? "78%" : "90%",
    maxWidth: isBp ? "100%" : isSkz ? "min(150%, 120px)" : "100%",
    maxHeight: "100%",
  };

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 70,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        overflow: isBp ? "hidden" : "visible",
        perspective: 400,
      }}
    >
      {asset ? (
        <div
          style={{
            ...imgBox,
            position: "relative",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            transform: "rotateY(-8deg) rotateX(3deg) translateZ(0)",
            transformOrigin: "50% 100%",
            filter: extrudeParts.join(" "),
            backfaceVisibility: "hidden",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src || ""}
            alt=""
            draggable={false}
            decoding="async"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              objectPosition: "bottom center",
              display: "block",
              userSelect: "none",
              pointerEvents: "none",
              imageRendering: "auto",
              WebkitBackfaceVisibility: "hidden",
              backfaceVisibility: "hidden",
              filter: isSkz
                ? "contrast(1.12) saturate(1.3) brightness(1.12)"
                : isBp
                  ? "contrast(1.08) saturate(1.25) brightness(1.1)"
                  : undefined,
            }}
          />
          {/* Destello metálico (máscara = silueta, no otra lámina) */}
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(115deg, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0.15) 18%, transparent 38%, transparent 55%, rgba(255,255,255,0.25) 72%, transparent 100%)",
              WebkitMaskImage: `url(${src})`,
              maskImage: `url(${src})`,
              WebkitMaskSize: "contain",
              maskSize: "contain",
              WebkitMaskRepeat: "no-repeat",
              maskRepeat: "no-repeat",
              WebkitMaskPosition: "bottom center",
              maskPosition: "bottom center",
              pointerEvents: "none",
              mixBlendMode: "screen",
              opacity: isSkz ? 0.65 : 0.45,
            }}
          />
        </div>
      ) : (
        <span style={{ fontSize: 14, fontWeight: 950, color: accent, textShadow: "1px 2px 0 #111" }}>LOGO</span>
      )}
    </div>
  );
}

/** Medalla a la misma altura que un binder/álbum (llena el hueco del slot). */
function MemberMedal({ accent, asset }: { accent: string; asset?: string | null }) {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 58,
        height: "100%",
        minHeight: 64,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
      }}
    >
      {/* tiny foot */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: "28%",
          width: "44%",
          height: 4,
          borderRadius: 2,
          background: `linear-gradient(180deg, color-mix(in srgb, ${accent} 40%, #888), #3a3020)`,
          boxShadow: "0 1px 3px rgba(0,0,0,0.35)",
        }}
      />
      {/* medal dominates — almost full slot height */}
      <div
        style={{
          position: "absolute",
          bottom: 4,
          left: "50%",
          transform: "translateX(-50%)",
          width: "min(100%, 58px)",
          aspectRatio: "1",
          maxHeight: "calc(100% - 6px)",
          borderRadius: "50%",
          border: `3px solid ${accent}`,
          background: asset ? "#111" : "linear-gradient(160deg, #e8eaee, #c8ccd4)",
          boxShadow: `0 0 10px ${accent}66, 1px 3px 6px rgba(0,0,0,0.4)`,
          overflow: "hidden",
        }}
      >
        {asset ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={asset} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : null}
      </div>
    </div>
  );
}

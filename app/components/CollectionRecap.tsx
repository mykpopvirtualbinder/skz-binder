"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Download, Share2, Sparkles, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useGlobal } from "../context/GlobalContext";
import type { RecapIsoCandidate, RecapSlide } from "@/lib/collection-recap";
import WesternWantedFrame, { drawBrandFooter, drawWantedPosterOnCanvas } from "./WesternWantedFrame";

type Props = {
  open: boolean;
  onClose: () => void;
};

const SLIDE_BG: Record<RecapSlide["kind"], string> = {
  cover: "linear-gradient(160deg, #1b1430 0%, #3d2a6b 45%, #7a4f9a 100%)",
  top_member: "linear-gradient(160deg, #24163a 0%, #4a2f78 50%, #c9a227 100%)",
  rotation: "linear-gradient(160deg, #14243a 0%, #2d4a6b 55%, #6bb3c9 100%)",
  top_group: "linear-gradient(160deg, #1a2e24 0%, #2f6b4e 50%, #d4a017 100%)",
  rare: "linear-gradient(160deg, #3a2208 0%, #c45c12 45%, #f0c14b 100%)",
  iso: "linear-gradient(160deg, #0a0a0a 0%, #1a1510 55%, #2a2218 100%)",
  outro: "linear-gradient(160deg, #1c1420 0%, #5c3d6e 55%, #e85d9a 100%)",
};

function fillTemplate(template: string, vars: Record<string, string | number>) {
  return Object.entries(vars).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default function CollectionRecap({ open, onClose }: Props) {
  const { t } = useGlobal();
  const [slides, setSlides] = useState<RecapSlide[]>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [empty, setEmpty] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [isoCandidates, setIsoCandidates] = useState<RecapIsoCandidate[]>([]);
  const [isoPickerOpen, setIsoPickerOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const touchX = useRef<number | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    setEmpty(false);
    setIndex(0);
    setIsoPickerOpen(false);
    try {
      const res = await fetch("/api/me/recap", { headers: await authHeader() });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(t("recap.error"));
        setSlides([]);
        setIsoCandidates([]);
        return;
      }
      const next = Array.isArray(json?.slides) ? (json.slides as RecapSlide[]) : [];
      setSlides(next);
      setIsoCandidates(Array.isArray(json?.isoCandidates) ? (json.isoCandidates as RecapIsoCandidate[]) : []);
      setEmpty(Boolean(json?.empty) || next.length < 2);
    } catch {
      setError(t("recap.error"));
      setSlides([]);
      setIsoCandidates([]);
    } finally {
      setBusy(false);
    }
  }, [t]);

  const saveIso = async (itemId: number) => {
    const pick = isoCandidates.find((c) => c.itemId === itemId);
    if (!pick) return;
    setSlides((prev) =>
      prev.map((s) =>
        s.kind === "iso"
          ? {
              kind: "iso" as const,
              itemId: pick.itemId,
              itemName: String(pick.itemName || "Photocard").trim() || "Photocard",
              member: pick.member,
              imageUrl: pick.imageUrl,
            }
          : s,
      ),
    );
    setIsoPickerOpen(false);
    try {
      await fetch("/api/me/iso", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ itemId }),
      });
    } catch {
      /* preview already updated */
    }
  };

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        setIndex((i) => Math.min(i + 1, Math.max(0, slides.length - 1)));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, slides.length]);

  const slide = slides[index] || null;

  const exportSlide = async (mode: "share" | "download") => {
    if (!slide) return;
    setSharing(true);
    try {
      const width = 1080;
      const height = 1920;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Fondo
      const bg = SLIDE_BG[slide.kind];
      const gradMatch = bg.match(/#([0-9a-fA-F]{6})/g) || ["#1c1420", "#8C659C"];
      const g = ctx.createLinearGradient(0, 0, width * 0.2, height);
      g.addColorStop(0, gradMatch[0]);
      g.addColorStop(1, gradMatch[gradMatch.length - 1] || gradMatch[0]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const paintText = (text: string, x: number, y: number, size: number, color: string, weight = "800") => {
        ctx.fillStyle = color;
        ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(text, x, y);
      };

      const wrap = (text: string, maxWidth: number, size: number) => {
        ctx.font = `800 ${size}px system-ui, -apple-system, sans-serif`;
        const words = text.split(/\s+/);
        const lines: string[] = [];
        let line = "";
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = word;
          } else line = test;
        }
        if (line) lines.push(line);
        return lines;
      };

      let y = 160;
      const kickerColor = slide.kind === "rare" ? "#5c3310" : "#f6e7a8";
      const titleColor = slide.kind === "rare" ? "#2a1608" : "#ffffff";

      const drawImageRounded = async (url: string, x: number, yImg: number, w: number, h: number) => {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            ctx.save();
            const r = 36;
            ctx.beginPath();
            ctx.moveTo(x + r, yImg);
            ctx.arcTo(x + w, yImg, x + w, yImg + h, r);
            ctx.arcTo(x + w, yImg + h, x, yImg + h, r);
            ctx.arcTo(x, yImg + h, x, yImg, r);
            ctx.arcTo(x, yImg, x + w, yImg, r);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(img, x, yImg, w, h);
            ctx.restore();
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        });
      };

      if (slide.kind === "cover") {
        paintText(t("recap.cover_kicker"), 80, y, 36, kickerColor);
        y += 70;
        for (let i = 0; i < Math.min(4, slide.imageUrls.length); i += 1) {
          await drawImageRounded(slide.imageUrls[i], 80 + i * 180, y, 160, 210);
        }
        y += slide.imageUrls.length ? 260 : 40;
        for (const line of wrap(t("recap.cover_title"), width - 160, 72)) {
          paintText(line, 80, y, 72, titleColor, "900");
          y += 88;
        }
        y += 20;
        for (const line of wrap(fillTemplate(t("recap.cover_sub"), { name: slide.displayName }), width - 160, 40)) {
          paintText(line, 80, y, 40, "rgba(255,255,255,0.85)", "700");
          y += 52;
        }
        y += 40;
        paintText(fillTemplate(t("recap.cover_total"), { n: slide.totalCards }), 80, y, 44, "#f6e7a8", "800");
      } else if (slide.kind === "top_member") {
        paintText(t("recap.top_kicker"), 80, y, 34, kickerColor);
        y += 60;
        if (slide.imageUrl) await drawImageRounded(slide.imageUrl, 80, y, 520, 650);
        {
          const thanks = t("recap.top_thanks");
          ctx.font = "800 26px system-ui, sans-serif";
          const tw = Math.min(360, ctx.measureText(thanks).width + 40);
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.beginPath();
          ctx.roundRect(640, y + 10, tw, 70, 20);
          ctx.fill();
          paintText(thanks, 660, y + 55, 26, "#1c1420", "800");
        }
        y += 720;
        const title = fillTemplate(slide.matchesBias ? t("recap.top_title_bias") : t("recap.top_title_surprise"), {
          name: slide.name,
        });
        for (const line of wrap(title, width - 160, 68)) {
          paintText(line, 80, y, 68, titleColor, "900");
          y += 80;
        }
        paintText(fillTemplate(t("recap.top_stats"), { n: slide.count, pct: slide.pct }), 80, y + 10, 36, "rgba(255,255,255,0.9)", "700");
      } else if (slide.kind === "rotation") {
        paintText(t("recap.rotation_kicker"), 80, y, 34, kickerColor);
        y += 100;
        for (const member of slide.members) {
          if (member.imageUrl) await drawImageRounded(member.imageUrl, 80, y, 140, 140);
          paintText(member.name, 260, y + 70, 48, titleColor, "900");
          paintText(String(member.count), 260, y + 125, 36, "rgba(255,255,255,0.8)", "700");
          y += 200;
        }
      } else if (slide.kind === "top_group") {
        paintText(t("recap.group_kicker"), 80, y, 34, kickerColor);
        y += 70;
        for (let i = 0; i < Math.min(4, slide.imageUrls.length); i += 1) {
          await drawImageRounded(slide.imageUrls[i], 80 + i * 180, y, 160, 210);
        }
        if (!slide.imageUrls.length && slide.imageUrl) {
          await drawImageRounded(slide.imageUrl, (width - 420) / 2, y, 420, 560);
          y += 400;
        } else {
          y += slide.imageUrls.length ? 260 : 40;
        }
        for (const line of wrap(fillTemplate(t("recap.group_title"), { name: slide.name }), width - 160, 70)) {
          paintText(line, 80, y, 70, titleColor, "900");
          y += 86;
        }
        y += 30;
        paintText(fillTemplate(t("recap.group_stats"), { n: slide.count, pct: slide.pct }), 80, y, 40, "rgba(255,255,255,0.9)", "700");
      } else if (slide.kind === "rare") {
        paintText(t("recap.rare_kicker"), 80, y, 34, "#5c3310");
        y += 70;
        if (slide.imageUrl) await drawImageRounded(slide.imageUrl, (width - 620) / 2, y, 620, 780);
        y += 860;
        const meta = [slide.groupName, slide.member].filter(Boolean).join(" · ");
        if (meta) paintText(meta, 80, y, 32, "#5c3310", "700");
        y += 70;
        for (const line of wrap(fillTemplate(t("recap.rare_title"), { n: slide.holders }), width - 160, 56)) {
          paintText(line, 80, y, 56, "#2a1608", "900");
          y += 68;
        }
        paintText(t("recap.rare_footer"), 80, y + 20, 36, "#5c3310", "700");
      } else if (slide.kind === "iso") {
        if (slide.imageUrl) {
          const posterW = 920;
          const posterH = posterW * (1024 / 716);
          const posterY = Math.max(120, (height - posterH) / 2 - 40);
          await drawWantedPosterOnCanvas(ctx, {
            x: (width - posterW) / 2,
            y: posterY,
            w: posterW,
            h: posterH,
            photoUrl: slide.imageUrl,
            tone: "iso",
          });
        } else {
          paintText(t("recap.iso_kicker"), 80, y, 34, "#f6e7a8");
          y += 80;
          for (const line of wrap(t("recap.iso_empty"), width - 160, 40)) {
            paintText(line, 80, y, 40, "rgba(255,255,255,0.85)", "700");
            y += 52;
          }
        }
      } else if (slide.kind === "outro") {
        paintText(t("recap.outro_kicker"), 80, y, 34, kickerColor);
        y += 80;
        for (let i = 0; i < Math.min(4, slide.imageUrls.length); i += 1) {
          await drawImageRounded(slide.imageUrls[i], 80 + i * 180, y, 160, 210);
        }
        y += 260;
        for (const line of wrap(t("recap.outro_title"), width - 160, 72)) {
          paintText(line, 80, y, 72, titleColor, "900");
          y += 88;
        }
        const top = slide.topMember
          ? fillTemplate(t("recap.outro_top"), { name: slide.topMember })
          : "";
        for (const line of wrap(fillTemplate(t("recap.outro_sub"), { n: slide.totalCards, top }), width - 160, 40)) {
          paintText(line, 80, y + 20, 40, "rgba(255,255,255,0.9)", "700");
          y += 52;
        }
        y += 40;
        for (const line of wrap(t("recap.outro_cta"), width - 160, 34)) {
          paintText(line, 80, y, 34, "rgba(255,255,255,0.75)", "600");
          y += 44;
        }
      }

      if (slide.kind !== "iso") {
        await drawBrandFooter(ctx, width, height, { light: slide.kind === "rare" });
      }

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) return;
      const file = new File([blob], `mkb-recap-${slide.kind}.png`, { type: "image/png" });
      const title = t("recap.open");
      const text = `${title} · mykpopbinder.com`;
      if (mode === "share" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title, text, url: "https://www.mykpopbinder.com" });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      /* ignore cancel / share errors */
    } finally {
      setSharing(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-kbd-root
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 12000,
        background: "rgba(8,6,12,0.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(420px, 100%)",
          height: "min(760px, 96vh)",
          borderRadius: 28,
          overflow: "hidden",
          position: "relative",
          boxShadow: "0 24px 80px rgba(0,0,0,0.45)",
          background: "#111",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ position: "absolute", top: 10, left: 12, right: 12, zIndex: 3, display: "flex", gap: 4 }}>
          {slides.map((_, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: 3,
                borderRadius: 99,
                background: i <= index ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.25)",
              }}
            />
          ))}
        </div>

        <div style={{ position: "absolute", top: 22, right: 12, zIndex: 4, display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => void exportSlide("download")}
            disabled={!slide || busy || sharing}
            title={t("recap.download")}
            style={recapIconBtn}
          >
            <Download size={18} />
          </button>
          <button
            type="button"
            onClick={() => void exportSlide("share")}
            disabled={!slide || busy || sharing}
            title={t("recap.share")}
            style={recapIconBtn}
          >
            <Share2 size={18} />
          </button>
          <button type="button" data-kbd="cancel" onClick={onClose} aria-label={t("recap.close")} style={recapIconBtn}>
            <X size={18} />
          </button>
        </div>

        <div
          ref={stageRef}
          onTouchStart={(e) => {
            touchX.current = e.changedTouches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchX.current;
            const end = e.changedTouches[0]?.clientX;
            touchX.current = null;
            if (start == null || end == null) return;
            const delta = end - start;
            if (delta < -40) setIndex((i) => Math.min(i + 1, slides.length - 1));
            if (delta > 40) setIndex((i) => Math.max(i - 1, 0));
          }}
          style={{
            flex: 1,
            background: slide ? SLIDE_BG[slide.kind] : "#1c1420",
            color: "#fff",
            padding: "54px 22px 88px",
            overflow: "auto",
            minHeight: 0,
          }}
        >
          {busy ? (
            <p style={{ marginTop: 80, fontWeight: 800, textAlign: "center" }}>{t("recap.loading")}</p>
          ) : error ? (
            <p style={{ marginTop: 80, fontWeight: 800, textAlign: "center" }}>{error}</p>
          ) : empty && slides.length <= 2 && (slides[0] as Extract<RecapSlide, { kind: "cover" }> | undefined)?.totalCards === 0 ? (
            <p style={{ marginTop: 80, fontWeight: 800, textAlign: "center", padding: 16 }}>{t("recap.empty")}</p>
          ) : slide?.kind === "iso" ? (
            <div className="recap-slide-in" style={{ display: "grid", gap: 12, marginTop: 8, justifyItems: "center" }}>
              <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.14em", textTransform: "uppercase", color: "#f6e7a8" }}>
                {t("recap.iso_kicker")}
              </span>
              {slide.imageUrl ? (
                <div style={{ width: "min(100%, 300px)", aspectRatio: "716 / 1024" }}>
                  <WesternWantedFrame tone="iso" variant="modal">
                    <img
                      src={slide.imageUrl}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </WesternWantedFrame>
                </div>
              ) : (
                <p style={{ margin: 0, textAlign: "center", fontWeight: 800, fontSize: 14, opacity: 0.85, padding: "0 12px" }}>
                  {t("recap.iso_empty")}
                </p>
              )}
              {isoCandidates.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setIsoPickerOpen((v) => !v)}
                  style={{
                    border: "1px solid rgba(232, 199, 106, 0.45)",
                    background: "rgba(232, 199, 106, 0.12)",
                    color: "#f6e7a8",
                    borderRadius: 999,
                    padding: "8px 14px",
                    fontWeight: 900,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {t("recap.iso_pick")}
                </button>
              ) : null}
              {isoPickerOpen && isoCandidates.length > 0 ? (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                    gap: 8,
                    width: "100%",
                    maxHeight: 160,
                    overflow: "auto",
                    padding: 8,
                    borderRadius: 14,
                    background: "rgba(255,255,255,0.06)",
                  }}
                >
                  {isoCandidates.map((c) => (
                    <button
                      key={c.itemId}
                      type="button"
                      data-kbd="confirm"
                      onClick={() => void saveIso(c.itemId)}
                      style={{
                        border: slide.itemId === c.itemId ? "2px solid #e8c76a" : "2px solid transparent",
                        borderRadius: 10,
                        padding: 0,
                        overflow: "hidden",
                        cursor: "pointer",
                        background: "#2a2430",
                      }}
                    >
                      <img src={c.imageUrl} alt="" style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", display: "block" }} />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : slide ? (
            <SlideBody slide={slide} t={t} fillTemplate={fillTemplate} />
          ) : null}
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 14,
            left: 12,
            right: 12,
            display: "flex",
            gap: 8,
            zIndex: 4,
          }}
        >
          <button
            type="button"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index <= 0}
            style={navBtn}
          >
            <ChevronLeft size={18} /> {t("recap.prev")}
          </button>
          <button
            type="button"
            data-kbd="confirm"
            onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
            disabled={index >= slides.length - 1}
            style={{ ...navBtn, flex: 1, background: "rgba(255,255,255,0.92)", color: "#1c1420" }}
          >
            {t("recap.next")} <ChevronRight size={18} />
          </button>
        </div>
        <style jsx global>{`
          @keyframes recapFloat {
            0%, 100% { translate: 0 0; }
            50% { translate: 0 -6px; }
          }
          @keyframes recapSlideIn {
            from { opacity: 0; transform: translateY(14px); }
            to { opacity: 1; transform: translateY(0); }
          }
          @keyframes recapPulseSoft {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.82; }
          }
          @keyframes recapSparkle {
            0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.85; }
            50% { transform: scale(1.15) rotate(12deg); opacity: 1; }
          }
          .recap-slide-in { animation: recapSlideIn 0.45s ease both; }
          .recap-float { animation: recapFloat 3.2s ease-in-out infinite; }
          .recap-pulse-soft { animation: recapPulseSoft 2.8s ease-in-out infinite; }
          .recap-sparkle { animation: recapSparkle 2.4s ease-in-out infinite; }
          .recap-fan .recap-float { animation-name: recapFloat; }
        `}</style>
      </div>
    </div>
  );
}

const navBtn: CSSProperties = {
  border: "none",
  background: "rgba(0,0,0,0.35)",
  color: "#fff",
  borderRadius: 999,
  padding: "12px 14px",
  fontWeight: 900,
  fontSize: 13,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  opacity: 1,
};

function PhotoFan({ urls, accent = "#c8f56a" }: { urls: string[]; accent?: string }) {
  const list = urls.filter(Boolean).slice(0, 5);
  if (!list.length) return null;
  return (
    <div className="recap-fan" style={{ position: "relative", height: 170, margin: "6px 0 4px" }}>
      {list.map((url, i) => {
        const mid = (list.length - 1) / 2;
        const rot = (i - mid) * 10;
        const x = (i - mid) * 38;
        return (
          <div
            key={`${url}-${i}`}
            className="recap-float"
            style={{
              position: "absolute",
              left: `calc(50% + ${x}px)`,
              top: 8,
              width: 92,
              height: 120,
              transform: `translateX(-50%) rotate(${rot}deg)`,
              animationDelay: `${i * 0.12}s`,
              zIndex: i + 1,
            }}
          >
            <img
              src={url}
              alt=""
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                borderRadius: 14,
                border: `2px solid ${accent}`,
                boxShadow: "0 10px 24px rgba(0,0,0,0.35)",
                display: "block",
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

function SlideBody({
  slide,
  t,
  fillTemplate,
}: {
  slide: RecapSlide;
  t: (path: string, vars?: Record<string, string | number>) => any;
  fillTemplate: (template: string, vars: Record<string, string | number>) => string;
}) {
  if (slide.kind === "cover") {
    return (
      <div className="recap-slide-in" style={{ display: "grid", gap: 18, marginTop: 18 }}>
        <span style={kicker}>{t("recap.cover_kicker")}</span>
        <PhotoFan urls={slide.imageUrls} accent="#f6e7a8" />
        <h2 className="recap-pulse-soft" style={title}>{t("recap.cover_title")}</h2>
        <p style={body}>{fillTemplate(t("recap.cover_sub"), { name: slide.displayName })}</p>
        <p style={{ ...body, color: "#f6e7a8", fontWeight: 900 }}>{fillTemplate(t("recap.cover_total"), { n: slide.totalCards })}</p>
        <Sparkles className="recap-sparkle" size={28} color="#f6e7a8" />
      </div>
    );
  }

  if (slide.kind === "top_member") {
    return (
      <div className="recap-slide-in" style={{ display: "grid", gap: 14, marginTop: 12 }}>
        <span style={kicker}>{t("recap.top_kicker")}</span>
        <div style={{ display: "grid", gridTemplateColumns: slide.imageUrl ? "1.1fr 0.9fr" : "1fr", gap: 12, alignItems: "start" }}>
          {slide.imageUrl ? (
            <img className="recap-float" src={slide.imageUrl} alt="" style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", borderRadius: 18, border: "3px solid #c8f56a" }} />
          ) : null}
          <div style={{ background: "rgba(255,255,255,0.95)", color: "#1c1420", borderRadius: 16, padding: "10px 12px", fontWeight: 800, fontSize: 12, alignSelf: "start" }}>
            {t("recap.top_thanks")}
          </div>
        </div>
        <h2 style={title}>
          {fillTemplate(slide.matchesBias ? t("recap.top_title_bias") : t("recap.top_title_surprise"), { name: slide.name })}
        </h2>
        <p style={body}>{fillTemplate(t("recap.top_stats"), { n: slide.count, pct: slide.pct })}</p>
        <p style={{ ...body, opacity: 0.85, fontSize: 13 }}>
          {slide.matchesBias ? t("recap.top_bias_note") : t("recap.top_surprise_note")}
        </p>
      </div>
    );
  }

  if (slide.kind === "rotation") {
    return (
      <div className="recap-slide-in" style={{ display: "grid", gap: 16, marginTop: 18 }}>
        <span style={kicker}>{t("recap.rotation_kicker")}</span>
        {slide.members.map((member) => (
          <div key={member.name} style={{ display: "flex", gap: 12, alignItems: "center", background: "rgba(0,0,0,0.22)", borderRadius: 16, padding: 10 }}>
            {member.imageUrl ? (
              <img src={member.imageUrl} alt="" style={{ width: 56, height: 56, borderRadius: "50%", objectFit: "cover" }} />
            ) : (
              <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(255,255,255,0.2)" }} />
            )}
            <div style={{ flex: 1, fontWeight: 900, fontSize: 18 }}>{member.name}</div>
            <div style={{ fontWeight: 900, fontSize: 18 }}>{member.count}</div>
          </div>
        ))}
      </div>
    );
  }

  if (slide.kind === "top_group") {
    return (
      <div className="recap-slide-in" style={{ display: "grid", gap: 18, marginTop: 18 }}>
        <span style={kicker}>{t("recap.group_kicker")}</span>
        {slide.imageUrls?.length ? (
          <PhotoFan urls={slide.imageUrls} accent="#f0c14b" />
        ) : slide.imageUrl ? (
          <img className="recap-float" src={slide.imageUrl} alt="" style={{ width: "min(100%, 220px)", justifySelf: "center", aspectRatio: "3/4", objectFit: "cover", borderRadius: 18, border: "3px solid #f0c14b" }} />
        ) : null}
        <h2 style={title}>{fillTemplate(t("recap.group_title"), { name: slide.name })}</h2>
        <p style={body}>{fillTemplate(t("recap.group_stats"), { n: slide.count, pct: slide.pct })}</p>
      </div>
    );
  }

  if (slide.kind === "rare") {
    return (
      <div className="recap-slide-in" style={{ display: "grid", gap: 14, marginTop: 12, color: "#2a1608" }}>
        <span style={{ ...kicker, color: "#5c3310" }}>{t("recap.rare_kicker")}</span>
        <div style={{ position: "relative", justifySelf: "center", width: "min(100%, 260px)" }}>
          {slide.imageUrl ? (
            <img className="recap-float" src={slide.imageUrl} alt="" style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", borderRadius: 18, border: "4px solid #fff" }} />
          ) : null}
        </div>
        <p style={{ margin: 0, fontWeight: 800, fontSize: 13, color: "#5c3310" }}>
          {[slide.groupName, slide.member].filter(Boolean).join(" · ")}
        </p>
        <h2 style={{ ...title, color: "#2a1608" }}>{fillTemplate(t("recap.rare_title"), { n: slide.holders })}</h2>
        <p style={{ margin: 0, fontWeight: 800, color: "#5c3310" }}>{t("recap.rare_footer")}</p>
      </div>
    );
  }

  if (slide.kind === "iso") {
    return null;
  }

  if (slide.kind !== "outro") return null;

  return (
    <div className="recap-slide-in" style={{ display: "grid", gap: 18, marginTop: 18 }}>
      <span style={kicker}>{t("recap.outro_kicker")}</span>
      <PhotoFan urls={slide.imageUrls} accent="#e85d9a" />
      <h2 className="recap-pulse-soft" style={title}>{t("recap.outro_title")}</h2>
      <p style={body}>
        {fillTemplate(t("recap.outro_sub"), {
          n: slide.totalCards,
          top: slide.topMember ? fillTemplate(t("recap.outro_top"), { name: slide.topMember }) : "",
        })}
      </p>
      <p style={{ ...body, opacity: 0.8 }}>{t("recap.outro_cta")}</p>
    </div>
  );
}

const recapIconBtn: CSSProperties = {
  border: "none",
  background: "rgba(0,0,0,0.35)",
  color: "#fff",
  borderRadius: 999,
  width: 40,
  height: 40,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};

const kicker: CSSProperties = {
  fontSize: 11,
  fontWeight: 900,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: "#f6e7a8",
};

const title: CSSProperties = {
  margin: 0,
  fontSize: 28,
  lineHeight: 1.1,
  fontWeight: 950,
};

const body: CSSProperties = {
  margin: 0,
  fontSize: 15,
  fontWeight: 700,
  lineHeight: 1.45,
  opacity: 0.92,
};

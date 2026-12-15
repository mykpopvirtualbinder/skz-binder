"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Download, Share2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useGlobal } from "../context/GlobalContext";
import type { YearbookAward, YearbookAwardId } from "@/lib/collection-yearbook";
import { drawBrandFooter, loadImageCors } from "./WesternWantedFrame";

type Props = {
  open: boolean;
  onClose: () => void;
};

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function labelKey(id: YearbookAwardId) {
  return `yearbook.awards.${id}`;
}

export default function CollectionYearbook({ open, onClose }: Props) {
  const { t } = useGlobal();
  const [awards, setAwards] = useState<YearbookAward[]>([]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [empty, setEmpty] = useState(false);
  const [sharing, setSharing] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    setEmpty(false);
    try {
      const res = await fetch("/api/me/yearbook", { headers: await authHeader() });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(t("yearbook.error"));
        setAwards([]);
        return;
      }
      setYear(Number(json?.year) || new Date().getFullYear());
      const next = Array.isArray(json?.awards) ? (json.awards as YearbookAward[]) : [];
      setAwards(next);
      setEmpty(Boolean(json?.empty) || next.length < 3);
    } catch {
      setError(t("yearbook.error"));
      setAwards([]);
    } finally {
      setBusy(false);
    }
  }, [t]);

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
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const buildPng = async (): Promise<Blob | null> => {
    const width = 1080;
    const height = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#141218";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 48px system-ui, -apple-system, sans-serif";
    ctx.fillText(t("yearbook.title").replace("{year}", String(year)), 64, 78);

    const gap = 24;
    const cols = 3;
    const cellW = (width - 64 * 2 - gap * 2) / cols;
    const imgH = cellW * 1.28;
    const startY = 110;

    for (let i = 0; i < Math.min(9, awards.length); i += 1) {
      const award = awards[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 64 + col * (cellW + gap);
      const y = startY + row * (imgH + 70);
      const img = await loadImageCors(award.imageUrl);
      if (img) {
        ctx.save();
        const r = 24;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + cellW, y, x + cellW, y + imgH, r);
        ctx.arcTo(x + cellW, y + imgH, x, y + imgH, r);
        ctx.arcTo(x, y + imgH, x, y, r);
        ctx.arcTo(x, y, x + cellW, y, r);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, x, y, cellW, imgH);
        ctx.restore();
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 22px system-ui, -apple-system, sans-serif";
      const label = t(labelKey(award.id));
      const tw = ctx.measureText(label).width;
      ctx.fillText(label, x + (cellW - tw) / 2, y + imgH + 30);
    }

    await drawBrandFooter(ctx, width, height);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  };

  const exportPng = async (mode: "share" | "download") => {
    if (!awards.length) return;
    setSharing(true);
    try {
      const blob = await buildPng();
      if (!blob) return;
      const file = new File([blob], `mkb-yearbook-${year}.png`, { type: "image/png" });
      const title = t("yearbook.title").replace("{year}", String(year));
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
      /* cancel */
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
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 12000,
        background: "rgba(8,6,12,0.78)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(440px, 100%)",
          maxHeight: "94vh",
          overflow: "auto",
          borderRadius: 24,
          background: "#141218",
          color: "#fff",
          boxShadow: "0 24px 80px rgba(0,0,0,0.5)",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "sticky",
            top: 0,
            zIndex: 2,
            display: "flex",
            justifyContent: "flex-end",
            gap: 8,
            padding: 12,
            background: "linear-gradient(#141218, rgba(20,18,24,0.85))",
          }}
        >
          <button
            type="button"
            onClick={() => void exportPng("download")}
            disabled={busy || sharing || empty}
            style={iconBtn}
            title={t("yearbook.download")}
          >
            <Download size={18} />
          </button>
          <button
            type="button"
            onClick={() => void exportPng("share")}
            disabled={busy || sharing || empty}
            style={iconBtn}
            title={t("yearbook.share")}
          >
            <Share2 size={18} />
          </button>
          <button type="button" data-kbd="cancel" onClick={onClose} aria-label={t("yearbook.close")} style={iconBtn}>
            <X size={18} />
          </button>
        </div>

        <div ref={stageRef} style={{ padding: "4px 18px 28px" }}>
          <h2 style={{ margin: "0 0 18px", fontSize: 24, fontWeight: 950, lineHeight: 1.15, textAlign: "center" }}>
            {t("yearbook.title").replace("{year}", String(year))}
          </h2>

          {busy ? (
            <p style={{ textAlign: "center", fontWeight: 800 }}>{t("yearbook.loading")}</p>
          ) : error ? (
            <p style={{ textAlign: "center", fontWeight: 800 }}>{error}</p>
          ) : empty ? (
            <p style={{ textAlign: "center", fontWeight: 800, padding: 12 }}>{t("yearbook.empty")}</p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
              {awards.slice(0, 9).map((award) => (
                <div key={award.id} style={{ display: "grid", gap: 8, justifyItems: "center" }}>
                  <img
                    src={award.imageUrl}
                    alt=""
                    style={{
                      width: "100%",
                      aspectRatio: "3 / 4",
                      objectFit: "cover",
                      borderRadius: 16,
                      background: "#2a2430",
                    }}
                  />
                  <div style={{ fontWeight: 850, fontSize: 11, textAlign: "center", lineHeight: 1.25 }}>
                    {t(labelKey(award.id))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: 18, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <img src="/icons/icon-192.png" alt="" width={22} height={22} style={{ borderRadius: 6 }} />
            <span style={{ fontSize: 12, fontWeight: 800, color: "rgba(255,255,255,0.55)" }}>mykpopbinder.com</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const iconBtn: CSSProperties = {
  border: "none",
  background: "rgba(255,255,255,0.12)",
  color: "#fff",
  width: 40,
  height: 40,
  borderRadius: 999,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};

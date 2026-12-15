"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Download, Share2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useGlobal } from "../context/GlobalContext";
import type { YearbookAward, YearbookAwardId, YearbookIso } from "@/lib/collection-yearbook";
import WesternWantedFrame, {
  drawBrandFooter,
  drawWantedPosterOnCanvas,
  loadImageCors,
} from "./WesternWantedFrame";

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
  const [iso, setIso] = useState<YearbookIso | null>(null);
  const [candidates, setCandidates] = useState<YearbookIso[]>([]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [empty, setEmpty] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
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
      setIso((json?.iso as YearbookIso) || null);
      setCandidates(Array.isArray(json?.isoCandidates) ? (json.isoCandidates as YearbookIso[]) : []);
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
        if (pickerOpen) setPickerOpen(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, pickerOpen]);

  const saveIso = async (itemId: number) => {
    const pick = candidates.find((c) => c.itemId === itemId) || null;
    if (pick) setIso(pick);
    setPickerOpen(false);
    try {
      await fetch("/api/me/iso", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ itemId }),
      });
    } catch {
      /* ignore — preview already updated */
    }
  };

  const buildPng = async (): Promise<Blob | null> => {
    const width = 1080;
    const height = iso ? 1680 : 1350;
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

    let startY = 110;
    if (iso) {
      const posterW = 420;
      const posterH = posterW * 1.42;
      const posterX = (width - posterW) / 2;
      await drawWantedPosterOnCanvas(ctx, {
        x: posterX,
        y: startY,
        w: posterW,
        h: posterH,
        photoUrl: iso.imageUrl,
        name: iso.member || iso.itemName || "ISO",
        tone: "iso",
      });
      startY += posterH + 36;
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(t("yearbook.iso_badge"), width / 2, startY - 12);
      ctx.textAlign = "left";
    }

    const gap = 24;
    const cols = 3;
    const cellW = (width - 64 * 2 - gap * 2) / cols;
    const imgH = cellW * 1.28;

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
    if (!awards.length && !iso) return;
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
            disabled={busy || sharing || (empty && !iso)}
            style={iconBtn}
            title={t("yearbook.download")}
          >
            <Download size={18} />
          </button>
          <button
            type="button"
            onClick={() => void exportPng("share")}
            disabled={busy || sharing || (empty && !iso)}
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
          ) : (
            <>
              <section style={{ marginBottom: 22 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                  <h3 style={{ margin: 0, fontSize: 14, fontWeight: 900 }}>{t("yearbook.iso_title")}</h3>
                  {candidates.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setPickerOpen((v) => !v)}
                      style={{
                        border: "1px solid rgba(255,255,255,0.2)",
                        background: "rgba(255,255,255,0.08)",
                        color: "#fff",
                        borderRadius: 999,
                        padding: "6px 12px",
                        fontWeight: 800,
                        fontSize: 11,
                        cursor: "pointer",
                      }}
                    >
                      {t("yearbook.iso_pick")}
                    </button>
                  ) : null}
                </div>

                {iso ? (
                  <div style={{ width: "min(260px, 100%)", margin: "0 auto", aspectRatio: "3 / 4.2" }}>
                    <WesternWantedFrame name={iso.member || iso.itemName || "ISO"} variant="modal" tone="iso">
                      <img
                        src={iso.imageUrl}
                        alt=""
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      />
                    </WesternWantedFrame>
                  </div>
                ) : (
                  <p style={{ textAlign: "center", fontWeight: 700, fontSize: 13, color: "rgba(255,255,255,0.65)", margin: 0 }}>
                    {t("yearbook.iso_empty")}
                  </p>
                )}

                {pickerOpen && candidates.length > 0 ? (
                  <div
                    style={{
                      marginTop: 12,
                      display: "grid",
                      gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                      gap: 8,
                      maxHeight: 180,
                      overflow: "auto",
                      padding: 8,
                      borderRadius: 14,
                      background: "rgba(255,255,255,0.06)",
                    }}
                  >
                    {candidates.map((c) => (
                      <button
                        key={c.itemId}
                        type="button"
                        data-kbd="confirm"
                        onClick={() => void saveIso(c.itemId)}
                        style={{
                          border: iso?.itemId === c.itemId ? "2px solid #f6e7a8" : "2px solid transparent",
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
              </section>

              {empty && !iso ? (
                <p style={{ textAlign: "center", fontWeight: 800, padding: 12 }}>{t("yearbook.empty")}</p>
              ) : awards.length ? (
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
              ) : null}
            </>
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

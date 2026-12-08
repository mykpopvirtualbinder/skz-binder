"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { useGlobal } from "../context/GlobalContext";
import {
  disableWebPush,
  enableWebPush,
  getPushSubscription,
  notificationPermission,
} from "@/lib/push-client";
import { supabase } from "@/lib/supabase";

type Props = {
  compact?: boolean;
};

export default function PushNotificationsCard({ compact }: Props) {
  const { t, profile } = useGlobal();
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = async () => {
    setPerm(notificationPermission());
    const sub = await getPushSubscription();
    setEnabled(Boolean(sub));
  };

  useEffect(() => {
    void refresh();
  }, [profile?.id]);

  if (!profile?.id) return null;

  const toggle = async () => {
    setBusy(true);
    setMsg(null);
    try {
      if (enabled) {
        await disableWebPush();
        setEnabled(false);
        setMsg(t("pwa.push_disabled"));
      } else {
        const res = await enableWebPush();
        if (!res.ok) {
          setMsg(
            res.error === "denied"
              ? t("pwa.push_denied")
              : res.error === "unsupported"
                ? t("pwa.push_unsupported")
                : t("pwa.push_error"),
          );
          await refresh();
          return;
        }
        setEnabled(true);
        setMsg(t("pwa.push_enabled"));
        // Prueba silenciosa: no bloquea si falla.
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token) {
          void fetch("/api/push/test", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      }
    } finally {
      setBusy(false);
      setPerm(notificationPermission());
    }
  };

  return (
    <div
      style={{
        marginBottom: compact ? 0 : 20,
        padding: compact ? "12px 14px" : 16,
        borderRadius: 16,
        border: "1px solid var(--color-border)",
        background: "var(--bg-soft)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: "var(--bg-card)",
            border: "1px solid var(--color-border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {enabled ? <Bell size={18} color="var(--color-primary)" /> : <BellOff size={18} color="var(--text-muted)" />}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 14 }}>{t("pwa.push_title")}</div>
          <p style={{ margin: "2px 0 0", fontSize: 12, fontWeight: 600, color: "var(--text-muted)", lineHeight: 1.35 }}>
            {t("pwa.push_body")}
          </p>
        </div>
      </div>
      <button
        type="button"
        data-kbd="confirm"
        disabled={busy || perm === "unsupported"}
        onClick={() => void toggle()}
        style={{
          alignSelf: "flex-start",
          padding: "8px 14px",
          borderRadius: 12,
          border: "none",
          background: enabled ? "var(--bg-card)" : "var(--color-primary)",
          color: enabled ? "var(--text-main)" : "#111",
          outline: enabled ? "1px solid var(--color-border)" : "none",
          fontWeight: 900,
          fontSize: 13,
          cursor: busy ? "wait" : "pointer",
          opacity: busy || perm === "unsupported" ? 0.7 : 1,
        }}
      >
        {busy ? t("common.sending") : enabled ? t("pwa.push_disable") : t("pwa.push_enable")}
      </button>
      {msg ? (
        <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "var(--text-main)" }}>{msg}</p>
      ) : null}
    </div>
  );
}

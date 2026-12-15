"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Share, Smartphone, X } from "lucide-react";
import { useGlobal } from "../context/GlobalContext";
import { enableWebPush, notificationPermission, reconcileAppBadgeOnForeground } from "@/lib/push-client";

const STORAGE_KEY = "mkb:a2hs-dismissed";
const PUSH_PROMPT_KEY = "mkb:push-prompt-dismissed";
const DISMISS_DAYS = 21;
const REQUEST_EVENT = "mkb:request-a2hs";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __mkbDeferredInstall?: BeforeInstallPromptEvent | null;
    __mkbPromptInstall?: () => Promise<boolean>;
  }
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return true;
  const mq = window.matchMedia?.("(display-mode: standalone)")?.matches;
  const ios = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mq || ios);
}

function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const webkit = /WebKit/i.test(ua);
  const notOther = !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  return iOS && webkit && notOther;
}

function wasDismissedRecently(key: string): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return false;
    const at = Number(raw);
    if (!Number.isFinite(at)) return false;
    return Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function markDismissed(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {
    /* ignore */
  }
}

export default function AddToHomeScreen() {
  const { t, profile } = useGlobal();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIos, setShowIos] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<"install" | "push">("install");
  const deferredRef = useRef<BeforeInstallPromptEvent | null>(null);

  const runNativeInstall = async (): Promise<boolean> => {
    const event = deferredRef.current || window.__mkbDeferredInstall || null;
    if (!event) {
      if (isIosSafari()) {
        setShowIos(true);
        setMode("install");
        setVisible(true);
      }
      return false;
    }
    try {
      await event.prompt();
      const choice = await event.userChoice;
      deferredRef.current = null;
      window.__mkbDeferredInstall = null;
      setDeferred(null);
      markDismissed(STORAGE_KEY);
      setVisible(false);
      if (choice.outcome === "accepted" && profile?.id && notificationPermission() === "default") {
        window.setTimeout(() => {
          if (wasDismissedRecently(PUSH_PROMPT_KEY)) return;
          setMode("push");
          setVisible(true);
        }, 900);
      }
      return choice.outcome === "accepted";
    } catch {
      return false;
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const onForeground = () => {
      if (document.visibilityState === "hidden") return;
      void reconcileAppBadgeOnForeground();
    };
    void reconcileAppBadgeOnForeground();
    document.addEventListener("visibilitychange", onForeground);
    window.addEventListener("focus", onForeground);
    window.addEventListener("pageshow", onForeground);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      deferredRef.current = bip;
      window.__mkbDeferredInstall = bip;
      setDeferred(bip);
      if (!isStandalone() && !wasDismissedRecently(STORAGE_KEY)) {
        setMode("install");
        setShowIos(false);
        setVisible(true);
      }
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);

    window.__mkbPromptInstall = () => runNativeInstall();

    const onRequest = () => {
      void runNativeInstall().then((ok) => {
        if (!ok && isIosSafari()) {
          setShowIos(true);
          setMode("install");
          setVisible(true);
        } else if (!ok && !deferredRef.current) {
          setMode("install");
          setShowIos(false);
          setVisible(true);
        }
      });
    };
    window.addEventListener(REQUEST_EVENT, onRequest);

    const timer = window.setTimeout(() => {
      if (isStandalone()) {
        if (
          profile?.id &&
          notificationPermission() === "default" &&
          !wasDismissedRecently(PUSH_PROMPT_KEY)
        ) {
          setMode("push");
          setVisible(true);
        }
        return;
      }
      if (wasDismissedRecently(STORAGE_KEY)) return;
      if (isIosSafari()) {
        setShowIos(true);
        setMode("install");
        setVisible(true);
      } else if (deferredRef.current) {
        setMode("install");
        setVisible(true);
      }
    }, 1600);

    return () => {
      document.removeEventListener("visibilitychange", onForeground);
      window.removeEventListener("focus", onForeground);
      window.removeEventListener("pageshow", onForeground);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener(REQUEST_EVENT, onRequest);
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- prompt helpers use latest refs
  }, [profile?.id]);

  if (!visible) return null;
  if (mode === "install" && isStandalone()) return null;

  const dismiss = () => {
    if (mode === "push") markDismissed(PUSH_PROMPT_KEY);
    else markDismissed(STORAGE_KEY);
    setVisible(false);
  };

  const install = async () => {
    const ok = await runNativeInstall();
    if (!ok && isIosSafari()) {
      /* instrucciones visibles */
      return;
    }
    if (!ok) dismiss();
  };

  const enablePush = async () => {
    const res = await enableWebPush();
    markDismissed(PUSH_PROMPT_KEY);
    setVisible(false);
    if (!res.ok && res.error === "denied") {
      /* el usuario denegó el permiso del navegador */
    }
  };

  return (
    <div
      role="dialog"
      aria-label={mode === "push" ? t("pwa.push_title") : t("pwa.install_title")}
      style={{
        position: "fixed",
        left: 12,
        right: 12,
        bottom: "calc(12px + env(safe-area-inset-bottom, 0px) + var(--mobile-tabbar-h, 0px))",
        zIndex: 1350,
        maxWidth: 440,
        margin: "0 auto",
        background: "var(--bg-card)",
        color: "var(--text-main)",
        border: "1px solid var(--color-border)",
        borderRadius: 18,
        boxShadow: "0 16px 40px var(--shadow-card)",
        padding: "14px 14px 12px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: "var(--bg-soft)",
            border: "1px solid var(--color-border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {mode === "push" ? (
            <Bell size={20} color="var(--color-primary)" />
          ) : (
            <Smartphone size={20} color="var(--color-primary)" />
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 950, fontSize: 15, lineHeight: 1.25 }}>
            {mode === "push" ? t("pwa.push_title") : t("pwa.install_title")}
          </div>
          <p style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 600, color: "var(--text-muted)", lineHeight: 1.4 }}>
            {mode === "push"
              ? t("pwa.push_prompt_body")
              : showIos
                ? t("pwa.install_ios_body")
                : deferred
                  ? t("pwa.install_body")
                  : t("pwa.install_manual")}
          </p>
          {mode === "install" && showIos ? (
            <p
              style={{
                margin: "8px 0 0",
                fontSize: 12,
                fontWeight: 700,
                color: "var(--text-main)",
                display: "flex",
                alignItems: "center",
                gap: 6,
                lineHeight: 1.35,
              }}
            >
              <Share size={14} color="var(--color-primary)" />
              {t("pwa.install_ios_steps")}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          data-kbd="cancel"
          onClick={dismiss}
          aria-label={t("common.close")}
          style={{
            width: 32,
            height: 32,
            borderRadius: 10,
            border: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            color: "var(--text-main)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
            padding: 0,
          }}
        >
          <X size={16} />
        </button>
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button
          type="button"
          data-kbd="cancel"
          onClick={dismiss}
          style={{
            padding: "8px 12px",
            borderRadius: 12,
            border: "1px solid var(--color-border)",
            background: "var(--bg-soft)",
            color: "var(--text-main)",
            fontWeight: 800,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          {t("pwa.later")}
        </button>
        {mode === "push" ? (
          <button
            type="button"
            data-kbd="confirm"
            onClick={() => void enablePush()}
            style={{
              padding: "8px 14px",
              borderRadius: 12,
              border: "none",
              background: "var(--color-primary)",
              color: "#111",
              fontWeight: 900,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {t("pwa.push_enable")}
          </button>
        ) : deferred ? (
          <button
            type="button"
            data-kbd="confirm"
            onClick={() => void install()}
            style={{
              padding: "8px 14px",
              borderRadius: 12,
              border: "none",
              background: "var(--color-primary)",
              color: "#111",
              fontWeight: 900,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {t("pwa.install_cta")}
          </button>
        ) : showIos ? (
          <button
            type="button"
            data-kbd="confirm"
            onClick={dismiss}
            style={{
              padding: "8px 14px",
              borderRadius: 12,
              border: "none",
              background: "var(--color-primary)",
              color: "#111",
              fontWeight: 900,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {t("pwa.got_it")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Dispara el diálogo nativo de instalación (Chrome/Edge/Android) o el banner iOS. */
export function requestAddToHomeScreen() {
  if (typeof window === "undefined") return;
  if (typeof window.__mkbPromptInstall === "function") {
    void window.__mkbPromptInstall();
    return;
  }
  window.dispatchEvent(new Event(REQUEST_EVENT));
}

"use client";

import { useEffect, useState } from "react";

type Tip = {
  text: string;
  left: number;
  top: number;
  place: "above" | "below";
};

const SKIP = "input, textarea, [contenteditable='true'], [data-overflow-tip='off']";

function visibleText(el: HTMLElement) {
  if (el instanceof HTMLSelectElement) {
    return (el.selectedOptions[0]?.textContent || "").replace(/\s+/g, " ").trim();
  }
  return (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
}

function lineClamp(style: CSSStyleDeclaration) {
  const raw = style.webkitLineClamp || style.getPropertyValue("-webkit-line-clamp");
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

let measureCtx: CanvasRenderingContext2D | null = null;

function textWidth(text: string, font: string) {
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return 0;
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
}

function selectClipsText(el: HTMLSelectElement) {
  const text = (el.selectedOptions[0]?.textContent || "").replace(/\s+/g, " ").trim();
  if (!text) return false;
  const style = getComputedStyle(el);
  const font = style.font && style.font !== "" ? style.font : `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const padL = Number.parseFloat(style.paddingLeft) || 0;
  const padR = Number.parseFloat(style.paddingRight) || 0;
  const reserveRight = padR >= 18 ? padR : padR + 18;
  return textWidth(text, font) > el.clientWidth - padL - reserveRight - 1;
}

function clipsOwnText(el: HTMLElement) {
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  if (el instanceof HTMLSelectElement) return selectClipsText(el);

  const ellipsis = style.textOverflow === "ellipsis";
  const nowrap = style.whiteSpace === "nowrap" || style.whiteSpace === "pre";
  const clamped = lineClamp(style) > 0;
  const overflowXHidden =
    style.overflowX === "hidden" ||
    style.overflowX === "clip" ||
    style.overflow === "hidden" ||
    style.overflow === "clip";

  if (!clamped && !ellipsis && !(nowrap && overflowXHidden)) return false;

  if (clamped) return el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
  return el.scrollWidth > el.clientWidth + 1;
}

function isSkipped(el: Element) {
  return Boolean(el.closest(SKIP));
}

function firstClippedDescendant(root: HTMLElement) {
  const nodes = root.querySelectorAll<HTMLElement>("*");
  for (const node of nodes) {
    if (isSkipped(node)) continue;
    if (clipsOwnText(node) && visibleText(node)) return node;
  }
  return null;
}

function truncatedFrom(start: EventTarget | null) {
  const origin = start instanceof HTMLElement ? start : start instanceof Node ? start.parentElement : null;
  if (!origin || isSkipped(origin)) return null;

  let el: HTMLElement | null = origin;
  while (el && el !== document.body) {
    if (isSkipped(el)) return null;
    if (clipsOwnText(el) && visibleText(el)) return el;
    el = el.parentElement;
  }

  if (origin.clientHeight <= 80 && origin.clientWidth <= 520) {
    return firstClippedDescendant(origin);
  }
  return null;
}

function placeTip(el: HTMLElement, text: string): Tip {
  const rect = el.getBoundingClientRect();
  const width = Math.min(360, window.innerWidth - 16);
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  const below = rect.bottom + 8;
  const place = below + 72 > window.innerHeight && rect.top > 88 ? "above" : "below";
  return {
    text,
    left,
    top: place === "below" ? below : rect.top - 8,
    place,
  };
}

function isCoarsePointer() {
  return window.matchMedia("(hover: none), (pointer: coarse)").matches;
}

export default function OverflowTipHost() {
  const [tip, setTip] = useState<Tip | null>(null);

  useEffect(() => {
    let anchor: HTMLElement | null = null;

    const hide = () => {
      anchor = null;
      setTip(null);
    };

    const show = (el: HTMLElement) => {
      const text = visibleText(el);
      if (!text) {
        hide();
        return;
      }
      anchor = el;
      setTip(placeTip(el, text));
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === "touch" || isCoarsePointer()) return;
      const found = truncatedFrom(event.target);
      if (!found) {
        if (anchor && event.target instanceof Node && !anchor.contains(event.target)) hide();
        return;
      }
      if (found !== anchor) show(found);
    };

    const onPointerOut = (event: PointerEvent) => {
      if (event.pointerType === "touch" || isCoarsePointer() || !anchor) return;
      const next = event.relatedTarget;
      if (next instanceof Node && (anchor.contains(next) || truncatedFrom(next) === anchor)) return;
      hide();
    };

    const onClick = (event: MouseEvent) => {
      if (!isCoarsePointer()) return;
      const target = event.target;
      if (!(target instanceof Element)) {
        hide();
        return;
      }

      const found = truncatedFrom(target);
      if (!found) {
        hide();
        return;
      }
      if (found instanceof HTMLSelectElement) return;
      if (anchor === found) {
        hide();
        return;
      }
      show(found);
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !anchor) return;
      event.preventDefault();
      event.stopPropagation();
      hide();
    };

    document.addEventListener("pointerover", onPointerOver);
    document.addEventListener("pointerout", onPointerOut);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerout", onPointerOut);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);

  if (!tip) return null;

  return (
    <div
      role="tooltip"
      className="overflow-tip"
      style={{
        left: tip.left,
        top: tip.top,
        transform: tip.place === "above" ? "translateY(-100%)" : undefined,
      }}
    >
      {tip.text}
    </div>
  );
}

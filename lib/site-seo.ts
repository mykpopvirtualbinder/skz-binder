import type { Metadata } from "next";

export const SITE_URL = "https://www.mykpopbinder.com";
export const SITE_NAME = "My K-pop Binder";
/** Título principal: keyword + marca (≈55–60 caracteres). */
export const SITE_TITLE = "Binder de photocards K-pop | My K-pop Binder";
export const SITE_DESCRIPTION =
  "Organiza tu colección de photocards K-pop, completa álbumes e inclusiones, y compra, vende o intercambia (WTS/WTT) en el market. De fans para fans.";

export const SITE_OG_IMAGE = "/opengraph-image";
export const SITE_LOCALE = "es_ES";

/** Código público de Google Search Console (meta tag). No es secreto: va en el HTML. */
export function getGoogleSiteVerification(): string | undefined {
  const raw =
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() ||
    process.env.GOOGLE_SITE_VERIFICATION?.trim() ||
    "RgSjRmeWkxxldTVL3yZL-MGBmbFxshvBHC-UikOJj6g";
  return raw || undefined;
}

export const SITE_KEYWORDS = [
  "binder photocards kpop",
  "photocards kpop",
  "binder digital kpop",
  "colección photocards",
  "stray kids photocards",
  "market photocards",
  "WTS WTT kpop",
  "vender photocards",
  "intercambiar photocards",
  "álbumes kpop",
  "inclusiones kpop",
  "POB kpop",
  "merch kpop",
  "catálogo photocards",
  "My K-pop Binder",
];

export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return normalized === "/" ? SITE_URL : `${SITE_URL}${normalized}`;
}

export function pageMeta(
  path: string,
  title: string,
  description: string,
  extras?: { noIndex?: boolean; ogImage?: string },
): Metadata {
  const url = absoluteUrl(path);
  const image = absoluteUrl(extras?.ogImage || SITE_OG_IMAGE);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: SITE_LOCALE,
      siteName: SITE_NAME,
      title,
      description,
      url,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    robots: extras?.noIndex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}

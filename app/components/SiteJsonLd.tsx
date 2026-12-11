import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/site-seo";

function jsonLd(data: unknown) {
  // Evita que un "<" en texto cierre el script.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const FAQ = [
  {
    q: "¿Qué significan las siglas WTS, WTT y OTW?",
    a: "WTS es Want To Sell, para vender. WTT es Want To Trade, para intercambiar. OTW es On The Way, para cartas que ya están de camino.",
  },
  {
    q: "¿Cómo añado una photocard que no está en el catálogo?",
    a: "Con la photocard personalizada subes tu foto y completas los datos. También puedes crear tu propio grupo y, si lo tienes digitalizado, enviarlo para sumarlo al catálogo.",
  },
  {
    q: "¿Puedo comprar e intercambiar photocards?",
    a: "Sí. En el market publicas WTS y WTT y contactas con otros coleccionistas. El envío y el estado de la carta los acuerda quien vende.",
  },
  {
    q: "¿Qué es My K-pop Binder?",
    a: "Es un binder digital de photocards K-pop para organizar tu colección, completar álbumes e inclusiones, y conectar con otros fans en el market y la comunidad.",
  },
  {
    q: "¿Es gratis usar My K-pop Binder?",
    a: "Sí, puedes empezar gratis. Hay ventajas VIP opcionales en la tienda si quieres más funciones.",
  },
];

export default function SiteJsonLd() {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "OnlineBusiness"],
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/branding/logo.png"),
        },
        image: absoluteUrl("/branding/logo.png"),
        email: "info@mykpopbinder.com",
        description: SITE_DESCRIPTION,
        foundingDate: "2024",
        sameAs: ["https://www.instagram.com/mykpopbinder"],
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: "info@mykpopbinder.com",
          availableLanguage: ["es", "en"],
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        alternateName: ["MyKpopBinder", "MKB", "My Kpop Binder"],
        description: SITE_DESCRIPTION,
        inLanguage: ["es", "en"],
        publisher: { "@id": `${SITE_URL}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/library?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#app`,
        name: SITE_NAME,
        url: SITE_URL,
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Web, iOS, Android",
        browserRequirements: "Requires JavaScript. Requires HTML5.",
        description: SITE_DESCRIPTION,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "EUR",
          availability: "https://schema.org/InStock",
        },
        featureList: [
          "Binder digital de photocards K-pop",
          "Catálogo de álbumes, POBs e inclusiones",
          "Market WTS y WTT",
          "Merch y álbumes",
          "Fanart y Fanzone",
          "Grupos creados por la comunidad",
        ],
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        url: SITE_URL,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#app` },
        primaryImageOfPage: absoluteUrl("/branding/logo.png"),
        inLanguage: "es",
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(graph) }}
    />
  );
}

export function FaqJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

export function BreadcrumbJsonLd({
  items,
}: {
  items: Array<{ name: string; path: string }>;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

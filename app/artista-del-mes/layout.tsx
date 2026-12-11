import { BreadcrumbJsonLd } from "../components/SiteJsonLd";
import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/artista-del-mes",
  "Artista del mes K-pop",
  "Descubre al artista del mes en My K-pop Binder: historia, datos curiosos y muro de la comunidad.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Inicio", path: "/" },
          { name: "Artista del mes", path: "/artista-del-mes" },
        ]}
      />
      {children}
    </>
  );
}

import { BreadcrumbJsonLd } from "../components/SiteJsonLd";
import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/binders",
  "Binders y estanterías de photocards",
  "Crea binders digitales y estanterías de álbumes: organiza stock, personaliza vitrinas y luce tu colección K-pop.",
);
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Inicio", path: "/" },
          { name: "Binders", path: "/binders" },
        ]}
      />
      {children}
    </>
  );
}

import { BreadcrumbJsonLd } from "../components/SiteJsonLd";
import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/about",
  "Quiénes somos",
  "La historia de My K-pop Binder: tres fans que construyeron un binder digital de photocards K-pop para la comunidad.",
);

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Inicio", path: "/" },
          { name: "Quiénes somos", path: "/about" },
        ]}
      />
      {children}
    </>
  );
}

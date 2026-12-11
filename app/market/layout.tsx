import { BreadcrumbJsonLd } from "../components/SiteJsonLd";
import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/market",
  "Market de photocards K-pop WTS WTT",
  "Compra, vende e intercambia photocards K-pop. Publica WTS y WTT y encuentra a quien tiene la carta que te falta.",
);
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Inicio", path: "/" },
          { name: "Market", path: "/market" },
        ]}
      />
      {children}
    </>
  );
}

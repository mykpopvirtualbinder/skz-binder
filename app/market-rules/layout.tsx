import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/market-rules",
  "Reglas del market de photocards",
  "Normas para comprar, vender e intercambiar photocards (WTS/WTT) con seguridad en My K-pop Binder.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

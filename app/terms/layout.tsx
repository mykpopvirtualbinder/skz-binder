import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/terms",
  "Términos y condiciones",
  "Condiciones de uso de My K-pop Binder: cuenta, comunidad, market y responsabilidad del servicio.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

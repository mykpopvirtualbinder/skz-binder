import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/copyright",
  "Aviso de copyright",
  "Información de derechos de autor y propiedad intelectual en My K-pop Binder.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

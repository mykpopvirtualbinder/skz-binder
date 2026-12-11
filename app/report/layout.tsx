import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/report",
  "Reportar abuso",
  "Formulario para reportar abuso o contenido ilegal en My K-pop Binder.",
  { noIndex: true },
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

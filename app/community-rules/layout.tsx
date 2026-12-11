import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/community-rules",
  "Normas de la comunidad",
  "Reglas de convivencia en My K-pop Binder: respeto, contenidos y uso del fanzone, fanart y perfiles.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

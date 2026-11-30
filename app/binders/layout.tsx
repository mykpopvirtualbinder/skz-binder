import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/binders",
  "Mis estanterías de binders y álbumes",
  "Decora tus estanterías de binders y álbumes, gestiona el stock y personaliza el look estilo vitrina.",
);
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

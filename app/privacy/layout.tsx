import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/privacy",
  "Privacidad y cookies",
  "Cómo My K-pop Binder trata tus datos, cookies y preferencias de privacidad.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

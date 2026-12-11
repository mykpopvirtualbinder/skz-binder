import { pageMeta } from "@/lib/site-seo";

export const metadata = pageMeta(
  "/anti-scam",
  "Política anti-fraude",
  "Consejos y política anti-estafa para trades y ventas de photocards en My K-pop Binder.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

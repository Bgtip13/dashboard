import { requireTab } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireTab("order");
  return children;
}

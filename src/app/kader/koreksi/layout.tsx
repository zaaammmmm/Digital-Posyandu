import { requirePageContext } from "@/lib/auth/page-context";

/** Pagar tambahan di sisi server: halaman ini khusus satu role (di bawah layout /kader). */
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requirePageContext(["health_worker"]);
  return <>{children}</>;
}

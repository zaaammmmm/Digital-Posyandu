import Shell from "../../components/Shell.tsx";
import { Guard } from "../../context/Auth.tsx";
import { requirePageContext } from "@/lib/auth/page-context";
import { toUiRole } from "@/lib/auth/role-routes";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requirePageContext(["posyandu_admin", "system_admin"]);
  return (
    <Guard allow={["admin"]} serverRole={toUiRole(role)}>
      <Shell kind="admin">{children}</Shell>
    </Guard>
  );
}

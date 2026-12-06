import Shell from "../../components/Shell.tsx";
import { Guard } from "../../context/Auth.tsx";
import { requirePageContext } from "@/lib/auth/page-context";
import { toUiRole } from "@/lib/auth/role-routes";

export default async function CadreLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requirePageContext(["cadre", "health_worker"]);
  return (
    <Guard allow={["cadre", "midwife"]} serverRole={toUiRole(role)}>
      <Shell kind="cadre">{children}</Shell>
    </Guard>
  );
}

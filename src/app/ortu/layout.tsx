import Shell from "../../components/Shell.tsx";
import { Guard } from "../../context/Auth.tsx";
import { requirePageContext } from "@/lib/auth/page-context";
import { toUiRole } from "@/lib/auth/role-routes";

export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requirePageContext(["parent"]);
  return (
    <Guard allow={["parent"]} serverRole={toUiRole(role)}>
      <Shell kind="parent">{children}</Shell>
    </Guard>
  );
}

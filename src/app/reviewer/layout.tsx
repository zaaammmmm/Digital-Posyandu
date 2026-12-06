import Shell from "../../components/Shell.tsx";
import { Guard } from "../../context/Auth.tsx";
import { requirePageContext } from "@/lib/auth/page-context";
import { toUiRole } from "@/lib/auth/role-routes";

export default async function ReviewerLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requirePageContext(["content_reviewer"]);
  return (
    <Guard allow={["reviewer"]} serverRole={toUiRole(role)}>
      <Shell kind="reviewer">{children}</Shell>
    </Guard>
  );
}

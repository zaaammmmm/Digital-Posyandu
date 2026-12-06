import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminDb } from "@/lib/firebase/admin";
import { requirePageSession } from "@/lib/auth/page-session";
import { SESSION_EXPIRED_PATH, homeForRole } from "@/lib/auth/role-routes";
import type { Role } from "@/types/verification";

export type PageContext = { uid: string; posyanduId: string; role: Role };

const ROLES: Role[] = ["parent", "cadre", "health_worker", "posyandu_admin", "content_reviewer", "system_admin"];

const resolveActiveContext = cache(async (): Promise<PageContext> => {
  const session = await requirePageSession();
  const posyanduId = (await cookies()).get("active_posyandu")?.value;
  if (!posyanduId) redirect(SESSION_EXPIRED_PATH);
  const snap = await adminDb.collection("memberships").doc(`${session.uid}_${posyanduId}`).get();
  const m = snap.data();
  if (!snap.exists || !m || m.userId !== session.uid || m.posyanduId !== posyanduId
      || m.status !== "active" || !ROLES.includes(m.role)) redirect(SESSION_EXPIRED_PATH);
  const role = m.role as Role;
  return { uid: session.uid, posyanduId, role };
});

/**
 * Server-side page guard: resolves the session cookie and the active tenant
 * membership. The role always comes from the membership document, never from a
 * cookie or request value. Users with another role are sent to their own home;
 * roles without an available UI are sent back to the login page.
 */
export async function requirePageContext(allowedRoles?: Role[]): Promise<PageContext> {
  const ctx = await resolveActiveContext();
  if (allowedRoles && !allowedRoles.includes(ctx.role)) redirect(homeForRole(ctx.role) ?? SESSION_EXPIRED_PATH);
  return ctx;
}

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuth } from "@/lib/firebase/admin";
import { SESSION_EXPIRED_PATH } from "@/lib/auth/role-routes";

export async function requirePageSession() {
  const cookieStore = await cookies();
  const session = cookieStore.get("__session")?.value;
  if (!session) redirect(SESSION_EXPIRED_PATH);
  try {
    return await adminAuth.verifySessionCookie(session, true);
  } catch {
    redirect(SESSION_EXPIRED_PATH);
  }
}

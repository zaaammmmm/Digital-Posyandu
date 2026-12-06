import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";

function maskEmail(email: unknown) {
  const [local = "", domain = ""] = String(email || "").split("@");
  if (!local || !domain) return "";
  return `${local.slice(0, 1)}${"•".repeat(Math.min(Math.max(local.length - 1, 2), 6))}@${domain}`;
}

/** Daftar wali (membership parent aktif) pada Posyandu aktif, untuk menautkan wali ke anak. */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["cadre", "posyandu_admin"]);
  if (isAuthError(auth)) return auth;
  const snap = await adminDb.collection("memberships")
    .where("posyanduId", "==", auth.posyanduId).where("role", "==", "parent").where("status", "==", "active").limit(200).get();
  const users = await Promise.all(snap.docs.map(d => adminDb.collection("users").doc(String(d.data().userId)).get()));
  const items = users.map(u => ({ uid: u.id, name: String(u.data()?.displayName || "Wali"), email: maskEmail(u.data()?.email) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

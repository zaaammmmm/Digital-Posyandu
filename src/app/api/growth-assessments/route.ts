import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["parent", "cadre", "health_worker", "posyandu_admin"]);
  if (isAuthError(auth)) return auth;
  const childId = req.nextUrl.searchParams.get("childId");
  if (!childId) return NextResponse.json({ error: "childId wajib diisi" }, { status: 400 });
  const child = await adminDb.collection("children").doc(childId).get();
  if (!child.exists || child.data()?.posyanduId !== auth.posyanduId) {
    return NextResponse.json({ error: "Anak tidak ditemukan" }, { status: 404 });
  }
  if (auth.role === "parent" && !(child.data()?.guardianUids || []).includes(auth.uid)) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }
  const snap = await adminDb.collection("growth_assessments")
    .where("posyanduId", "==", auth.posyanduId)
    .where("childId", "==", childId)
    .limit(100)
    .get();
  const items = snap.docs
    .map(doc => ({ id: doc.id, ...doc.data() }))
    .sort((a: Record<string, unknown>, b: Record<string, unknown>) =>
      String(b.calculatedAt || "").localeCompare(String(a.calculatedAt || "")));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

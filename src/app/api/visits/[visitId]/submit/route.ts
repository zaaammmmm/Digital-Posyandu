import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { writeAuditLog } from "@/lib/audit/audit-logger";

export async function POST(req: NextRequest, context: { params: Promise<{ visitId: string }> }) {
  const auth = await requireAuth(req, ["cadre", "health_worker"]);
  if (isAuthError(auth)) return auth;
  const { visitId } = await context.params;
  const visitRef = adminDb.collection("visits").doc(visitId);
  const measSnap = await adminDb.collection("anthropometry_measurements").where("visitId", "==", visitId).get();
  const now = new Date().toISOString();
  const outcome = await adminDb.runTransaction(async tx => {
    const snap = await tx.get(visitRef);
    if (!snap.exists || snap.data()?.posyanduId !== auth.posyanduId) return "NOT_FOUND";
    const before = snap.data()!;
    if (before.verificationStatus !== "draft") return "NOT_DRAFT";
    tx.update(visitRef, { verificationStatus: "pending_verification", updatedAt: now });
    for (const doc of measSnap.docs) {
      if (!doc.data().supersededAt) {
        tx.update(doc.ref, { verificationStatus: "pending_verification", updatedAt: now });
      }
    }
    await writeAuditLog({
      actorUserId: auth.uid, action: "SUBMIT_VISIT_DRAFT", resourceType: "visit", resourceId: visitId,
      beforeSnapshot: before, afterSnapshot: { ...before, verificationStatus: "pending_verification" },
      reason: "Mengirim draft kunjungan untuk verifikasi", posyanduId: auth.posyanduId,
    }, tx);
    return "OK";
  });
  if (outcome === "NOT_FOUND") return NextResponse.json({ error: "Kunjungan tidak ditemukan" }, { status: 404 });
  if (outcome === "NOT_DRAFT") return NextResponse.json({ error: "Hanya kunjungan berstatus draft yang dapat dikirim" }, { status: 409 });
  return NextResponse.json({ success: true, status: "pending_verification" });
}

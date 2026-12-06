import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { writeAuditLog } from "@/lib/audit/audit-logger";

export async function POST(req: NextRequest, context: { params: Promise<{ visitId: string }> }) {
  const auth = await requireAuth(req, ["cadre", "health_worker"]);
  if (isAuthError(auth)) return auth;
  const { visitId } = await context.params;
  const body = await req.json().catch(() => ({}));
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 5) {
    return NextResponse.json({ error: "Alasan pembatalan wajib diisi (min. 5 karakter)" }, { status: 400 });
  }
  const visitRef = adminDb.collection("visits").doc(visitId);
  const measSnap = await adminDb.collection("anthropometry_measurements").where("visitId", "==", visitId).get();
  const now = new Date().toISOString();
  const outcome = await adminDb.runTransaction(async tx => {
    const snap = await tx.get(visitRef);
    if (!snap.exists || snap.data()?.posyanduId !== auth.posyanduId) return "NOT_FOUND";
    const before = snap.data()!;
    if (!["draft", "pending_verification", "needs_correction"].includes(String(before.verificationStatus))) {
      return "ALREADY_FINAL";
    }
    tx.update(visitRef, {
      verificationStatus: "cancelled",
      cancellationReason: reason.slice(0, 500),
      cancelledBy: auth.uid,
      cancelledAt: now,
      updatedAt: now,
    });
    for (const doc of measSnap.docs) {
      if (!doc.data().supersededAt) {
        tx.update(doc.ref, { verificationStatus: "cancelled", updatedAt: now });
      }
    }
    await writeAuditLog({
      actorUserId: auth.uid, action: "CANCEL_VISIT", resourceType: "visit", resourceId: visitId,
      beforeSnapshot: before, afterSnapshot: { ...before, verificationStatus: "cancelled", cancellationReason: reason },
      reason, posyanduId: auth.posyanduId,
    }, tx);
    return "OK";
  });
  if (outcome === "NOT_FOUND") return NextResponse.json({ error: "Kunjungan tidak ditemukan" }, { status: 404 });
  if (outcome === "ALREADY_FINAL") return NextResponse.json({ error: "Kunjungan terverifikasi atau sudah dibatalkan tidak dapat dibatalkan ulang" }, { status: 409 });
  return NextResponse.json({ success: true, status: "cancelled" });
}

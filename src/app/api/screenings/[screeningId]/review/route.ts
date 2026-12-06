import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { writeAuditLog } from "@/lib/audit/audit-logger";

export async function POST(req: NextRequest, context: { params: Promise<{ screeningId: string }> }) {
  const auth = await requireAuth(req, ["health_worker"]);
  if (isAuthError(auth)) return auth;
  const { screeningId } = await context.params;
  const body = await req.json();
  const decision = body?.decision;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (decision !== "verified" && decision !== "rejected") {
    return NextResponse.json({ error: "Keputusan verifikasi tidak valid" }, { status: 400 });
  }
  if (decision === "rejected" && reason.length < 5) {
    return NextResponse.json({ error: "Alasan penolakan minimal 5 karakter" }, { status: 400 });
  }
  const ref = adminDb.collection("development_screenings").doc(screeningId);
  const now = new Date().toISOString();
  const outcome = await adminDb.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.posyanduId !== auth.posyanduId) return "NOT_FOUND";
    const before = snap.data()!;
    if (before.verificationStatus !== "pending_verification") return "INVALID_STATE";
    const update = decision === "verified"
      ? { verificationStatus: "verified", verifiedBy: auth.uid, verifiedAt: now, updatedAt: now }
      : { verificationStatus: "rejected", rejectionReason: reason.slice(0, 500), updatedAt: now };
    tx.update(ref, update);
    await writeAuditLog({
      actorUserId: auth.uid,
      action: decision === "verified" ? "VERIFY_SCREENING" : "REJECT_SCREENING",
      resourceType: "development_screening",
      resourceId: screeningId,
      beforeSnapshot: before,
      afterSnapshot: { ...before, ...update },
      reason: decision === "verified" ? "Verifikasi skrining tumbuh kembang" : reason,
      posyanduId: auth.posyanduId,
    }, tx);
    return "OK";
  });
  if (outcome === "NOT_FOUND") return NextResponse.json({ error: "Catatan skrining tidak ditemukan" }, { status: 404 });
  if (outcome === "INVALID_STATE") return NextResponse.json({ error: "Catatan skrining sudah diproses" }, { status: 409 });
  return NextResponse.json({ success: true, status: decision });
}

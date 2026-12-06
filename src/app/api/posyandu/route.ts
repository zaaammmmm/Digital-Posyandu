import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { writeAuditLog } from "@/lib/audit/audit-logger";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["posyandu_admin", "system_admin", "health_worker", "cadre"]);
  if (isAuthError(auth)) return auth;
  const snap = await adminDb.collection("posyandu").doc(auth.posyanduId).get();
  if (!snap.exists) return NextResponse.json({ error: "Posyandu tidak ditemukan" }, { status: 404 });
  return NextResponse.json({ id: snap.id, ...snap.data() });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(req, ["posyandu_admin", "system_admin"]);
  if (isAuthError(auth)) return auth;
  const body = await req.json();
  const allowed = ["name", "addressArea", "village", "district", "regency", "province", "serviceSchedule", "contact", "status"];
  const update: Record<string, unknown> = {};
  for (const key of allowed) {
    if (body[key] !== undefined && typeof body[key] === "string") {
      update[key] = body[key].trim().slice(0, 240);
    }
  }
  if (update.status !== undefined && update.status !== "active" && update.status !== "inactive") {
    return NextResponse.json({ error: "Status Posyandu tidak valid" }, { status: 400 });
  }
  if (!Object.keys(update).length) return NextResponse.json({ error: "Tidak ada field yang diperbarui" }, { status: 400 });
  update.updatedAt = new Date().toISOString();
  const ref = adminDb.collection("posyandu").doc(auth.posyanduId);
  const before = (await ref.get()).data() || null;
  await ref.set(update, { merge: true });
  await writeAuditLog({
    actorUserId: auth.uid, action: "UPDATE_POSYANDU_PROFILE", resourceType: "posyandu",
    resourceId: auth.posyanduId, beforeSnapshot: before, afterSnapshot: update,
    reason: "Pembaruan profil Posyandu", posyanduId: auth.posyanduId,
  });
  return NextResponse.json({ success: true });
}

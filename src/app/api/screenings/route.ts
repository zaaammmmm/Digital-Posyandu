import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { writeAuditLog } from "@/lib/audit/audit-logger";

const RESULTS = ["sesuai", "meragukan", "perlu_rujukan", "perlu_verifikasi"] as const;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["parent", "cadre", "health_worker", "posyandu_admin"]);
  if (isAuthError(auth)) return auth;
  const childId = req.nextUrl.searchParams.get("childId");
  const status = req.nextUrl.searchParams.get("status");
  if (childId) {
    const child = await adminDb.collection("children").doc(childId).get();
    if (!child.exists || child.data()?.posyanduId !== auth.posyanduId) {
      return NextResponse.json({ error: "Anak tidak ditemukan" }, { status: 404 });
    }
    if (auth.role === "parent" && !(child.data()?.guardianUids || []).includes(auth.uid)) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
    let query = adminDb.collection("development_screenings")
      .where("posyanduId", "==", auth.posyanduId)
      .where("childId", "==", childId);
    if (auth.role === "parent") query = query.where("verificationStatus", "==", "verified") as typeof query;
    const snap = await query.limit(100).get();
    const items = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a: Record<string, unknown>, b: Record<string, unknown>) => String(b.screeningDate || "").localeCompare(String(a.screeningDate || "")));
    return NextResponse.json({ items });
  }
  if (auth.role === "parent") return NextResponse.json({ error: "childId wajib diisi" }, { status: 400 });
  let query = adminDb.collection("development_screenings").where("posyanduId", "==", auth.posyanduId);
  if (status) query = query.where("verificationStatus", "==", status) as typeof query;
  const snap = await query.limit(100).get();
  const items = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a: Record<string, unknown>, b: Record<string, unknown>) => String(b.screeningDate || "").localeCompare(String(a.screeningDate || "")));
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ["cadre", "health_worker"]);
  if (isAuthError(auth)) return auth;
  const body = await req.json();
  if (![body.childId, body.screeningDate, body.instrumentName, body.instrumentVersion].every(v => typeof v === "string" && v.trim())) {
    return NextResponse.json({ error: "Data skrining tumbuh kembang belum lengkap" }, { status: 400 });
  }
  if (!RESULTS.includes(body.resultCategory)) {
    return NextResponse.json({ error: "Kategori hasil skrining tidak valid" }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.screeningDate)) {
    return NextResponse.json({ error: "Tanggal skrining tidak valid" }, { status: 400 });
  }
  const screeningDate = new Date(`${body.screeningDate}T00:00:00.000Z`);
  if (Number.isNaN(screeningDate.getTime()) || screeningDate.toISOString().slice(0, 10) !== body.screeningDate || screeningDate.getTime() > Date.now()) {
    return NextResponse.json({ error: "Tanggal skrining tidak valid atau di masa depan" }, { status: 400 });
  }
  const child = await adminDb.collection("children").doc(body.childId).get();
  if (!child.exists || child.data()?.posyanduId !== auth.posyanduId) {
    return NextResponse.json({ error: "Anak tidak ditemukan" }, { status: 404 });
  }
  const now = new Date().toISOString();
  const ref = adminDb.collection("development_screenings").doc();
  const followUp = typeof body.referralPathway === "string" && body.referralPathway.trim() ? body.referralPathway.trim().slice(0, 400) : null;
  const record = {
    posyanduId: auth.posyanduId,
    childId: body.childId,
    visitId: typeof body.visitId === "string" && body.visitId.trim() ? body.visitId.trim() : null,
    screeningDate: body.screeningDate,
    instrumentName: body.instrumentName.trim().slice(0, 120),
    instrumentVersion: body.instrumentVersion.trim().slice(0, 60),
    result: body.resultCategory,
    resultCategory: body.resultCategory,
    followUpAction: followUp,
    referralPathway: followUp,
    notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim().slice(0, 1000) : null,
    performedBy: auth.uid,
    recordedBy: auth.uid,
    verificationStatus: "pending_verification",
    createdAt: now,
    updatedAt: now,
  };
  await adminDb.runTransaction(async tx => {
    tx.create(ref, record);
    await writeAuditLog({
      actorUserId: auth.uid, action: "CREATE_SCREENING", resourceType: "development_screening",
      resourceId: ref.id, beforeSnapshot: null, afterSnapshot: record,
      reason: "Pencatatan pemantauan tumbuh kembang", posyanduId: auth.posyanduId,
    }, tx);
  });
  return NextResponse.json({ success: true, screeningId: ref.id }, { status: 201 });
}

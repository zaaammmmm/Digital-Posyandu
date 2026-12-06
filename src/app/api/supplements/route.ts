import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["parent", "cadre", "health_worker", "posyandu_admin"]);
  if (isAuthError(auth)) return auth;
  const childId = req.nextUrl.searchParams.get("childId");
  if (!childId) return NextResponse.json({ error: "childId wajib diisi" }, { status: 400 });
  const child = await adminDb.collection("children").doc(childId).get();
  if (!child.exists || child.data()?.posyanduId !== auth.posyanduId) return NextResponse.json({ error: "Anak tidak ditemukan" }, { status: 404 });
  if (auth.role === "parent" && !(child.data()?.guardianUids || []).includes(auth.uid)) return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  let query = adminDb.collection("supplement_events").where("childId", "==", childId);
  if (auth.role === "parent") query = query.where("verificationStatus", "==", "verified") as typeof query;
  const snap = await query.limit(100).get();
  return NextResponse.json({ items: snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ["cadre", "health_worker"]);
  if (isAuthError(auth)) return auth;
  const body = await req.json();
  if (![body.childId, body.supplementType, body.administrationDate].every(v => typeof v === "string" && v.trim())) return NextResponse.json({ error: "Data vitamin/suplemen belum lengkap" }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.administrationDate)) return NextResponse.json({ error: "Tanggal pemberian tidak valid" }, { status: 400 });
  const administrationDate = new Date(`${body.administrationDate}T00:00:00.000Z`);
  if (Number.isNaN(administrationDate.getTime()) || administrationDate.toISOString().slice(0, 10) !== body.administrationDate || administrationDate.getTime() > Date.now()) return NextResponse.json({ error: "Tanggal pemberian tidak valid atau di masa depan" }, { status: 400 });
  const child = await adminDb.collection("children").doc(body.childId).get();
  if (!child.exists || child.data()?.posyanduId !== auth.posyanduId) return NextResponse.json({ error: "Anak tidak ditemukan" }, { status: 404 });
  if (body.visitId) {
    const visit = await adminDb.collection("visits").doc(body.visitId).get();
    if (!visit.exists || visit.data()?.childId !== body.childId || visit.data()?.posyanduId !== auth.posyanduId) return NextResponse.json({ error: "Kunjungan tidak sesuai dengan anak/tenant" }, { status: 400 });
  }
  const ref = adminDb.collection("supplement_events").doc();
  await ref.set({ posyanduId: auth.posyanduId, childId: body.childId, visitId: body.visitId || null,
    supplementType: body.supplementType, administrationDate: body.administrationDate,
    recordedBy: auth.uid, verificationStatus: "pending_verification", notes: body.notes || null,
    createdAt: new Date().toISOString() });
  return NextResponse.json({ success: true, eventId: ref.id }, { status: 201 });
}

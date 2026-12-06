import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { isAiSummaryAllowed } from "@/lib/data/consent";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["parent"]);
  if (isAuthError(auth)) return auth;
  const childId = req.nextUrl.searchParams.get("childId");
  if (!childId) return NextResponse.json({ error: "childId wajib diisi" }, { status: 400 });
  const child = await adminDb.collection("children").doc(childId).get();
  if (!child.exists || child.data()?.posyanduId !== auth.posyanduId || !(child.data()?.guardianUids || []).includes(auth.uid)) {
    return NextResponse.json({ error: "Anak tidak ditemukan" }, { status: 404 });
  }
  // Persetujuan dicabut/belum ada: ringkasan AI yang sudah ada tidak ditampilkan.
  if (!(await isAiSummaryAllowed(auth.posyanduId, childId))) {
    return NextResponse.json({ items: [], consentRequired: true }, { headers: { "Cache-Control": "no-store" } });
  }
  const snap = await adminDb.collection("ai_summaries")
    .where("childId", "==", childId).limit(100).get();
  const items = snap.docs.filter(doc => doc.data().posyanduId === auth.posyanduId)
    .map(doc => ({ id: doc.id, generatedText: doc.data().generatedText,
    visitId: doc.data().visitId, generatedAt: doc.data().generatedAt,
    safetyStatus: doc.data().safetyStatus, reviewStatus: doc.data().reviewStatus }))
    .sort((a, b) => String(b.generatedAt || "").localeCompare(String(a.generatedAt || "")));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

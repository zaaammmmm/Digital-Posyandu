import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { AI_SUMMARY_NOTICE_VERSION, AI_SUMMARY_PURPOSE, isAiSummaryAllowed } from "@/lib/data/consent";

/**
 * Status persetujuan ringkasan AI untuk wali: versi pemberitahuan berlaku (hanya diketahui
 * server), apakah saat ini diizinkan, dan riwayat pilihan wali itu sendiri.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["parent"]);
  if (isAuthError(auth)) return auth;
  const childId = req.nextUrl.searchParams.get("childId");
  if (!childId) return NextResponse.json({ error: "childId wajib diisi" }, { status: 400 });
  const child = await adminDb.collection("children").doc(childId).get();
  const data = child.data();
  if (!child.exists || !data || data.posyanduId !== auth.posyanduId
      || !Array.isArray(data.guardianUids) || !data.guardianUids.includes(auth.uid)) {
    return NextResponse.json({ error: "Anak tidak ditemukan" }, { status: 404 });
  }
  const allowed = await isAiSummaryAllowed(auth.posyanduId, childId);
  const snap = await adminDb.collection("consent_records")
    .where("childId", "==", childId).where("guardianUid", "==", auth.uid).limit(100).get();
  const history = snap.docs.map(d => ({ id: d.id, ...d.data() } as { id: string; posyanduId?: unknown; purpose?: unknown; consentStatus?: unknown; capturedAt?: unknown }))
    .filter(r => r.posyanduId === auth.posyanduId && r.purpose === AI_SUMMARY_PURPOSE)
    .sort((a, b) => String(b.capturedAt || "").localeCompare(String(a.capturedAt || "")))
    .slice(0, 20)
    .map(r => ({ id: r.id, consentStatus: String(r.consentStatus), capturedAt: String(r.capturedAt || "") }));
  return NextResponse.json({
    purpose: AI_SUMMARY_PURPOSE, noticeVersion: AI_SUMMARY_NOTICE_VERSION || null, allowed, history,
  }, { headers: { "Cache-Control": "no-store" } });
}

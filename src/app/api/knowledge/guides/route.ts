import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";

/** Pusat panduan kader/bidan: hanya materi yang sudah disahkan reviewer. */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["cadre", "health_worker"]);
  if (isAuthError(auth)) return auth;
  const snap = await adminDb.collection("knowledge_documents").where("status", "==", "approved").limit(200).get();
  const items = snap.docs.map(doc => {
    const d = doc.data();
    const url = String(d.sourceUrl || "");
    return {
      id: doc.id, title: String(d.title || ""), text: String(d.text || "").slice(0, 1200),
      keywords: Array.isArray(d.keywords) ? d.keywords.map(String) : [],
      sourceTitle: String(d.sourceTitle || ""), version: String(d.version || ""),
      reviewedAt: d.reviewedAt ? String(d.reviewedAt) : null,
      sourceUrl: /^https?:\/\//i.test(url) ? url : null,
    };
  }).sort((a, b) => a.title.localeCompare(b.title));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

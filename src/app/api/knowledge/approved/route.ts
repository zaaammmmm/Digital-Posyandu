import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["parent", "cadre", "health_worker", "posyandu_admin"]);
  if (isAuthError(auth)) return auth;
  const snap = await adminDb.collection("knowledge_documents").where("status", "==", "approved").limit(50).get();
  const items = snap.docs.map(doc => ({ id: doc.id, title: doc.data().title,
    sourceTitle: doc.data().sourceTitle, sourceUrl: doc.data().sourceUrl,
    version: doc.data().version, approvedAt: doc.data().approvedAt || null }));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

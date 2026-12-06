import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";

/** Antrean permintaan koreksi wali untuk bidan/petugas berwenang, dibatasi pada Posyandu aktif. */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["health_worker"]);
  if (isAuthError(auth)) return auth;
  const snap = await adminDb.collection("correction_requests")
    .where("posyanduId", "==", auth.posyanduId).limit(100).get();
  const items = snap.docs
    .map(doc => ({ id: doc.id, ...doc.data() } as { id: string; createdAt?: unknown }))
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

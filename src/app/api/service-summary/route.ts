import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["cadre", "health_worker", "posyandu_admin"]);
  if (isAuthError(auth)) return auth;
  const month = req.nextUrl.searchParams.get("month");
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: "month wajib berformat YYYY-MM" }, { status: 400 });
  }
  const [immunizations, supplements] = await Promise.all([
    adminDb.collection("immunization_events").where("posyanduId", "==", auth.posyanduId).limit(1000).get(),
    adminDb.collection("supplement_events").where("posyanduId", "==", auth.posyanduId).limit(1000).get(),
  ]);
  const countMonth = (docs: FirebaseFirestore.QueryDocumentSnapshot[]) =>
    docs.filter(doc => String(doc.data().administrationDate || "").startsWith(month)).length;
  return NextResponse.json({ items: [{ immunizations: countMonth(immunizations.docs), supplements: countMonth(supplements.docs) }] },
    { headers: { "Cache-Control": "no-store" } });
}

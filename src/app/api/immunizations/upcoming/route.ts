import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { calculateAgeMonths } from "@/lib/growth/age";
import { getApprovedUpcomingRules, type ApprovedScheduleRule } from "@/lib/schedule/approved-catalog";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["parent", "cadre", "health_worker", "posyandu_admin"]);
  if (isAuthError(auth)) return auth;
  const childId = req.nextUrl.searchParams.get("childId");
  if (!childId) return NextResponse.json({ error: "childId wajib diisi" }, { status: 400 });
  const childSnap = await adminDb.collection("children").doc(childId).get();
  if (!childSnap.exists || childSnap.data()?.posyanduId !== auth.posyanduId) {
    return NextResponse.json({ error: "Anak tidak ditemukan" }, { status: 404 });
  }
  const child = childSnap.data()!;
  if (auth.role === "parent" && !(child.guardianUids || []).includes(auth.uid)) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }
  const [eventsSnap, rulesSnap] = await Promise.all([
    adminDb.collection("immunization_events")
      .where("childId", "==", childId)
      .where("verificationStatus", "==", "verified")
      .limit(100)
      .get(),
    adminDb.collection("immunization_schedule_rules")
      .where("status", "==", "approved")
      .limit(200)
      .get(),
  ]);
  const recordedCodes = eventsSnap.docs.map(d => String(d.data().vaccineCode || "")).filter(Boolean);
  const rules = rulesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as ApprovedScheduleRule[];
  const ageMonths = calculateAgeMonths(String(child.dateOfBirth), new Date().toISOString().slice(0, 10));
  const upcoming = getApprovedUpcomingRules(rules, ageMonths, recordedCodes);
  return NextResponse.json({
    items: upcoming,
    ageMonths,
    catalogCount: rules.length,
  }, { headers: { "Cache-Control": "no-store" } });
}

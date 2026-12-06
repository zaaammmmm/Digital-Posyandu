import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireAuth, isAuthError } from "@/lib/auth/server";
import { lookupChildLabels } from "@/lib/data/child-lookup";

/**
 * Antrean layanan imunisasi & vitamin lintas anak, dibatasi pada Posyandu aktif.
 * - kader: hanya catatan yang ditolak petugas (untuk dicatat ulang)
 * - bidan: menunggu verifikasi atau ditolak
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["cadre", "health_worker"]);
  if (isAuthError(auth)) return auth;
  const status = req.nextUrl.searchParams.get("status") || "rejected";
  const allowed = auth.role === "health_worker" ? ["pending_verification", "rejected"] : ["rejected"];
  if (!allowed.includes(status)) return NextResponse.json({ error: "Status tidak diizinkan untuk peran ini" }, { status: 403 });

  const [imm, sup] = await Promise.all(["immunization_events", "supplement_events"].map(name =>
    adminDb.collection(name).where("posyanduId", "==", auth.posyanduId).where("verificationStatus", "==", status).limit(100).get()));
  const rows = [
    ...imm.docs.map(d => ({ kind: "immunization" as const, id: d.id, data: d.data() })),
    ...sup.docs.map(d => ({ kind: "supplement" as const, id: d.id, data: d.data() })),
  ];
  const labels = await lookupChildLabels(auth.posyanduId, rows.map(r => String(r.data.childId)));
  const items = rows.map(({ kind, id, data }) => ({
    id, kind, status, childId: String(data.childId),
    childName: labels.get(String(data.childId))?.fullName || "-",
    registrationNumber: labels.get(String(data.childId))?.registrationNumber || "-",
    label: kind === "immunization" ? String(data.vaccineCode || "-") : String(data.supplementType || "-"),
    date: String(data.administrationDate || ""),
    reason: data.rejectionReason ? String(data.rejectionReason) : null,
    createdAt: String(data.createdAt || ""),
  })).sort((a, b) => b.date.localeCompare(a.date));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

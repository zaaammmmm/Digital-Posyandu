import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

// Called immediately after Firebase client sign-in, before the session cookie exists.
export async function GET(req: NextRequest) {
  const bearer = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!bearer) return NextResponse.json({ error: "Firebase ID token wajib diisi" }, { status: 401 });
  try {
    const decoded = await adminAuth.verifyIdToken(bearer[1], true);
    const snap = await adminDb.collection("memberships").where("userId", "==", decoded.uid).where("status", "==", "active").limit(20).get();
    const items = await Promise.all(snap.docs.map(async doc => {
      const membership = doc.data();
      const tenant = await adminDb.collection("posyandu").doc(membership.posyanduId).get();
      if (!tenant.exists || tenant.data()?.status !== "active") return null;
      return { id: doc.id, userId: decoded.uid, posyanduId: membership.posyanduId, role: membership.role, posyanduName: tenant.data()?.name || "Posyandu" };
    }));
    return NextResponse.json({ items: items.filter(Boolean) });
  } catch {
    return NextResponse.json({ error: "Token Firebase tidak valid atau telah dicabut" }, { status: 401 });
  }
}

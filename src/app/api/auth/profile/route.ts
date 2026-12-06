import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

// Creates the minimal user directory record for a newly registered Firebase user.
// It never creates a membership or grants a role.
export async function POST(req: NextRequest) {
  const bearer = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!bearer) return NextResponse.json({ error: "Firebase ID token wajib diisi" }, { status: 401 });
  try {
    const decoded = await adminAuth.verifyIdToken(bearer[1], true);
    const firebaseUser = await adminAuth.getUser(decoded.uid);
    const body = await req.json().catch(() => ({}));
    const requestedRole = ["parent", "cadre", "health_worker"].includes(body?.requestedRole)
      ? body.requestedRole
      : null;
    const ref = adminDb.collection("users").doc(decoded.uid);
    const existing = await ref.get();
    const now = new Date().toISOString();
    await ref.set({
      uid: decoded.uid,
      email: firebaseUser.email || null,
      displayName: firebaseUser.displayName || "",
      ...(requestedRole ? { requestedRole } : {}),
      accountStatus: "active",
      ...(existing.exists ? {} : { createdAt: now }),
      updatedAt: now,
    }, { merge: true });
    return NextResponse.json({ success: true }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Tidak dapat memverifikasi akun Firebase" }, { status: 401 });
  }
}

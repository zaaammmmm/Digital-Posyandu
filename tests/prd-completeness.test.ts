import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("next.config.ts does not rewrite /api to localhost:3000", () => {
  const cfg = read("../next.config.ts");
  assert.doesNotMatch(cfg, /localhost:3000/);
});

test("notifications point only to existing /ortu and /kader routes", () => {
  const src = read("../src/lib/operations/notifications.ts");
  assert.doesNotMatch(src, /\/health-worker\/verifications|\/cadre\/followups|\/parent\/children/);
  assert.match(src, /\/kader\/verifikasi/);
  assert.match(src, /\/kader\/tindaklanjut/);
  assert.match(src, /\/ortu/);
});

test("developmental screening endpoints enforce tenant scope and health_worker verification", () => {
  const listApi = read("../src/app/api/screenings/route.ts");
  const reviewApi = read("../src/app/api/screenings/[screeningId]/review/route.ts");
  assert.match(listApi, /auth\.role === "parent"[\s\S]*verificationStatus", "==", "verified"/);
  assert.match(reviewApi, /requireAuth\(req, \["health_worker"\]\)/);
});

test("upcoming immunization API uses approved catalog helper and parent ownership checks", () => {
  const src = read("../src/app/api/immunizations/upcoming/route.ts");
  assert.match(src, /where\("status", "==", "approved"\)/);
  assert.match(src, /getApprovedUpcomingRules/);
  assert.match(src, /guardianUids/);
});

test("visit draft submit and cancel endpoints enforce audit log and prevent cancelling verified visits", () => {
  const cancelApi = read("../src/app/api/visits/[visitId]/cancel/route.ts");
  const submitApi = read("../src/app/api/visits/[visitId]/submit/route.ts");
  assert.match(cancelApi, /"draft", "pending_verification", "needs_correction"/);
  assert.match(cancelApi, /writeAuditLog/);
  assert.match(submitApi, /before\.verificationStatus !== "draft"/);
  assert.match(submitApi, /writeAuditLog/);
});

test("PWA manifest and safe static-only service worker exist", () => {
  const manifest = read("../src/app/manifest.ts");
  const sw = read("../public/sw.js");
  assert.match(manifest, /Digital Posyandu/);
  assert.match(sw, /url\.pathname\.startsWith\("\/api\/"\)/);
});

test("navigation uses next/link prefetch without FrozenRoute lock and clears SWR cache on logout", () => {
  const transition = read("../src/context/Transition.tsx");
  const shell = read("../src/components/Shell.tsx");
  const auth = read("../src/context/Auth.tsx");
  assert.match(transition, /from 'next\/link'/);
  assert.match(transition, /prefetch/);
  assert.doesNotMatch(shell, /FrozenRoute|mode="wait"/);
  assert.match(auth, /clearApiCache\(\)/);
});

test("Register reads Next.js useSearchParams as object, not tuple", () => {
  const reg = read("../src/views/Register.tsx");
  assert.doesNotMatch(reg, /\[params\]\s*=\s*useSearchParams/);
  assert.match(reg, /params\s*=\s*useSearchParams\(\)/);
});

test("Admin users API and UI surface unassigned registered users for membership activation", () => {
  const usersApi = read("../src/app/api/users/route.ts");
  const adminUi = read("../src/views/Admin.tsx");
  assert.match(usersApi, /pendingUsers/);
  assert.match(usersApi, /activeAnywhereUids/);
  assert.match(adminUi, /\/memberships/);
});

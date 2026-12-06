import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const roleList = (source: string, call: string) => {
  const m = source.match(new RegExp(`${call}\\(\\s*(?:req,\\s*)?\\[([^\\]]*)\\]`));
  assert.ok(m, `role list not found for ${call}`);
  return m![1].split(",").map(v => v.trim().replace(/"/g, "")).filter(Boolean);
};

test("system_admin has no automatic access to health data APIs", () => {
  for (const path of [
    "../src/app/api/children/route.ts", "../src/app/api/children/[childId]/route.ts",
    "../src/app/api/guardians/route.ts", "../src/app/api/consents/route.ts",
    "../src/app/api/ai/summary/generate/route.ts",
  ]) {
    assert.ok(!roleList(read(path), "requireAuth").includes("system_admin"), `${path} still allows system_admin`);
  }
});

test("verification, rejection, correction and correction review are health_worker only", () => {
  for (const path of [
    "../src/app/api/visits/[visitId]/verify/route.ts", "../src/app/api/visits/[visitId]/reject/route.ts",
    "../src/app/api/visits/[visitId]/correct/route.ts", "../src/app/api/corrections/[requestId]/route.ts",
  ]) {
    assert.deepEqual(roleList(read(path), "requireAuth"), ["health_worker"], path);
  }
});

test("bidan correction workflow is limited to health_worker on the server and in the UI", () => {
  assert.match(read("../src/app/api/corrections/route.ts"), /requireAuth\(req, \["health_worker"\]\)/);
  assert.match(read("../src/app/api/corrections/[requestId]/route.ts"), /requireAuth\(req, \["health_worker"\]\)/);
  assert.match(read("../src/app/api/visits/[visitId]/correct/route.ts"), /requireAuth\(req, \["health_worker"\]\)/);
  const ui = read("../src/views/Corrections.tsx");
  assert.match(ui, /const can = role === 'midwife'/);
  assert.match(ui, /enabled: can/);
  assert.match(read("../src/app/kader/koreksi/page.tsx"), /views\/Corrections\.tsx/);
});

test("correction queue is tenant-scoped", () => {
  assert.match(read("../src/app/api/corrections/route.ts"), /where\("posyanduId", "==", auth\.posyanduId\)/);
});

test("previously unguarded pages now have role guards (migrated to the App Router layout)", () => {
  assert.match(read("../src/app/kader/layout.tsx"), /requirePageContext\(\["cadre", "health_worker"\]\)/);
  assert.match(read("../src/app/ortu/layout.tsx"), /requirePageContext\(\["parent"\]\)/);
  assert.match(read("../src/app/api/knowledge/guides/route.ts"), /requireAuth\(req, \["cadre", "health_worker"\]\)/);
  // Child registration stays limited to cadre/admin on the server.
  assert.match(read("../src/app/api/children/route.ts"), /export async function POST[\s\S]*?requireAuth\(req, \["cadre", "posyandu_admin"\]\)/);
});

test("administrator dashboard is restricted to admin roles", () => {
  assert.match(read("../src/app/admin/layout.tsx"), /requirePageContext\(\["posyandu_admin", "system_admin"\]\)/);
  assert.match(read("../src/app/reviewer/layout.tsx"), /requirePageContext\(\["content_reviewer"\]\)/);
});

test("guardians only see verified immunizations and vitamins", () => {
  const imm = read("../src/app/api/immunizations/route.ts");
  const sup = read("../src/app/api/supplements/route.ts");
  for (const src of [imm, sup]) assert.match(src, /auth\.role === "parent"[\s\S]*verificationStatus", "==", "verified"/);
});

test("guardian consent for AI summaries is enforced on generation and hidden when withdrawn", () => {
  assert.match(read("../src/lib/data/consent.ts"), /return latest\?\.consentStatus === "granted"/);
  assert.match(read("../src/lib/data/consent.ts"), /if \(!AI_SUMMARY_NOTICE_VERSION\) return false/);
  assert.match(read("../src/app/api/visits/[visitId]/verify/route.ts"), /isAiSummaryAllowed/);
  assert.match(read("../src/app/api/ai/summary/generate/route.ts"), /isAiSummaryAllowed/);
  // Existing summaries are not returned to the guardian once consent is withdrawn or absent.
  const summaries = read("../src/app/api/ai/summaries/route.ts");
  assert.match(summaries, /isAiSummaryAllowed\(auth\.posyanduId, childId\)/);
  assert.ok(summaries.indexOf("isAiSummaryAllowed(") < summaries.indexOf('collection("ai_summaries")'), "consent must be checked before reading summaries");
});

test("consent is a parent-only action; the notice version comes from the server and the page is parent-guarded", () => {
  assert.match(read("../src/app/api/consents/route.ts"), /export async function POST[\s\S]*?requireAuth\(req, \["parent"\]\)/);
  const status = read("../src/app/api/consents/status/route.ts");
  assert.match(status, /requireAuth\(req, \["parent"\]\)/);
  assert.match(status, /guardianUids\.includes\(auth\.uid\)/);
  assert.match(status, /where\("guardianUid", "==", auth\.uid\)/);
  const ui = read("../src/views/Privacy.tsx");
  assert.match(ui, /noticeVersion: status\.noticeVersion/);
  assert.match(ui, /!status\?\.noticeVersion/);
  assert.match(read("../src/app/ortu/privasi/page.tsx"), /views\/Privacy\.tsx/);
});

test("guardian linking is cadre-only, tenant-scoped and never exposes full emails", () => {
  const api = read("../src/app/api/guardian-accounts/route.ts");
  assert.match(api, /requireAuth\(req, \["cadre", "posyandu_admin"\]\)/);
  assert.match(api, /where\("posyanduId", "==", auth\.posyanduId\)\.where\("role", "==", "parent"\)\.where\("status", "==", "active"\)/);
  assert.match(api, /maskEmail\(/);
  assert.doesNotMatch(api, /email: String\(u\.data\(\)\?\.email/);
  // Linking is performed through the validated PATCH, which requires an active parent membership.
  assert.match(read("../src/views/GuardianLink.tsx"), /guardianUids: next/);
  assert.match(read("../src/app/api/children/[childId]/route.ts"), /role !== "parent"/);
  assert.match(read("../src/views/Cadre.tsx"), /role==='cadre'&&<GuardianLink/);
});

test("child registration checks for likely duplicates before saving", () => {
  const ui = read("../src/views/Cadre.tsx");
  assert.match(ui, /\/children\/duplicates\?/);
  assert.match(ui, /Tetap daftarkan/);
  assert.match(read("../src/app/api/children/route.ts"), /DUPLICATE_REGISTRATION/);
});

test("cadre follow-up page is cadre-only on the server and listed only in the cadre menu", () => {
  assert.match(read("../src/app/kader/tindaklanjut/layout.tsx"), /requirePageContext\(\["cadre"\]\)/);
  assert.match(read("../src/components/Shell.tsx"), /to: '\/kader\/tindaklanjut'[^\n]*only: \['cadre'\]/);
});

test("bidan-only pages are guarded on the server and listed only in the bidan menu", () => {
  assert.match(read("../src/app/kader/koreksi/layout.tsx"), /requirePageContext\(\["health_worker"\]\)/);
  assert.match(read("../src/components/Shell.tsx"), /to: '\/kader\/koreksi'[^\n]*only: \['midwife'\]/);
});

test("services queue is tenant-scoped; cadre only sees rejected items, only bidan sees pending", () => {
  const api = read("../src/app/api/services/route.ts");
  assert.match(api, /requireAuth\(req, \["cadre", "health_worker"\]\)/);
  assert.match(api, /where\("posyanduId", "==", auth\.posyanduId\)/);
  assert.match(api, /auth\.role === "health_worker" \? \["pending_verification", "rejected"\] : \["rejected"\]/);
  assert.match(api, /lookupChildLabels\(auth\.posyanduId/);
});

test("service recording and review use the existing audited endpoints", () => {
  const ui = read("../src/views/Services.tsx");
  assert.match(ui, /'\/immunizations' : '\/supplements'/);
  assert.match(ui, /\/review`/);
  assert.match(read("../src/lib/data/service-event-review.ts"), /requireAuth\(req, \["health_worker"\]\)/);
});

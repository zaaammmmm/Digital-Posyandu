import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homeForRole, toUiRole, LOGIN_PATH, SESSION_EXPIRED_PATH } from "../src/lib/auth/role-routes.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("role membership maps to the UI roles and homes that exist", () => {
  assert.equal(toUiRole("parent"), "parent");
  assert.equal(toUiRole("cadre"), "cadre");
  assert.equal(toUiRole("health_worker"), "midwife");
  assert.equal(toUiRole("posyandu_admin"), "admin");
  assert.equal(toUiRole("system_admin"), "admin");
  assert.equal(toUiRole("content_reviewer"), "reviewer");
  assert.equal(homeForRole("parent"), "/ortu");
  assert.equal(homeForRole("cadre"), "/kader");
  assert.equal(homeForRole("health_worker"), "/kader");
  assert.equal(homeForRole("posyandu_admin"), "/admin");
  assert.equal(homeForRole("system_admin"), "/admin");
  assert.equal(homeForRole("content_reviewer"), "/reviewer");
  assert.equal(LOGIN_PATH, "/masuk");
  assert.equal(SESSION_EXPIRED_PATH, "/masuk?sesi=habis");
});

test("parent and cadre layouts enforce membership role on the server", () => {
  const parent = read("../src/app/ortu/layout.tsx");
  const cadre = read("../src/app/kader/layout.tsx");
  assert.match(parent, /await requirePageContext\(\["parent"\]\)/);
  assert.match(cadre, /await requirePageContext\(\["cadre", "health_worker"\]\)/);
  assert.doesNotMatch(parent, /"use client"/);
  assert.doesNotMatch(cadre, /"use client"/);
});

test("page guard validates session cookie and active membership, never a cookie role", () => {
  const ctx = read("../src/lib/auth/page-context.ts");
  assert.match(ctx, /requirePageSession\(\)/);
  assert.match(ctx, /collection\("memberships"\)\.doc\(`\$\{session\.uid\}_\$\{posyanduId\}`\)/);
  assert.match(ctx, /m\.status !== "active"/);
  assert.match(ctx, /const role = m\.role as Role/);
  assert.match(read("../src/lib/auth/page-session.ts"), /verifySessionCookie\(session, true\)/);
});

test("no server redirect points at the removed /login route", () => {
  for (const f of ["../src/lib/auth/page-context.ts", "../src/lib/auth/page-session.ts", "../src/app/api/auth/logout/route.ts"]) {
    assert.doesNotMatch(read(f), /"\/login"/, f);
  }
});

test("client resets stale local session on ?sesi= and trusts the server role on mismatch", () => {
  const auth = read("../src/context/Auth.tsx");
  assert.match(auth, /has\('sesi'\)/);
  assert.match(auth, /syncRole/);
  assert.doesNotMatch(auth, /react-router/);
});

test("middleware redirects dashboard paths without a session cookie, but does not replace server verification", () => {
  const mw = read("../src/middleware.ts");
  assert.match(mw, /matcher: \["\/ortu\/:path\*", "\/kader\/:path\*", "\/admin\/:path\*", "\/reviewer\/:path\*"\]/);
  assert.match(mw, /req\.cookies\.get\("__session"\)/);
  assert.match(mw, /SESSION_EXPIRED_PATH/);
  assert.doesNotMatch(mw, /firebase/i);
});

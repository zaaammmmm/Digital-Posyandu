import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("dashboard keeps server-side session protection and logout clears the session", () => {
  for (const layout of ["../src/app/ortu/layout.tsx", "../src/app/kader/layout.tsx"]) {
    assert.match(read(layout), /requirePageContext\(/, layout);
  }
  // requirePageContext() wraps requirePageSession() and also resolves the membership role.
  assert.match(read("../src/lib/auth/page-context.ts"), /requirePageSession\(\)/);
  // The UI logs out through DELETE /auth/session; the form-based endpoint remains available too.
  assert.match(read("../src/lib/api.ts"), /apiFetch\('\/auth\/session', \{ method: 'DELETE'/);
  assert.match(read("../src/app/api/auth/session/route.ts"), /export async function DELETE/);
  assert.match(read("../src/app/api/auth/logout/route.ts"), /export async function POST/);
});

test("navigation preserves the implemented application destinations", () => {
  const nav = read("../src/components/Shell.tsx");
  for (const to of [
    "/ortu", "/ortu/pertumbuhan", "/ortu/imunisasi", "/ortu/ringkasan", "/ortu/koreksi", "/ortu/tanya",
    "/kader", "/kader/anak", "/kader/kunjungan", "/kader/verifikasi", "/kader/rekap", "/kader/buku",
    "/kader/layanan", "/kader/tindaklanjut", "/kader/koreksi", "/kader/panduan", "/kader/tanya",
  ]) {
    assert.ok(nav.includes(`to: '${to}'`), `missing navigation destination ${to}`);
  }
  assert.match(nav, /aria-current=\{isActive\(i\) \? 'page' : undefined\}/);
});

test("login retains Firebase auth, session exchange, and role redirects", () => {
  const api = read("../src/lib/api.ts");
  assert.match(api, /signInWithEmailAndPassword/);
  assert.match(api, /getIdToken\(true\)/);
  assert.match(api, /\$\{API_URL\}\/auth\/session/);
  assert.match(api, /\$\{API_URL\}\/auth\/memberships/);
  const auth = read("../src/context/Auth.tsx");
  for (const path of ["/ortu", "/kader"]) assert.ok(auth.includes(`home: '${path}'`), `missing role home ${path}`);
});

test("responsive and reduced-motion rules are present", () => {
  const css = read("../src/index.css");
  assert.match(css, /@media \(min-width: 720px\)/);
  assert.match(css, /@media \(min-width: 960px\)/);
  assert.match(css, /@media \(max-width: 959px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

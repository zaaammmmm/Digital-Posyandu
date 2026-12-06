/**
 * Pemetaan role membership -> UI. Modul murni (tanpa Firebase) agar bisa dipakai
 * server guard dan diuji langsung. Role selalu berasal dari dokumen membership.
 */
export type MembershipRole =
  | "parent"
  | "cadre"
  | "health_worker"
  | "posyandu_admin"
  | "content_reviewer"
  | "system_admin";

export type UiRole = "parent" | "cadre" | "midwife" | "admin" | "reviewer";

export const LOGIN_PATH = "/masuk";
/** Penanda agar klien membuang sesi lokal yang sudah tidak sah (mencegah loop redirect). */
export const SESSION_EXPIRED_PATH = `${LOGIN_PATH}?sesi=habis`;

/** Role yang UI-nya sudah tersedia. */
const UI_ROLE: Partial<Record<MembershipRole, UiRole>> = {
  parent: "parent",
  cadre: "cadre",
  health_worker: "midwife",
  posyandu_admin: "admin",
  system_admin: "admin",
  content_reviewer: "reviewer",
};

const UI_HOME: Record<UiRole, string> = {
  parent: "/ortu",
  cadre: "/kader",
  midwife: "/kader",
  admin: "/admin",
  reviewer: "/reviewer",
};

export function toUiRole(role: MembershipRole): UiRole | null {
  return UI_ROLE[role] ?? null;
}

/** Halaman beranda untuk role membership; null bila UI role itu belum tersedia. */
export function homeForRole(role: MembershipRole): string | null {
  const ui = toUiRole(role);
  return ui ? UI_HOME[ui] : null;
}

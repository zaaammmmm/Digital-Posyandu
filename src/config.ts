/* API internal Next.js: selalu same-origin agar session cookie ikut terkirim. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || '/api').replace(/\/+$/, '')

export const ROLE_TO_API = { parent: 'parent', cadre: 'cadre', midwife: 'health_worker' }

/* Akun petugas hanya dibuat/provisioning oleh administrator. */
export const REGISTER_ROLES = ['parent']

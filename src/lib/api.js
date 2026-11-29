import { API_URL, ENDPOINTS, ROLE_TO_API } from '../config.js'

export const STORAGE_KEY = 'posify-auth'
export const UNAUTH_EVENT = 'posify:unauthorized'

export class ApiError extends Error {
  constructor(message, status = 0, errors = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

const getToken = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY))?.token ?? null } catch { return null }
}

/* Ambil pesan galat dari berbagai bentuk respons umum: {message}, {error}, {errors: [...]/{field: [...]}} */
function pickMessage(d) {
  if (!d || typeof d !== 'object') return ''
  if (typeof d.message === 'string') return d.message
  if (typeof d.error === 'string') return d.error
  if (typeof d.error?.message === 'string') return d.error.message
  const e = d.errors
  if (Array.isArray(e)) return typeof e[0] === 'string' ? e[0] : e[0]?.message || ''
  if (e && typeof e === 'object') {
    const f = Object.values(e)[0]
    return Array.isArray(f) ? String(f[0] ?? '') : String(f ?? '')
  }
  return ''
}

const fallbackMessage = (status, auth) => {
  if (status === 401) return auth ? 'Sesi berakhir, silakan masuk lagi.' : 'Email atau kata sandi salah.'
  if (status === 409) return 'Email sudah terdaftar.'
  if (status === 400 || status === 422) return 'Data yang dikirim belum valid. Periksa kembali isian Anda.'
  if (status === 429) return 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.'
  if (status >= 500) return 'Server sedang bermasalah. Coba lagi nanti.'
  return 'Terjadi kesalahan. Coba lagi.'
}

/* Pembungkus fetch: menambahkan header Bearer otomatis dan menerjemahkan galat.
   Pakai juga untuk pemanggilan API lain nanti: apiFetch('/anak') */
export async function apiFetch(path, { method = 'GET', body, auth = true, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = auth ? getToken() : null
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(API_URL + path, { method, headers, signal, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi Anda.')
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event(UNAUTH_EVENT))
    throw new ApiError(pickMessage(data) || fallbackMessage(res.status, Boolean(token)), res.status, data?.errors ?? null)
  }
  return data
}

/* ---------- Normalisasi respons ---------- */
export function normalizeRole(v) {
  const k = String(Array.isArray(v) ? v[0] : v ?? '').toLowerCase().replace(/[^a-z]/g, '')
  if (['parent', 'orangtua', 'ortu', 'wali'].includes(k)) return 'parent'
  if (['cadre', 'kader'].includes(k)) return 'cadre'
  if (['midwife', 'bidan'].includes(k)) return 'midwife'
  return null
}

/* SESUAIKAN: bentuk respons backend. Bentuk yang sudah dikenali:
   { token | access_token, user: { id, name | nama, email, role } }  (boleh dibungkus di dalam `data`) */
function toSession(data, fallbackEmail = '') {
  const d = data?.data ?? data ?? {}
  const token = d.token ?? d.access_token ?? d.accessToken ?? null
  const u = d.user ?? d.profile ?? null
  const role = normalizeRole(u?.role ?? u?.roles ?? d.role)
  if (!token || !u || !role) return null
  return {
    token,
    user: {
      id: u.id ?? u._id ?? null,
      name: u.name ?? u.nama ?? u.full_name ?? u.fullName ?? fallbackEmail,
      email: u.email ?? fallbackEmail,
      role,
    },
  }
}

/* ---------- Autentikasi ---------- */
export async function loginRequest({ email, password }) {
  /* SESUAIKAN: nama field yang diminta backend */
  const data = await apiFetch(ENDPOINTS.login, { method: 'POST', auth: false, body: { email, password } })
  const session = toSession(data, email)
  if (!session) throw new ApiError('Respons server tidak dikenali. Periksa format balasan login di src/lib/api.js.')
  return session
}

/* Mengembalikan session bila backend langsung memberi token, atau null bila pengguna harus masuk manual. */
export async function registerRequest({ name, email, password, role }) {
  /* SESUAIKAN: nama field yang diminta backend (mis. `nama`, `password_confirmation`) */
  const data = await apiFetch(ENDPOINTS.register, {
    method: 'POST',
    auth: false,
    body: { name, email, password, role: ROLE_TO_API[role] ?? role },
  })
  return toSession(data, email)
}

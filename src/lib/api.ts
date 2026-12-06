import { API_URL } from '../config.ts'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { auth } from './firebase-client.ts'
import type { UiRole } from './auth/role-routes.ts'

export const STORAGE_KEY = 'posify-auth'
export const UNAUTH_EVENT = 'posify:unauthorized'

export type ApiFetchOptions = {
  method?: string
  body?: unknown
  signal?: AbortSignal
  auth?: boolean
}

export type SessionUser = {
  id: string
  name: string
  email: string
  role: UiRole
  membershipRole?: string
}

export type AuthSession = {
  user: SessionUser
  posyanduId: string
}

export class ApiError extends Error {
  status: number
  errors: unknown

  constructor(message: string, status = 0, errors: unknown = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

function pickMessage(data: unknown): string {
  if (!data || typeof data !== 'object') return ''
  const record = data as Record<string, unknown>
  if (typeof record.error === 'string') return record.error
  if (typeof record.message === 'string') return record.message
  return ''
}

export async function apiFetch<T = any>(
  path: string,
  { method = 'GET', body, signal, auth: useAuth = true }: ApiFetchOptions = {}
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') throw error
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi Anda.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && useAuth) window.dispatchEvent(new Event(UNAUTH_EVENT))
    throw new ApiError(pickMessage(data) || `Permintaan gagal (${response.status})`, response.status, (data as { errors?: unknown })?.errors ?? null)
  }
  return data as T
}

export function normalizeRole(value: unknown): UiRole | null {
  const role = String(value || '').toLowerCase()
  if (role === 'parent') return 'parent'
  if (role === 'cadre') return 'cadre'
  if (role === 'health_worker') return 'midwife'
  if (role === 'posyandu_admin' || role === 'system_admin') return 'admin'
  if (role === 'content_reviewer') return 'reviewer'
  return null
}

async function establishSession(user: User): Promise<AuthSession> {
  const idToken = await user.getIdToken(true)
  const membershipResult = await fetch(`${API_URL}/auth/memberships`, {
    headers: { Authorization: `Bearer ${idToken}`, Accept: 'application/json' },
    credentials: 'same-origin',
  })
  const membershipData = await membershipResult.json().catch(() => null)
  if (!membershipResult.ok) throw new ApiError(pickMessage(membershipData) || 'Tidak dapat memuat keanggotaan Posyandu.', membershipResult.status)
  const memberships = (membershipData as { items?: Array<{ role: string; posyanduId: string }> })?.items || []
  if (!memberships.length) throw new ApiError('Akun Firebase valid, tetapi belum memiliki membership Posyandu aktif. Minta administrator Posyandu mengaktifkan keanggotaan akun Anda.', 403)
  const membership = memberships[0]
  const role = normalizeRole(membership.role)
  if (!role) throw new ApiError('Role akun belum didukung oleh aplikasi.', 403)

  const sessionResult = await fetch(`${API_URL}/auth/session`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ idToken, posyanduId: membership.posyanduId }),
  })
  const sessionData = await sessionResult.json().catch(() => null)
  if (!sessionResult.ok) throw new ApiError(pickMessage(sessionData) || 'Gagal membuat sesi aplikasi.', sessionResult.status)
  return {
    user: { id: user.uid, name: user.displayName || user.email || 'Pengguna', email: user.email || '', role, membershipRole: membership.role },
    posyanduId: membership.posyanduId,
  }
}

export async function loginRequest({ email, password }: { email: string; password: string }): Promise<AuthSession> {
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password)
    try { return await establishSession(credential.user) }
    catch (error) { await signOut(auth); throw error }
  } catch (error) {
    if (error instanceof ApiError) throw error
    const code = (error as { code?: string; message?: string })?.code || ''
    const messages: Record<string, string> = {
      'auth/invalid-credential': 'Email atau kata sandi salah.',
      'auth/user-not-found': 'Akun tidak ditemukan.',
      'auth/wrong-password': 'Email atau kata sandi salah.',
      'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi nanti.',
      'auth/network-request-failed': 'Tidak dapat terhubung ke Firebase.',
    }
    throw new ApiError(messages[code] || (error as { message?: string })?.message || 'Gagal masuk ke Firebase Authentication.', 401)
  }
}

export async function registerRequest({ name, email, password, role }: { name: string; email: string; password: string; role?: string }): Promise<null> {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    await updateProfile(credential.user, { displayName: name })
    const idToken = await credential.user.getIdToken(true)
    const requestedRole = role === 'midwife' ? 'health_worker' : role === 'cadre' ? 'cadre' : 'parent'
    const profileResponse = await fetch(`${API_URL}/auth/profile`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ requestedRole }),
    })
    const profileData = await profileResponse.json().catch(() => null)
    if (!profileResponse.ok) throw new ApiError(pickMessage(profileData) || 'Gagal membuat profil akun.', profileResponse.status)
    // Membership sengaja tidak dibuat dari client. Administrator harus mengaitkan
    // UID ke Posyandu dan menetapkan role melalui proses provisioning terotorisasi.
    await signOut(auth)
    return null
  } catch (error) {
    const code = (error as { code?: string; message?: string })?.code || ''
    const messages: Record<string, string> = {
      'auth/email-already-in-use': 'Email sudah terdaftar.',
      'auth/weak-password': 'Kata sandi terlalu lemah.',
      'auth/invalid-email': 'Format email tidak valid.',
    }
    throw new ApiError(messages[code] || (error as { message?: string })?.message || 'Pendaftaran Firebase gagal.', 400)
  }
}

export async function logoutRequest(): Promise<void> {
  try { await apiFetch('/auth/session', { method: 'DELETE', auth: false }) }
  finally { await signOut(auth).catch(() => {}) }
}

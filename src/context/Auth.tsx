'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { STORAGE_KEY, UNAUTH_EVENT, loginRequest, registerRequest, logoutRequest, type AuthSession, type SessionUser } from '../lib/api.ts'
import { clearApiCache } from '../lib/data/use-api-data.ts'
import type { UiRole } from '../lib/auth/role-routes.ts'

export type AuthUser = SessionUser & {
  person: string
  label: string
  home: string
}

export type AuthContextValue = {
  role: UiRole | null
  user: AuthUser | null
  posyanduId: string | null
  login: (email: string, password: string) => Promise<SessionUser>
  register: (payload: { name: string; email: string; password: string; role?: string }) => Promise<SessionUser | null>
  logout: () => Promise<void>
  syncRole: (serverRole: UiRole) => void
}

const noopAsync = async () => {
  throw new Error('AuthProvider belum siap')
}

const Ctx = createContext<AuthContextValue>({
  role: null,
  user: null,
  posyanduId: null,
  login: noopAsync,
  register: noopAsync,
  logout: async () => {},
  syncRole: () => {},
})

export const useAuth = () => useContext(Ctx)

export const ROLES: Record<UiRole, { label: string; home: string }> = {
  parent: { label: 'Orang Tua', home: '/ortu' },
  cadre: { label: 'Kader', home: '/kader' },
  midwife: { label: 'Bidan', home: '/kader' },
  admin: { label: 'Administrator', home: '/admin' },
  reviewer: { label: 'Reviewer Konten', home: '/reviewer' },
}

const read = (): AuthSession | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as AuthSession
    return value?.user?.role && ROLES[value.user.role] ? value : null
  } catch { return null }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Server guard mengirim ?sesi=habis bila cookie sesi tidak sah: buang sesi lokal
    // agar halaman masuk tidak mengarahkan balik (loop redirect).
    const expired = new URLSearchParams(window.location.search).has('sesi')
    if (expired) {
      try { localStorage.removeItem(STORAGE_KEY) } catch {}
      setSession(null)
    } else {
      setSession(read())
    }
    setReady(true)
  }, [])

  const save = useCallback((value: AuthSession | null) => {
    setSession(value)
    try {
      if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      else localStorage.removeItem(STORAGE_KEY)
    } catch {}
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const value = await loginRequest({ email, password })
    save(value)
    return value.user
  }, [save])

  // Role yang tervalidasi server (dari membership) menjadi acuan bila berbeda dengan salinan lokal.
  const syncRole = useCallback((serverRole: UiRole) => {
    setSession((prev) => {
      if (!prev || prev.user?.role === serverRole || !ROLES[serverRole]) return prev
      const next: AuthSession = { ...prev, user: { ...prev.user, role: serverRole } }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [])

  const register = useCallback(async (payload: { name: string; email: string; password: string; role?: string }) => registerRequest(payload), [])

  const logout = useCallback(async () => {
    clearApiCache()
    save(null)
    await logoutRequest()
  }, [save])

  useEffect(() => {
    const unauthorized = () => { clearApiCache(); save(null); logoutRequest().catch(() => {}) }
    window.addEventListener(UNAUTH_EVENT, unauthorized)
    return () => window.removeEventListener(UNAUTH_EVENT, unauthorized)
  }, [save])

  const role = session?.user?.role ?? null
  const user = useMemo<AuthUser | null>(
    () => (session && role ? { ...session.user, person: session.user.name, label: ROLES[role].label, home: ROLES[role].home } : null),
    [session, role]
  )

  if (!ready) return null
  return <Ctx.Provider value={{ role, user, posyanduId: session?.posyanduId ?? null, login, register, logout, syncRole }}>{children}</Ctx.Provider>
}

export function Guard({ allow, serverRole = null, children }: { allow: UiRole[]; serverRole?: UiRole | null; children: ReactNode }) {
  const { role, syncRole } = useAuth()
  const router = useRouter()
  const mismatch = Boolean(role && serverRole && role !== serverRole)
  const target = !role ? '/masuk' : mismatch ? null : !allow.includes(role) ? ROLES[role].home : null
  useEffect(() => { if (mismatch && serverRole) syncRole(serverRole) }, [mismatch, serverRole, syncRole])
  useEffect(() => { if (target) router.replace(target) }, [target, router])
  return target || mismatch ? null : <>{children}</>
}

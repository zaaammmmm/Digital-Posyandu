import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { STORAGE_KEY, UNAUTH_EVENT, loginRequest, registerRequest } from '../lib/api.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export const ROLES = {
  parent: { label: 'Orang Tua', home: '/ortu' },
  cadre: { label: 'Kader', home: '/kader' },
  midwife: { label: 'Bidan', home: '/kader' },
}

const read = () => {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return s?.token && ROLES[s?.user?.role] ? s : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(read)

  const save = useCallback((s) => {
    setSession(s)
    try {
      if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
      else localStorage.removeItem(STORAGE_KEY)
    } catch {}
  }, [])

  const login = useCallback(async (email, password) => {
    const s = await loginRequest({ email, password })
    save(s)
    return s.user
  }, [save])

  /* Mengembalikan user bila backend langsung memberi token; null bila perlu masuk manual */
  const register = useCallback(async (payload) => {
    const s = await registerRequest(payload)
    if (s) save(s)
    return s ? s.user : null
  }, [save])

  const logout = useCallback(() => save(null), [save])

  // Token ditolak server (401) → keluar otomatis
  useEffect(() => {
    window.addEventListener(UNAUTH_EVENT, logout)
    return () => window.removeEventListener(UNAUTH_EVENT, logout)
  }, [logout])

  const role = session?.user.role ?? null
  const user = useMemo(
    () => (session ? { ...session.user, person: session.user.name, label: ROLES[role].label, home: ROLES[role].home } : null),
    [session, role]
  )

  return <Ctx.Provider value={{ role, user, token: session?.token ?? null, login, register, logout }}>{children}</Ctx.Provider>
}

export function Guard({ allow, children }) {
  const { role } = useAuth()
  if (!role) return <Navigate to="/masuk" replace />
  if (!allow.includes(role)) return <Navigate to={ROLES[role].home} replace />
  return children
}

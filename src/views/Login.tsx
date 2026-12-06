'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { TLink, useNav } from '../context/Transition.tsx'
import { ROLES, useAuth } from '../context/Auth.tsx'
import AuthLayout from '../components/AuthLayout.tsx'
import { Icon } from '../components/ui.tsx'

export default function Login() {
  const params = useSearchParams()
  const { role, login } = useAuth()
  const { go } = useNav()
  const [email, setEmail] = useState(() => params?.get('email') || '')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const leaving = useRef(false)
  const router = useRouter()
  const redirect = role && !leaving.current ? ROLES[role].home : null
  useEffect(() => { if (redirect) router.replace(redirect) }, [redirect, router])

  if (redirect) return null

  const sessionExpired = params?.get('sesi') === 'habis'
  const justRegistered = params?.get('daftar') === 'sukses'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const cleanEmail = email.trim()
    if (!cleanEmail || !password) return setError('Email dan kata sandi wajib diisi.')
    setError('')
    setBusy(true)
    try {
      leaving.current = true
      const user = await login(cleanEmail, password)
      go(ROLES[user.role].home)
    } catch (err) {
      leaving.current = false
      setError((err as Error)?.message || 'Gagal masuk. Coba lagi.')
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <nav className="auth-tabs" aria-label="Pilih masuk atau daftar">
        <span className="auth-tab on" aria-current="page">Masuk</span>
        <TLink to="/daftar" soft className="auth-tab">Daftar</TLink>
      </nav>

      <span className="pill"><Icon n="heart" size={14} /> Selamat datang</span>
      <h1>Masuk</h1>
      <p className="muted">Masuk dengan email dan kata sandi akun Posify Anda.</p>

      {sessionExpired && !error && (
        <div className="notice" style={{ marginTop: 14 }} role="status">
          <Icon n="info" size={18} />
          <p>Sesi Anda berakhir atau belum masuk. Silakan masuk kembali.</p>
        </div>
      )}

      {justRegistered && !error && (
        <div className="notice" style={{ marginTop: 14 }} role="status">
          <Icon n="check" size={18} />
          <p>Akun berhasil dibuat. Pastikan administrator Posyandu sudah mengaktifkan keanggotaan Anda di menu <b>Pengguna</b> sebelum masuk.</p>
        </div>
      )}

      <form className="auth-form" onSubmit={submit}>
        <label className="field">
          <span>Email</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (error) setError('') }}
            aria-invalid={Boolean(error)}
          />
        </label>
        <label className="field">
          <span>Kata sandi</span>
          <div className="pw-wrap">
            <input
              type={showPw ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              required
              placeholder="Kata sandi Anda"
              value={password}
              onChange={(e) => { setPassword(e.target.value); if (error) setError('') }}
              aria-invalid={Boolean(error)}
            />
            <button
              type="button"
              className="pw-toggle"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              aria-pressed={showPw}
            >
              <Icon n={showPw ? 'eyeOff' : 'eye'} size={18} />
            </button>
          </div>
        </label>

        {error && (
          <div className="notice notice-fix" role="alert"><Icon n="info" size={18} /><p>{error}</p></div>
        )}

        <button type="submit" className="btn btn-pri btn-lg full" disabled={busy || !email.trim() || !password}>
          {busy ? 'Memeriksa keanggotaan…' : <>Masuk <Icon n="arrow" size={20} /></>}
        </button>
      </form>

      <p className="alt">Belum punya akun? <TLink to="/daftar" soft>Daftar di sini</TLink></p>
    </AuthLayout>
  )
}

import { useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { TLink, useNav } from '../context/Transition.jsx'
import { ROLES, useAuth } from '../context/Auth.jsx'
import AuthLayout from '../components/AuthLayout.jsx'
import { Icon } from '../components/ui.jsx'

export default function Login() {
  const { role, login } = useAuth()
  const { go } = useNav()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const leaving = useRef(false) // supaya transisi tirai tidak dilewati saat baru berhasil masuk

  if (role && !leaving.current) return <Navigate to={ROLES[role].home} replace />

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      leaving.current = true
      const user = await login(email.trim(), password)
      go(ROLES[user.role].home)
    } catch (err) {
      leaving.current = false
      setError(err.message || 'Gagal masuk. Coba lagi.')
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <span className="pill"><Icon n="heart" size={14} /> Selamat datang</span>
      <h1>Masuk</h1>
      <p className="muted">Masuk dengan email dan kata sandi akun Posify Anda.</p>

      <form className="auth-form" onSubmit={submit}>
        <label className="field">
          <span>Email</span>
          <input type="email" name="email" autoComplete="email" inputMode="email" required placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(error)} />
        </label>
        <label className="field">
          <span>Kata sandi</span>
          <input type="password" name="password" autoComplete="current-password" required placeholder="Kata sandi Anda" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(error)} />
        </label>

        {error && (
          <div className="notice notice-fix" role="alert"><Icon n="info" size={18} /><p>{error}</p></div>
        )}

        <button type="submit" className="btn btn-pri btn-lg full" disabled={busy}>
          {busy ? 'Memproses…' : <>Masuk <Icon n="arrow" size={20} /></>}
        </button>
      </form>

      <p className="alt">Belum punya akun? <TLink to="/daftar">Daftar</TLink></p>
    </AuthLayout>
  )
}

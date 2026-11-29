import { useRef, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { TLink, useNav } from '../context/Transition.jsx'
import { ROLES, useAuth } from '../context/Auth.jsx'
import { REGISTER_ROLES } from '../config.js'
import { useToast } from '../components/Toast.jsx'
import AuthLayout from '../components/AuthLayout.jsx'
import { Icon } from '../components/ui.jsx'

const OPTIONS = [
  { id: 'parent', icon: 'heart', title: 'Orang Tua', desc: 'Lihat tumbuh kembang si kecil' },
  { id: 'cadre', icon: 'clipboard', title: 'Kader', desc: 'Catat kunjungan & pengukuran' },
  { id: 'midwife', icon: 'shield', title: 'Bidan', desc: 'Periksa & sahkan catatan' },
].filter((o) => REGISTER_ROLES.includes(o.id))

const MIN_PASSWORD = 8

export default function Register() {
  const [params] = useSearchParams()
  const { role, register } = useAuth()
  const { go } = useNav()
  const toast = useToast()
  const initial = OPTIONS.some((o) => o.id === params.get('role')) ? params.get('role') : OPTIONS[0]?.id
  const [sel, setSel] = useState(initial)
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const leaving = useRef(false)

  if (role && !leaving.current) return <Navigate to={ROLES[role].home} replace />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!form.name.trim()) return setError('Nama lengkap wajib diisi.')
    if (form.password.length < MIN_PASSWORD) return setError(`Kata sandi minimal ${MIN_PASSWORD} karakter.`)
    if (form.password !== form.confirm) return setError('Konfirmasi kata sandi belum sama.')
    setError('')
    setBusy(true)
    try {
      leaving.current = true
      const user = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password, role: sel })
      if (user) {
        go(ROLES[user.role].home)
      } else {
        // backend tidak langsung memberi token → arahkan ke halaman masuk
        toast('Akun berhasil dibuat. Silakan masuk.')
        go('/masuk')
      }
    } catch (err) {
      leaving.current = false
      setError(err.message || 'Pendaftaran gagal. Coba lagi.')
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <span className="pill"><Icon n="heart" size={14} /> Akun baru</span>
      <h1>Daftar</h1>
      <p className="muted">Buat akun Posify untuk mulai memakai buku Posyandu digital.</p>

      <form className="auth-form" onSubmit={submit}>
        {OPTIONS.length > 1 && (
          <>
            <p className="field-t" id="reg-role">Daftar sebagai</p>
            <div className="role-list tight" role="radiogroup" aria-labelledby="reg-role">
              {OPTIONS.map((o) => (
                <button type="button" key={o.id} role="radio" aria-checked={sel === o.id} className={`role-opt ${sel === o.id ? 'on' : ''}`} onClick={() => setSel(o.id)}>
                  {sel === o.id && <motion.span layoutId="role-ring" className="role-ring" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                  <span className="role-ic"><Icon n={o.icon} size={24} /></span>
                  <span className="role-tx"><strong>{o.title}</strong><small>{o.desc}</small></span>
                  <motion.span className="role-check" animate={{ scale: sel === o.id ? 1 : 0 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}><Icon n="check" size={16} sw={3} /></motion.span>
                </button>
              ))}
            </div>
          </>
        )}

        <label className="field">
          <span>Nama lengkap</span>
          <input type="text" name="name" autoComplete="name" required placeholder="Nama lengkap Anda" value={form.name} onChange={set('name')} />
        </label>
        <label className="field">
          <span>Email</span>
          <input type="email" name="email" autoComplete="email" inputMode="email" required placeholder="nama@email.com" value={form.email} onChange={set('email')} />
        </label>
        <label className="field">
          <span>Kata sandi</span>
          <input type="password" name="password" autoComplete="new-password" required minLength={MIN_PASSWORD} placeholder={`Minimal ${MIN_PASSWORD} karakter`} value={form.password} onChange={set('password')} />
        </label>
        <label className="field">
          <span>Ulangi kata sandi</span>
          <input type="password" name="confirm" autoComplete="new-password" required placeholder="Ketik ulang kata sandi" value={form.confirm} onChange={set('confirm')} />
        </label>

        {error && (
          <div className="notice notice-fix" role="alert"><Icon n="info" size={18} /><p>{error}</p></div>
        )}

        <button type="submit" className="btn btn-pri btn-lg full" disabled={busy}>
          {busy ? 'Memproses…' : <>Daftar <Icon n="arrow" size={20} /></>}
        </button>
      </form>

      <p className="alt">Sudah punya akun? <TLink to="/masuk">Masuk</TLink></p>
    </AuthLayout>
  )
}

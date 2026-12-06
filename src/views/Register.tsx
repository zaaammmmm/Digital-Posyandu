'use client'

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { TLink, useNav } from '../context/Transition.tsx'
import { ROLES, useAuth } from '../context/Auth.tsx'
import { REGISTER_ROLES } from '../config.ts'
import { useToast } from '../components/Toast.tsx'
import AuthLayout from '../components/AuthLayout.tsx'
import { Icon } from '../components/ui.tsx'

const OPTIONS = [
  { id: 'parent', icon: 'heart', title: 'Orang Tua', desc: 'Lihat tumbuh kembang si kecil' },
  { id: 'cadre', icon: 'clipboard', title: 'Kader', desc: 'Catat kunjungan & pengukuran' },
  { id: 'midwife', icon: 'shield', title: 'Bidan', desc: 'Periksa & sahkan catatan' },
].filter((o) => REGISTER_ROLES.includes(o.id))

const MIN_PASSWORD = 8

export default function Register() {
  const params = useSearchParams()
  const { role, register } = useAuth()
  const { go } = useNav()
  const toast = useToast()
  const roleParam = params?.get('role')
  const initial = OPTIONS.some((o) => o.id === roleParam) ? roleParam : OPTIONS[0]?.id
  const [sel, setSel] = useState(initial)
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const leaving = useRef(false)
  const router = useRouter()
  const redirect = role && !leaving.current ? ROLES[role].home : null
  useEffect(() => { if (redirect) router.replace(redirect) }, [redirect, router])

  if (redirect) return null

  const set = (k: 'name' | 'email' | 'password' | 'confirm') => (e: ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [k]: e.target.value })
    if (error) setError('')
  }

  const pwLongEnough = form.password.length >= MIN_PASSWORD
  const pwMatches = Boolean(form.confirm) && form.password === form.confirm
  const canSubmit = !busy && form.name.trim().length >= 2 && form.email.trim().includes('@') && pwLongEnough && pwMatches

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!form.name.trim()) return setError('Nama lengkap wajib diisi.')
    if (!pwLongEnough) return setError(`Kata sandi minimal ${MIN_PASSWORD} karakter.`)
    if (form.password !== form.confirm) return setError('Konfirmasi kata sandi belum sama.')
    setError('')
    setBusy(true)
    try {
      leaving.current = true
      const email = form.email.trim()
      const user = await register({ name: form.name.trim(), email, password: form.password, role: sel || undefined }) as { role: keyof typeof ROLES } | null
      if (user) {
        go(ROLES[user.role].home)
      } else {
        toast('Akun berhasil dibuat. Menunggu aktivasi admin.')
        setRegisteredEmail(email)
        setBusy(false)
      }
    } catch (err) {
      leaving.current = false
      setError((err as Error)?.message || 'Pendaftaran gagal. Coba lagi.')
      setBusy(false)
    }
  }

  if (registeredEmail) {
    return (
      <AuthLayout>
        <div className="auth-done">
          <span className="pill"><Icon n="check" size={14} /> Akun terdaftar</span>
          <h1>Menunggu Aktivasi</h1>
          <p className="muted">Akun <b>{registeredEmail}</b> berhasil dibuat di Firebase.</p>
          <div className="notice" style={{ marginTop: 14 }}>
            <Icon n="info" size={20} />
            <div>
              <p><b>Langkah berikutnya sebelum masuk:</b></p>
              <p>1. Minta administrator Posyandu mengaktifkan keanggotaan akun Anda di menu <b>Pengguna</b>.</p>
              <p>2. Untuk orang tua/wali, kader akan menautkan akun Anda ke profil anak.</p>
            </div>
          </div>
          <TLink to={`/masuk?daftar=sukses&email=${encodeURIComponent(registeredEmail)}`} soft className="btn btn-pri btn-lg full">
            Ke Halaman Masuk <Icon n="arrow" size={20} />
          </TLink>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <nav className="auth-tabs" aria-label="Pilih masuk atau daftar">
        <TLink to="/masuk" soft className="auth-tab">Masuk</TLink>
        <span className="auth-tab on" aria-current="page">Daftar</span>
      </nav>

      <span className="pill"><Icon n="heart" size={14} /> Akun baru</span>
      <h1>Daftar</h1>
      <p className="muted">Buat akun Posify untuk mulai memakai buku Posyandu digital.</p>

      <div className="notice" style={{ marginTop: 14 }}>
        <Icon n="shield" size={18} />
        <p>Setelah mendaftar, akun akan berstatus menunggu sampai administrator Posyandu mengaktifkan keanggotaan Anda.</p>
      </div>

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
          <div className="pw-wrap">
            <input type={showPw ? 'text' : 'password'} name="password" autoComplete="new-password" required minLength={MIN_PASSWORD} placeholder={`Minimal ${MIN_PASSWORD} karakter`} value={form.password} onChange={set('password')} />
            <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'} aria-pressed={showPw}>
              <Icon n={showPw ? 'eyeOff' : 'eye'} size={18} />
            </button>
          </div>
          {form.password.length > 0 && (
            <small className={`field-hint ${pwLongEnough ? 'ok' : 'err'}`}>
              {pwLongEnough ? `Panjang kata sandi memenuhi syarat (${form.password.length} karakter).` : `Kurang ${MIN_PASSWORD - form.password.length} karakter lagi (minimal ${MIN_PASSWORD}).`}
            </small>
          )}
        </label>
        <label className="field">
          <span>Ulangi kata sandi</span>
          <div className="pw-wrap">
            <input type={showConfirm ? 'text' : 'password'} name="confirm" autoComplete="new-password" required placeholder="Ketik ulang kata sandi" value={form.confirm} onChange={set('confirm')} />
            <button type="button" className="pw-toggle" onClick={() => setShowConfirm((v) => !v)} aria-label={showConfirm ? 'Sembunyikan konfirmasi kata sandi' : 'Lihat konfirmasi kata sandi'} aria-pressed={showConfirm}>
              <Icon n={showConfirm ? 'eyeOff' : 'eye'} size={18} />
            </button>
          </div>
          {form.confirm.length > 0 && (
            <small className={`field-hint ${pwMatches ? 'ok' : 'err'}`}>
              {pwMatches ? 'Kata sandi cocok.' : 'Konfirmasi kata sandi belum sama.'}
            </small>
          )}
        </label>

        {error && (
          <div className="notice notice-fix" role="alert"><Icon n="info" size={18} /><p>{error}</p></div>
        )}

        <button type="submit" className="btn btn-pri btn-lg full" disabled={!canSubmit}>
          {busy ? 'Membuat akun…' : <>Buat Akun <Icon n="arrow" size={20} /></>}
        </button>
      </form>

      <p className="alt">Sudah punya akun? <TLink to="/masuk" soft>Masuk di sini</TLink></p>
    </AuthLayout>
  )
}

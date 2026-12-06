'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '../context/Auth.tsx'
import { useToast } from '../components/Toast.tsx'
import { TLink } from '../context/Transition.tsx'
import { Badge, Counter, Icon, type IconName } from '../components/ui.tsx'
import { apiFetch } from '../lib/api.ts'
import { useApiMutation } from '../lib/data/use-api-data.ts'

const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })
const ROLE_LABELS: Record<string, string> = {
  parent: 'Orang Tua / Wali',
  cadre: 'Kader Posyandu',
  health_worker: 'Bidan / Nakes',
  posyandu_admin: 'Ketua / Admin Posyandu',
  content_reviewer: 'Reviewer Konten',
}
const todayMonth = () => new Date().toISOString().slice(0, 7)

type PosyanduProfile = {
  name?: string
  addressArea?: string
  village?: string
  district?: string
  regency?: string
  province?: string
  serviceSchedule?: string
  contact?: string
  status?: string
}

type MemberUser = {
  uid: string
  email: string | null
  displayName: string | null
  role: string
  status: string
}

type PendingUser = {
  uid: string
  email: string | null
  displayName: string
  requestedRole: string | null
  createdAt: string
}

export function AdminHome() {
  const { user } = useAuth()
  const [usersData, setUsersData] = useState<{ items: MemberUser[]; pendingUsers: PendingUser[] }>({ items: [], pendingUsers: [] })
  const [posyandu, setPosyandu] = useState<PosyanduProfile | null>(null)
  const [month, setMonth] = useState(todayMonth())
  const isSystemAdmin = user?.membershipRole === 'system_admin'

  useEffect(() => {
    apiFetch<PosyanduProfile>('/posyandu').then(setPosyandu).catch(() => {})
    apiFetch<{ items?: MemberUser[]; pendingUsers?: PendingUser[] }>('/users')
      .then((d) => setUsersData({ items: d?.items || [], pendingUsers: d?.pendingUsers || [] }))
      .catch(() => {})
  }, [])

  const activeUsers = usersData.items.filter((u) => u.status === 'active')
  const pendingCount = usersData.pendingUsers.length
  const cadres = activeUsers.filter((u) => u.role === 'cadre').length
  const parents = activeUsers.filter((u) => u.role === 'parent').length
  const healthWorkers = activeUsers.filter((u) => u.role === 'health_worker').length
  const fromDate = `${month}-01`
  const lastDay = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()
  const toDate = `${month}-${String(lastDay).padStart(2, '0')}`

  const statItems: Array<[IconName, string, number]> = [
    ['users', 'Anggota aktif', activeUsers.length],
    ['baby', 'Wali aktif', parents],
    ['clipboard', 'Kader aktif', cadres],
    ['shield', 'Bidan / Nakes', healthWorkers],
  ]

  return (
    <div className="page">
      <motion.header className="page-h" {...stagger(0)}>
        <div>
          <small>{isSystemAdmin ? 'Pengelola Sistem' : 'Administrator Posyandu'}</small>
          <h1>{posyandu?.name || 'Administrasi Posyandu'}</h1>
        </div>
      </motion.header>

      {isSystemAdmin && (
        <motion.div className="notice" {...stagger(1)}>
          <Icon n="lock" size={20} />
          <p>Prinsip least privilege: peran <b>Pengelola Sistem</b> mengelola konfigurasi akun dan tenant tanpa akses otomatis ke catatan kesehatan anak.</p>
        </motion.div>
      )}

      <div className="stats">
        {statItems.map(([ic, label, val], i) => (
          <motion.div key={label} className="stat" {...stagger(i + 1)}>
            <span className="m-ic"><Icon n={ic} size={20} /></span>
            <strong><Counter to={val} /></strong>
            <small>{label}</small>
          </motion.div>
        ))}
      </div>

      <div className="two">
        <motion.section className="card" {...stagger(5)}>
          <div className="card-h">
            <h3>Profil Posyandu</h3>
            <TLink to="/admin/posyandu" soft className="link-more">Kelola <Icon n="arrow" size={15} /></TLink>
          </div>
          <p><strong>{posyandu?.name || 'Memuat…'}</strong></p>
          <p className="muted">{posyandu?.addressArea || 'Alamat operasional belum diisi'}</p>
          <small className="muted">Jadwal: {posyandu?.serviceSchedule || 'Belum ditentukan'}</small>
        </motion.section>

        <motion.section className="card" {...stagger(6)}>
          <div className="card-h">
            <h3>Anggota &amp; Peran</h3>
            <TLink to="/admin/pengguna" soft className="link-more">Kelola <Icon n="arrow" size={15} /></TLink>
          </div>
          {pendingCount > 0 && (
            <div className="notice" style={{ marginBottom: 10 }}>
              <Icon n="bell" size={18} />
              <p><b>{pendingCount} pendaftar baru</b> belum memiliki membership aktif. Buka menu Pengguna untuk mengaktifkan.</p>
            </div>
          )}
          <p className="muted">Tambah akun, aktifkan keanggotaan warga/kader, atau ubah status peran pada Posyandu ini.</p>
          {!isSystemAdmin && (
            <div className="chat-foot" style={{ marginTop: 12 }}>
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Periode ekspor" />
              <a className="btn btn-pri" href={`/api/reports/export?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`} download>
                <Icon n="download" size={16} /> Ekspor Rekap CSV
              </a>
            </div>
          )}
        </motion.section>
      </div>
    </div>
  )
}

export function AdminPosyandu() {
  const toast = useToast()
  const [form, setForm] = useState({
    name: '', addressArea: '', village: '', district: '', regency: '', province: '', serviceSchedule: '', contact: '', status: 'active',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const data = await apiFetch<PosyanduProfile>('/posyandu')
      setForm({
        name: data.name || '', addressArea: data.addressArea || '', village: data.village || '',
        district: data.district || '', regency: data.regency || '', province: data.province || '',
        serviceSchedule: data.serviceSchedule || '', contact: data.contact || '', status: data.status || 'active',
      })
    } catch (e) { setError((e as Error)?.message || 'Profil Posyandu gagal dimuat') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return toast('Nama Posyandu wajib diisi')
    setSaving(true)
    try {
      await apiFetch('/posyandu', { method: 'PUT', body: form })
      toast('Profil Posyandu diperbarui')
    } catch (err) { toast((err as Error)?.message || 'Gagal memperbarui profil') }
    finally { setSaving(false) }
  }

  return (
    <div className="page">
      <motion.header className="page-h" {...stagger(0)}>
        <div><small>Pengaturan tenant aktif</small><h1>Profil Posyandu</h1></div>
      </motion.header>
      {loading ? <p className="muted" role="status">Memuat profil…</p>
        : error ? <div className="notice notice-fix"><Icon n="info" size={18} /><p>{error}</p></div>
        : (
          <motion.form className="card" onSubmit={save} {...stagger(1)}>
            <label className="field"><span>Nama Posyandu</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label className="field"><span>Alamat / Area Kerja</span><input value={form.addressArea} onChange={(e) => setForm({ ...form, addressArea: e.target.value })} /></label>
            <label className="field"><span>Kelurahan / Desa</span><input value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} /></label>
            <label className="field"><span>Kecamatan</span><input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} /></label>
            <label className="field"><span>Kabupaten / Kota</span><input value={form.regency} onChange={(e) => setForm({ ...form, regency: e.target.value })} /></label>
            <label className="field"><span>Provinsi</span><input value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} /></label>
            <label className="field"><span>Jadwal Layanan Rutin</span><input value={form.serviceSchedule} onChange={(e) => setForm({ ...form, serviceSchedule: e.target.value })} placeholder="Contoh: Setiap Rabu minggu ke-2 pukul 08.00 WIB" /></label>
            <label className="field"><span>Kontak Posyandu</span><input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="Nomor kontak atau petugas piket" /></label>
            <button type="submit" className="btn btn-pri" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan Profil'} <Icon n="check" size={18} /></button>
          </motion.form>
        )}
    </div>
  )
}

export function AdminUsers() {
  const { user: me } = useAuth()
  const toast = useToast()
  const [list, setList] = useState<MemberUser[]>([])
  const [pending, setPending] = useState<PendingUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { run, loading: saving } = useApiMutation()
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ displayName: '', email: '', password: '', role: 'cadre' })
  const [assignRoles, setAssignRoles] = useState<Record<string, string>>({})

  const reload = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const data = await apiFetch<{ items?: MemberUser[]; pendingUsers?: PendingUser[] }>('/users')
      setList(Array.isArray(data?.items) ? data.items : [])
      setPending(Array.isArray(data?.pendingUsers) ? data.pendingUsers : [])
    } catch (e) { setError((e as Error)?.message || 'Daftar pengguna gagal dimuat') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { reload() }, [reload])

  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.email.trim() || form.password.length < 12) return toast('Email valid dan kata sandi minimal 12 karakter wajib diisi')
    try {
      await run('/users', { method: 'POST', body: form })
      setForm({ displayName: '', email: '', password: '', role: 'cadre' })
      setShowCreate(false)
      await reload()
      toast('Akun dan keanggotaan Posyandu berhasil dibuat')
    } catch (err) { toast((err as Error)?.message || 'Gagal membuat pengguna') }
  }

  const activatePending = async (u: PendingUser) => {
    const chosenRole = assignRoles[u.uid] || (u.requestedRole && ROLE_LABELS[u.requestedRole] ? u.requestedRole : 'parent')
    try {
      await run('/memberships', { method: 'POST', body: { userId: u.uid, role: chosenRole, status: 'active' } })
      await reload()
      toast(`Akun ${u.displayName || u.email} diaktifkan sebagai ${ROLE_LABELS[chosenRole] || chosenRole}`)
    } catch (err) { toast((err as Error)?.message || 'Gagal mengaktifkan keanggotaan') }
  }

  const toggleStatus = async (item: MemberUser) => {
    const next = item.status === 'active' ? 'inactive' : 'active'
    try {
      await run(`/users/${encodeURIComponent(item.uid)}`, { method: 'PATCH', body: { status: next } })
      await reload()
      toast(`Keanggotaan diubah menjadi ${next === 'active' ? 'aktif' : 'nonaktif'}`)
    } catch (err) { toast((err as Error)?.message || 'Gagal mengubah status') }
  }

  const changeRole = async (item: MemberUser, nextRole: string) => {
    try {
      await run(`/users/${encodeURIComponent(item.uid)}`, { method: 'PATCH', body: { role: nextRole } })
      await reload()
      toast('Peran anggota diperbarui')
    } catch (err) { toast((err as Error)?.message || 'Gagal mengubah peran') }
  }

  return (
    <div className="page">
      <motion.header className="page-h" {...stagger(0)}>
        <div><small>{list.length} anggota · {pending.length} menunggu aktivasi</small><h1>Kelola Pengguna</h1></div>
        <button type="button" className="btn btn-pri" onClick={() => setShowCreate((v) => !v)}><Icon n="plus" size={18} /> Tambah akun</button>
      </motion.header>

      {showCreate && (
        <form className="card" onSubmit={create}>
          <h3>Buat akun &amp; keanggotaan baru</h3>
          <label className="field"><span>Nama lengkap</span><input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required /></label>
          <label className="field"><span>Email</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
          <label className="field"><span>Kata sandi awal (min. 12 karakter)</span><input type="password" minLength={12} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label>
          <label className="field"><span>Peran</span>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <div className="sheet-act">
            <button type="submit" className="btn btn-pri" disabled={saving}>{saving ? 'Menyimpan…' : 'Buat akun'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>Batal</button>
          </div>
        </form>
      )}

      {!loading && !error && pending.length > 0 && (
        <section className="card">
          <h3>Pendaftar baru menunggu aktivasi ({pending.length})</h3>
          <p className="muted">Akun yang mendaftar lewat halaman Daftar belum aktif sampai ditetapkan perannya pada Posyandu ini.</p>
          <ul className="vlist">
            {pending.map((u) => {
              const selected = assignRoles[u.uid] || (u.requestedRole && ROLE_LABELS[u.requestedRole] ? u.requestedRole : 'parent')
              return (
                <li key={u.uid} className="vcard">
                  <div className="vc-top">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong>{u.displayName || u.email || u.uid}</strong>
                      <small>{u.email || 'Tanpa email'}{u.requestedRole ? ` · pilihan daftar: ${ROLE_LABELS[u.requestedRole] || u.requestedRole}` : ''}</small>
                    </div>
                    <Badge s="pending" />
                  </div>
                  <div className="vc-act">
                    <select value={selected} disabled={saving} onChange={(e) => setAssignRoles({ ...assignRoles, [u.uid]: e.target.value })} aria-label={`Pilih peran ${u.displayName || u.uid}`}>
                      {Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                    <button type="button" className="btn btn-pri" disabled={saving} onClick={() => activatePending(u)}>
                      <Icon n="check" size={16} /> Aktifkan ke Posyandu
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {loading ? <p className="muted" role="status">Memuat pengguna…</p>
        : error ? <div className="notice notice-fix"><Icon n="info" size={18} /><p>{error}</p></div>
        : (
          <ul className="vlist">
            {list.map((u) => (
              <li key={u.uid} className="vcard">
                <div className="vc-top">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>{u.displayName || u.email || u.uid}</strong>
                    <small>{u.email || 'Email tidak tersedia'} · {ROLE_LABELS[u.role] || u.role}</small>
                  </div>
                  <Badge s={u.status === 'active' ? 'verified' : 'fix'} />
                </div>
                {u.uid !== me?.id && (
                  <div className="vc-act">
                    <select value={u.role} disabled={saving} onChange={(e) => changeRole(u, e.target.value)} aria-label={`Ubah peran ${u.displayName || u.uid}`}>
                      {Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                    <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => toggleStatus(u)}>
                      {u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
    </div>
  )
}

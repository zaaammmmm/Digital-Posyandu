'use client'

import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useToast } from '../components/Toast.tsx'
import { Avatar, Icon } from '../components/ui.tsx'
import { apiFetch } from '../lib/api.ts'
import { useApiData } from '../lib/data/use-api-data.ts'
import { childName, dateLabel, registration } from '../lib/data/format.ts'

const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })
const LABEL: Record<string, string> = { granted: 'Diberikan', withdrawn: 'Dicabut', declined: 'Ditolak' }

type ConsentHistoryItem = { id: string; capturedAt: string; consentStatus: string }
type ConsentStatus = {
  allowed: boolean
  purpose: string
  noticeVersion: string | null
  history: ConsentHistoryItem[]
}

export default function Privacy() {
  const toast = useToast()
  const kids = useApiData('/children')
  const [childId, setChildId] = useState('')
  const [status, setStatus] = useState<ConsentStatus | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const child = kids.data.find((k) => k.id === (childId || kids.data[0]?.id))
  const id = child?.id as string | undefined

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true); setError('')
    try { setStatus(await apiFetch<ConsentStatus>(`/consents/status?childId=${encodeURIComponent(id)}`)) }
    catch (e) { setStatus(null); setError((e as Error)?.message || 'Status persetujuan tidak dapat dimuat') }
    finally { setLoading(false) }
  }, [id])
  useEffect(() => { load() }, [load])

  const choose = async (consentStatus: 'granted' | 'withdrawn' | 'declined') => {
    if (!status?.noticeVersion || saving) return
    setSaving(true)
    try {
      await apiFetch('/consents', { method: 'POST', body: { childId: id, purpose: status.purpose, noticeVersion: status.noticeVersion, consentStatus } })
      await load()
      toast(consentStatus === 'granted' ? 'Persetujuan ringkasan AI diberikan' : 'Pilihan Anda disimpan')
    } catch (e) { toast((e as Error)?.message || 'Pilihan gagal disimpan') }
    finally { setSaving(false) }
  }

  return <div className="page">
    <motion.header className="page-h" {...stagger(0)}><div><small>{child ? childName(child) : 'Pilih anak'}</small><h1>Privasi &amp; Persetujuan</h1></div></motion.header>
    {kids.data.length > 1 && <div className="pick-grid">{kids.data.map((k) => <button key={k.id} type="button" className={`pick ${k.id === id ? 'on' : ''}`} onClick={() => setChildId(k.id)} aria-pressed={k.id === id}><Avatar name={childName(k)} size={44}/><strong>{childName(k).split(' ')[0]}</strong><small>{registration(k)}</small></button>)}</div>}
    {!kids.loading && !kids.data.length && <div className="notice"><Icon n="info" size={18}/><p>Belum ada anak yang tertaut ke akun Anda. Mintalah kader Posyandu menautkan akun Anda ke data anak.</p></div>}
    {id && <>
      <motion.section className="card" {...stagger(1)}>
        <h3><Icon n="sparkle" size={20}/> Ringkasan otomatis (AI)</h3>
        <p>Setelah kunjungan disahkan petugas, aplikasi dapat membuat ringkasan singkat dari data terverifikasi. Jika persetujuan dicabut, ringkasan baru tidak dibuat dan ringkasan AI yang sudah ada tidak ditampilkan. Data pengukuran dan jadwal tetap tersedia. Persetujuan ini terpisah dari persetujuan layanan Posyandu lainnya.</p>
        <div className="notice"><Icon n="lock" size={20}/><div>
          <p><b>Data yang diproses:</b> umur dalam bulan, jenis kelamin untuk referensi pertumbuhan, tanggal kunjungan, hasil antropometri, perubahan dari kunjungan sebelumnya, layanan terverifikasi, pengingat dari katalog yang disahkan, dan cuplikan edukasi yang telah disetujui.</p>
          <p><b>Tidak dikirim:</b> nama lengkap, kontak, NIK, dan alamat lengkap anak/wali.</p>
          <p><b>Pemrosesan eksternal:</b> jika layanan Gemini dikonfigurasi, payload ringkasan dikirim ke penyedia tersebut.</p>
        </div></div>
        {loading ? <p className="muted" role="status">Memuat status…</p>
          : error ? <div className="notice notice-fix"><Icon n="info" size={18}/><p>{error}</p></div>
          : status && <>
            <p>Status saat ini: <b>{status.allowed ? 'Diizinkan' : 'Tidak diizinkan'}</b> · Versi pemberitahuan: {status.noticeVersion || 'Belum dikonfigurasi'}</p>
            {!status.noticeVersion && <div className="notice notice-fix"><Icon n="info" size={18}/><p>Pemberitahuan persetujuan AI belum dikonfigurasi administrator, sehingga pilihan belum dapat disimpan.</p></div>}
            <div className="chat-foot">
              <button className="btn btn-pri" disabled={saving || !status.noticeVersion || status.allowed} onClick={() => choose('granted')}><Icon n="check" size={18}/> Izinkan</button>
              <button className="btn btn-ghost" disabled={saving || !status.noticeVersion || !status.allowed} onClick={() => choose('withdrawn')}>Cabut persetujuan</button>
              <button className="btn btn-ghost" disabled={saving || !status.noticeVersion} onClick={() => choose('declined')}>Tolak</button>
            </div>
          </>}
      </motion.section>
      {status && <motion.section className="card" {...stagger(2)}>
        <h3>Riwayat pilihan</h3>
        {!status.history.length ? <p className="muted">Belum ada pilihan yang dicatat.</p>
          : <ul className="chat-sources"><li/>{status.history.map((h) => <li key={h.id}>{dateLabel(h.capturedAt.slice(0, 10))} — <b>{LABEL[h.consentStatus] || h.consentStatus}</b></li>)}</ul>}
      </motion.section>}
    </>}
  </div>
}

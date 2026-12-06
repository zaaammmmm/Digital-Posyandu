'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAuth } from '../context/Auth.tsx'
import { useToast } from '../components/Toast.tsx'
import { Icon } from '../components/ui.tsx'
import { TLink } from '../context/Transition.tsx'
import { useApiData, useApiMutation } from '../lib/data/use-api-data.ts'
import { childName, dateLabel, fmt } from '../lib/data/format.ts'

const spring = { type: 'spring' as const, stiffness: 260, damping: 20 }
const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })

const STATUS: Record<string, string> = {
  pending_review: 'Menunggu tinjauan',
  accepted_pending_correction: 'Diterima, menunggu koreksi nilai',
  rejected: 'Ditolak',
  corrected: 'Sudah dikoreksi',
}
const TABS = [['pending_review', 'Menunggu'], ['accepted_pending_correction', 'Perlu koreksi nilai'], ['done', 'Selesai']] as const
const tabOf = (s: string) => (s === 'pending_review' || s === 'accepted_pending_correction') ? s : 'done'

/** Koreksi nilai: membuat versi baru, kunjungan kembali ke menunggu verifikasi, tercatat di audit. */
function ValueForm({ visit, onDone }: { visit?: Record<string, any>; onDone: () => Promise<void> | void }) {
  const toast = useToast()
  const { run, loading } = useApiMutation()
  const m = visit?.measurement || {}
  const [weightKg, setWeight] = useState(String(m.weightKg ?? ''))
  const [lengthHeightCm, setLength] = useState(String(m.lengthHeightCm ?? ''))
  const [measurementType, setType] = useState(m.measurementType === 'recumbent_length' ? 'recumbent_length' : 'standing_height')
  const [reason, setReason] = useState('')
  const ok = reason.trim().length >= 5 && Number.isFinite(Number(weightKg)) && weightKg !== '' && Number.isFinite(Number(lengthHeightCm)) && lengthHeightCm !== ''
  const submit = async () => {
    if (!visit) return
    try {
      await run(`/visits/${encodeURIComponent(visit.id)}/correct`, { method: 'POST', body: { reason, updatedMeasurements: { weightKg: Number(weightKg), lengthHeightCm: Number(lengthHeightCm), measurementType } } })
      toast('Koreksi tersimpan sebagai versi baru dan menunggu verifikasi ulang')
      onDone()
    } catch (e) { toast((e as Error)?.message || 'Koreksi gagal disimpan') }
  }
  if (!m.weightKg && !m.lengthHeightCm) return <div className="notice notice-fix"><Icon n="flag" size={18}/><p>Pengukuran aktif untuk kunjungan ini tidak ditemukan.</p></div>
  return <div className="reject-form">
    <div className="notice"><Icon n="lock" size={20}/><p>Nilai lama <b>tidak dihapus</b>. Koreksi membuat versi baru dan tercatat di audit beserta alasannya.</p></div>
    <label className="field"><span>Berat badan (kg)</span><input type="number" step="0.05" value={weightKg} onChange={e => setWeight(e.target.value)}/></label>
    <label className="field"><span>Panjang/tinggi badan (cm)</span><input type="number" step="0.1" value={lengthHeightCm} onChange={e => setLength(e.target.value)}/></label>
    <div className="chips">{[['standing_height', 'Berdiri (tinggi)'], ['recumbent_length', 'Terlentang (panjang)']].map(([k, l]) => <button key={k} type="button" className={`chip-btn ${measurementType === k ? 'on' : ''}`} onClick={() => setType(k)}>{measurementType === k && <Icon n="check" size={14}/>} {l}</button>)}</div>
    <label className="field"><span>Alasan koreksi</span><textarea rows={3} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} placeholder="Wajib diisi, minimal 5 karakter"/></label>
    <button className="btn btn-pri" disabled={loading || !ok} onClick={submit}>{loading ? 'Menyimpan…' : 'Simpan koreksi'} <Icon n="arrow" size={18}/></button>
  </div>
}

export default function Corrections() {
  const { role } = useAuth()
  const toast = useToast()
  const can = role === 'midwife'
  const requests = useApiData('/corrections', { enabled: can })
  const visits = useApiData('/visits', { enabled: can })
  const kids = useApiData('/children', { enabled: can })
  const { run, loading: saving } = useApiMutation()
  const [tab, setTab] = useState<string>('pending_review')
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const shown = requests.data.filter(r => tabOf(r.status) === tab)
  const visitOf = (id: string) => visits.data.find(v => v.id === id)
  const kidOf = (v?: Record<string, any>) => childName(kids.data.find(c => c.id === v?.childId))

  const decide = async (item: Record<string, any>, decision: 'accepted' | 'rejected') => {
    try {
      await run(`/corrections/${encodeURIComponent(item.id)}`, { method: 'PATCH', body: { decision, note } })
      setOpen(null); setNote('')
      await requests.reload()
      toast(decision === 'accepted' ? 'Permintaan diterima. Lanjutkan dengan koreksi nilai' : 'Permintaan ditolak')
    } catch (e) { toast((e as Error)?.message || 'Keputusan gagal disimpan') }
  }

  return <div className="page">
    <motion.header className="page-h" {...stagger(0)}><div><small>Petugas berwenang</small><h1>Permintaan koreksi</h1></div>
      <TLink to="/kader/verifikasi" soft className="btn btn-ghost"><Icon n="back" size={16}/> Antrean verifikasi</TLink>
    </motion.header>
    {!can && <motion.div className="notice" {...stagger(1)}><Icon n="lock" size={20}/><p>Hanya <b>bidan/petugas berwenang</b> yang dapat meninjau permintaan koreksi dari wali.</p></motion.div>}
    {can && <>
      <motion.div className="notice" {...stagger(1)}><Icon n="info" size={20}/><p>Keputusan di sini hanya mencatat tinjauan. Perubahan nilai dilakukan lewat koreksi berversi yang tercatat di audit.</p></motion.div>
      <div className="chips">{TABS.map(([k, l]) => <button key={k} className={`chip-btn ${tab === k ? 'on' : ''}`} onClick={() => { setTab(k); setOpen(null) }}>{l} <b className="cnt">{requests.data.filter(r => tabOf(r.status) === k).length}</b></button>)}</div>
      {requests.loading ? <p className="muted" role="status">Memuat permintaan…</p>
        : requests.error ? <div className="notice"><Icon n="info" size={18}/><p>{requests.error}</p></div>
        : <ul className="vlist"><AnimatePresence mode="popLayout">{shown.map(item => {
          const v = visitOf(item.visitId)
          return <motion.li key={item.id} layout initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 120 }} transition={spring} className="vcard">
            <div className="vc-top"><div><strong>{kidOf(v)}</strong><small>Kunjungan {dateLabel(v?.visitDate)} · diajukan {dateLabel(String(item.createdAt || '').slice(0, 10))}</small></div></div>
            <p>{item.reason}</p>
            {v?.measurement && <div className="vc-vals"><div><Icon n="scale" size={16}/><b>{fmt(v.measurement.weightKg)} kg</b></div><div><Icon n="ruler" size={16}/><b>{fmt(v.measurement.lengthHeightCm)} cm</b></div></div>}
            <small className="muted">{STATUS[item.status] || item.status}</small>
            {item.reviewNote && <small className="muted">Catatan petugas: {item.reviewNote}</small>}
            {item.status === 'pending_review' && (open === item.id
              ? <div className="reject"><input autoFocus value={note} onChange={e => setNote(e.target.value)} placeholder="Catatan keputusan (min. 5 karakter)" aria-label="Catatan keputusan"/>
                <button className="btn btn-pri" disabled={saving || note.trim().length < 5} onClick={() => decide(item, 'accepted')}>Terima</button>
                <button className="btn btn-ghost" disabled={saving || note.trim().length < 5} onClick={() => decide(item, 'rejected')}>Tolak</button>
                <button className="btn btn-ghost" onClick={() => { setOpen(null); setNote('') }}>Batal</button></div>
              : <div className="vc-act"><button className="btn btn-pri" onClick={() => { setOpen(item.id); setNote('') }}><Icon n="check" size={18}/> Tinjau</button></div>)}
            {item.status === 'accepted_pending_correction' && (open === item.id
              ? <ValueForm visit={v} onDone={async () => { setOpen(null); await Promise.all([requests.reload(), visits.reload()]) }}/>
              : <div className="vc-act"><button className="btn btn-pri" onClick={() => setOpen(item.id)}><Icon n="edit" size={16}/> Koreksi nilai</button></div>)}
          </motion.li>
        })}</AnimatePresence>
          {!shown.length && <li className="empty"><Icon n="check" size={28}/><br/>Tidak ada permintaan pada kategori ini.</li>}</ul>}
    </>}
  </div>
}

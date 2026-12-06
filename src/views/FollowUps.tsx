'use client'

import { motion } from 'framer-motion'
import { TLink } from '../context/Transition.tsx'
import { useAuth } from '../context/Auth.tsx'
import { Icon } from '../components/ui.tsx'
import { useApiData } from '../lib/data/use-api-data.ts'
import { childName, dateLabel } from '../lib/data/format.ts'

const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })
const KIND: Record<string, string> = { immunization: 'Imunisasi', supplement: 'Vitamin' }

export default function FollowUps() {
  const { role } = useAuth()
  const can = role === 'cadre'
  const visits = useApiData('/visits', { enabled: can })
  const kids = useApiData('/children', { enabled: can })
  const services = useApiData('/services?status=rejected', { enabled: can })
  const returned = visits.data.filter((v) => v.verificationStatus === 'needs_correction')
  const nameOf = (id: string) => childName(kids.data.find((c) => c.id === id))

  return <div className="page">
    <motion.header className="page-h" {...stagger(0)}><div><small>Catatan yang dikembalikan petugas kesehatan</small><h1>Tindak lanjut</h1></div></motion.header>
    {!can && <motion.div className="notice" {...stagger(1)}><Icon n="lock" size={20}/><p>Halaman ini untuk <b>kader</b>: catatan yang dikembalikan bidan dan perlu dicatat ulang dengan data yang benar.</p></motion.div>}
    {can && <>
      <motion.section className="card" {...stagger(1)}>
        <h3>Kunjungan dikembalikan ({returned.length})</h3>
        {(visits.loading || kids.loading) ? <p className="muted" role="status">Memuat data…</p>
          : visits.error ? <div className="notice"><Icon n="info" size={18}/><p>{visits.error}</p></div>
          : !returned.length ? <p className="muted">Tidak ada kunjungan yang perlu ditindaklanjuti.</p>
          : <ul className="vlist">{returned.map((v) => <li key={v.id} className="vcard">
            <strong>{nameOf(v.childId)} · kunjungan {dateLabel(v.visitDate)}</strong>
            <div className="notice notice-fix"><Icon n="flag" size={18}/><p>Alasan petugas: {v.rejectionReason || '-'}</p></div>
            <div className="vc-act"><TLink to={`/kader/kunjungan?anak=${encodeURIComponent(v.childId)}`} soft className="btn btn-pri"><Icon n="plus" size={16}/> Catat ulang kunjungan</TLink></div>
          </li>)}</ul>}
      </motion.section>
      <motion.section className="card" {...stagger(2)}>
        <h3>Imunisasi &amp; vitamin ditolak ({services.data.length})</h3>
        {services.loading ? <p className="muted" role="status">Memuat data…</p>
          : services.error ? <div className="notice"><Icon n="info" size={18}/><p>{services.error}</p></div>
          : !services.data.length ? <p className="muted">Tidak ada catatan layanan yang ditolak.</p>
          : <ul className="vlist">{services.data.map((s) => <li key={`${s.kind}-${s.id}`} className="vcard">
            <strong>{s.childName} · {KIND[s.kind]}: {s.label} · {dateLabel(s.date)}</strong>
            <div className="notice notice-fix"><Icon n="flag" size={18}/><p>Alasan petugas: {s.reason || '-'}</p></div>
            <div className="vc-act"><TLink to={`/kader/layanan?anak=${encodeURIComponent(s.childId)}`} soft className="btn btn-pri"><Icon n="plus" size={16}/> Catat ulang</TLink></div>
          </li>)}</ul>}
      </motion.section>
    </>}
  </div>
}

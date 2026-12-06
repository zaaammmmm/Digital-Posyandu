'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAuth } from '../context/Auth.tsx'
import { useToast } from '../components/Toast.tsx'
import { Avatar, Icon } from '../components/ui.tsx'
import { useApiData, useApiMutation } from '../lib/data/use-api-data.ts'
import { childName, dateLabel, registration } from '../lib/data/format.ts'

const spring = { type: 'spring' as const, stiffness: 260, damping: 20 }
const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })
const today = () => new Date().toISOString().slice(0, 10)
const KIND: Record<string, string> = { immunization: 'Imunisasi', supplement: 'Vitamin' }

function RecordForm() {
  const toast = useToast()
  const kids = useApiData('/children')
  const { run, loading } = useApiMutation()
  const [kid, setKid] = useState('')
  const [kind, setKind] = useState<'immunization' | 'supplement'>('immunization')
  const [code, setCode] = useState('')
  const [dose, setDose] = useState('')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')

  // Tautan "Catat ulang" dari Tindak lanjut membawa ?anak=<id>.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('anak')
    if (id && kids.data.some((k) => k.id === id)) setKid(id)
  }, [kids.data])

  const ok = kid && code.trim() && date
  const submit = async () => {
    const body = kind === 'immunization'
      ? { childId: kid, vaccineCode: code.trim(), doseSequence: dose.trim() || null, administrationDate: date, facility: notes.trim() || null }
      : { childId: kid, supplementType: code.trim(), administrationDate: date, notes: notes.trim() || null }
    try {
      await run(kind === 'immunization' ? '/immunizations' : '/supplements', { method: 'POST', body })
      setCode(''); setDose(''); setNotes('')
      toast('Tersimpan, menunggu verifikasi tenaga kesehatan')
    } catch (e) { toast((e as Error)?.message || 'Catatan gagal disimpan') }
  }

  return <motion.section className="card" {...stagger(2)}>
    <h3>Catat imunisasi / vitamin</h3>
    <p className="muted">Catatan baru berstatus menunggu verifikasi petugas kesehatan.</p>
    <h4 className="field-t">Anak</h4>
    <div className="pick-grid">{kids.data.map((k) => <button key={k.id} type="button" className={`pick ${kid === k.id ? 'on' : ''}`} onClick={() => setKid(k.id)} aria-pressed={kid === k.id}>
      <Avatar name={childName(k)} size={44}/><strong>{childName(k).split(' ')[0]}</strong><small>{registration(k)}</small></button>)}</div>
    {!kids.data.length && <p className="muted">{kids.loading ? 'Memuat data anak…' : kids.error || 'Belum ada anak terdaftar.'}</p>}
    <div className="chips">{([['immunization', 'Imunisasi'], ['supplement', 'Vitamin / suplemen']] as const).map(([k, l]) => <button key={k} type="button" className={`chip-btn ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{kind === k && <Icon n="check" size={14}/>} {l}</button>)}</div>
    <label className="field"><span>{kind === 'immunization' ? 'Kode / nama vaksin' : 'Jenis vitamin / suplemen'}</span><input value={code} onChange={(e) => setCode(e.target.value)} placeholder={kind === 'immunization' ? 'Misal: campak' : 'Misal: vitamin A'}/></label>
    {kind === 'immunization' && <label className="field"><span>Dosis ke (opsional)</span><input value={dose} onChange={(e) => setDose(e.target.value)}/></label>}
    <label className="field"><span>Tanggal pemberian</span><input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)}/></label>
    <label className="field"><span>{kind === 'immunization' ? 'Fasilitas (opsional)' : 'Catatan (opsional)'}</span><input value={notes} onChange={(e) => setNotes(e.target.value)}/></label>
    <button className="btn btn-pri" disabled={loading || !ok} onClick={submit}>{loading ? 'Menyimpan…' : 'Simpan'} <Icon n="arrow" size={18}/></button>
  </motion.section>
}

function ReviewQueue() {
  const toast = useToast()
  const { data, loading, error, reload } = useApiData('/services?status=pending_verification')
  const { run, loading: saving } = useApiMutation()
  const [rej, setRej] = useState<string | null>(null)
  const [why, setWhy] = useState('')
  const decide = async (it: Record<string, any>, decision: 'verified' | 'rejected') => {
    const path = `${it.kind === 'immunization' ? '/immunizations' : '/supplements'}/${encodeURIComponent(it.id)}/review`
    try {
      await run(path, { method: 'POST', body: decision === 'rejected' ? { decision, reason: why } : { decision } })
      setRej(null); setWhy('')
      await reload()
      toast(decision === 'verified' ? 'Catatan layanan disahkan' : 'Catatan layanan dikembalikan ke kader')
    } catch (e) { toast((e as Error)?.message || 'Keputusan gagal disimpan') }
  }
  if (loading) return <p className="muted" role="status">Memuat antrean…</p>
  if (error) return <div className="notice"><Icon n="info" size={18}/><p>{error}</p></div>
  return <ul className="vlist"><AnimatePresence mode="popLayout">{data.map((it) => <motion.li key={`${it.kind}-${it.id}`} layout initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 120 }} transition={spring} className="vcard">
    <div className="vc-top"><Avatar name={it.childName} size={44}/><div><strong>{it.childName}</strong><small>{it.registrationNumber} · {KIND[it.kind]}: {it.label} · {dateLabel(it.date)}</small></div></div>
    {rej === `${it.kind}-${it.id}`
      ? <div className="reject"><input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Alasan wajib diisi" aria-label="Alasan penolakan"/>
        <button className="btn btn-pri" disabled={saving || why.trim().length < 5} onClick={() => decide(it, 'rejected')}>Kirim</button>
        <button className="btn btn-ghost" onClick={() => setRej(null)}>Batal</button></div>
      : <div className="vc-act"><button className="btn btn-pri" disabled={saving} onClick={() => decide(it, 'verified')}><Icon n="check" size={18}/> Sahkan</button>
        <button className="btn btn-ghost" disabled={saving} onClick={() => { setRej(`${it.kind}-${it.id}`); setWhy('') }}><Icon n="flag" size={16}/> Tolak</button></div>}
  </motion.li>)}</AnimatePresence>
    {!data.length && <li className="empty"><Icon n="check" size={28}/><br/>Tidak ada catatan layanan yang menunggu.</li>}</ul>
}

function ScreeningForm() {
  const toast = useToast()
  const kids = useApiData('/children')
  const { run, loading } = useApiMutation()
  const [kid, setKid] = useState('')
  const [instrumentName, setInstrumentName] = useState('KPSP')
  const [instrumentVersion, setInstrumentVersion] = useState('Kemenkes-2022')
  const [resultCategory, setResultCategory] = useState('sesuai')
  const [referralPathway, setReferralPathway] = useState('')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')

  const submit = async () => {
    if (!kid || !instrumentName.trim() || !instrumentVersion.trim()) return toast('Pilih anak dan lengkapi instrumen skrining')
    try {
      await run('/screenings', {
        method: 'POST',
        body: {
          childId: kid, screeningDate: date, instrumentName, instrumentVersion,
          resultCategory, referralPathway: referralPathway || undefined, notes: notes || undefined,
        },
      })
      setReferralPathway(''); setNotes('')
      toast('Hasil skrining tersimpan, menunggu verifikasi tenaga kesehatan')
    } catch (e) { toast((e as Error)?.message || 'Gagal menyimpan skrining') }
  }

  return <motion.section className="card" {...stagger(2)}>
    <h3>Catat pemantauan tumbuh kembang</h3>
    <p className="muted">Gunakan instrumen resmi (misal KPSP). Sistem tidak mendiagnosis keterlambatan perkembangan.</p>
    <h4 className="field-t">Anak</h4>
    <div className="pick-grid">{kids.data.map((k) => <button key={k.id} type="button" className={`pick ${kid === k.id ? 'on' : ''}`} onClick={() => setKid(k.id)} aria-pressed={kid === k.id}>
      <Avatar name={childName(k)} size={44}/><strong>{childName(k).split(' ')[0]}</strong><small>{registration(k)}</small></button>)}</div>
    <label className="field"><span>Instrumen resmi</span><input value={instrumentName} onChange={(e) => setInstrumentName(e.target.value)} /></label>
    <label className="field"><span>Versi instrumen</span><input value={instrumentVersion} onChange={(e) => setInstrumentVersion(e.target.value)} /></label>
    <label className="field"><span>Tanggal skrining</span><input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
    <div className="field"><span>Hasil instrumen</span>
      <div className="chips">{([['sesuai', 'Sesuai usia'], ['meragukan', 'Meragukan'], ['perlu_rujukan', 'Perlu rujukan'], ['perlu_verifikasi', 'Perlu verifikasi']] as const).map(([k, l]) => (
        <button key={k} type="button" className={`chip-btn ${resultCategory === k ? 'on' : ''}`} onClick={() => setResultCategory(k)}>{resultCategory === k && <Icon n="check" size={14}/>} {l}</button>
      ))}</div>
    </div>
    <label className="field"><span>Alur tindak lanjut / rujukan disetujui (opsional)</span><input value={referralPathway} onChange={(e) => setReferralPathway(e.target.value)} placeholder="Contoh: Rujuk evaluasi Puskesmas / stimulasi ulang 2 minggu" /></label>
    <label className="field"><span>Catatan (opsional)</span><input value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
    <button className="btn btn-pri" disabled={loading || !kid} onClick={submit}>{loading ? 'Menyimpan…' : 'Simpan skrining'} <Icon n="arrow" size={18}/></button>
  </motion.section>
}

function ScreeningQueue() {
  const toast = useToast()
  const { data, loading, error, reload } = useApiData('/screenings?status=pending_verification')
  const { data: kids } = useApiData('/children')
  const { run, loading: saving } = useApiMutation()
  const [rej, setRej] = useState<string | null>(null)
  const [why, setWhy] = useState('')
  const decide = async (it: Record<string, any>, decision: 'verified' | 'rejected') => {
    try {
      await run(`/screenings/${encodeURIComponent(it.id)}/review`, { method: 'POST', body: decision === 'rejected' ? { decision, reason: why } : { decision } })
      setRej(null); setWhy('')
      await reload()
      toast(decision === 'verified' ? 'Catatan skrining disahkan' : 'Catatan skrining ditolak')
    } catch (e) { toast((e as Error)?.message || 'Gagal memproses keputusan') }
  }
  if (loading) return <p className="muted" role="status">Memuat antrean skrining…</p>
  if (error) return <div className="notice"><Icon n="info" size={18}/><p>{error}</p></div>
  return <ul className="vlist">{data.map((it) => {
    const k = kids.find((c) => c.id === it.childId)
    return <li key={it.id} className="vcard">
      <div className="vc-top"><Avatar name={childName(k)} size={44}/><div><strong>{childName(k) || 'Anak'}</strong><small>{it.instrumentName} ({it.instrumentVersion}) · {it.resultCategory || it.result} · {dateLabel(it.screeningDate)}</small></div></div>
      {(it.referralPathway || it.followUpAction) && <p className="muted">Tindak lanjut: {it.referralPathway || it.followUpAction}</p>}
      {rej === it.id
        ? <div className="reject"><input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Alasan wajib diisi" />
          <button className="btn btn-pri" disabled={saving || why.trim().length < 5} onClick={() => decide(it, 'rejected')}>Kirim</button>
          <button className="btn btn-ghost" onClick={() => setRej(null)}>Batal</button></div>
        : <div className="vc-act"><button className="btn btn-pri" disabled={saving} onClick={() => decide(it, 'verified')}><Icon n="check" size={18}/> Sahkan</button>
          <button className="btn btn-ghost" disabled={saving} onClick={() => { setRej(it.id); setWhy('') }}><Icon n="flag" size={16}/> Tolak</button></div>}
    </li>
  })}{!data.length && <li className="empty"><Icon n="check" size={28}/><br/>Tidak ada skrining yang menunggu verifikasi.</li>}</ul>
}

export default function Services() {
  const { role } = useAuth()
  const can = role === 'midwife'
  const [tab, setTab] = useState<'catat' | 'skrining' | 'verifikasi'>('catat')
  return <div className="page">
    <motion.header className="page-h" {...stagger(0)}><div><small>Imunisasi, vitamin &amp; tumbuh kembang</small><h1>Layanan</h1></div></motion.header>
    <div className="chips">
      <button className={`chip-btn ${tab === 'catat' ? 'on' : ''}`} onClick={() => setTab('catat')}>Catat</button>
      <button className={`chip-btn ${tab === 'skrining' ? 'on' : ''}`} onClick={() => setTab('skrining')}>Tumbuh Kembang</button>
      <button className={`chip-btn ${tab === 'verifikasi' ? 'on' : ''}`} onClick={() => setTab('verifikasi')}>Verifikasi</button>
    </div>
    {tab === 'catat' && <RecordForm/>}
    {tab === 'skrining' && <ScreeningForm/>}
    {tab === 'verifikasi' && (can ? <><ReviewQueue/><h3 className="sec-t">Verifikasi skrining tumbuh kembang</h3><ScreeningQueue/></> : <motion.div className="notice" {...stagger(1)}><Icon n="lock" size={20}/><p>Hanya <b>bidan/petugas berwenang</b> yang dapat mengesahkan atau menolak catatan layanan.</p></motion.div>)}
  </div>
}

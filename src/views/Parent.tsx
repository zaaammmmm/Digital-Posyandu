'use client'

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TLink } from '../context/Transition.tsx'
import { useToast } from '../components/Toast.tsx'
import GrowthChart, { type ChartDatum } from '../components/GrowthChart.tsx'
import { Avatar, Badge, Counter, Icon, Typewriter, type IconName } from '../components/ui.tsx'
import { apiFetch } from '../lib/api.ts'
import { useApiData } from '../lib/data/use-api-data.ts'
import { ageMonths, childName, dateLabel, fmt, registration, sexLabel } from '../lib/data/format.ts'

const spring = { type: 'spring' as const, stiffness: 260, damping: 20 }
const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })
const statusOf = (value: unknown) => value === 'verified' ? 'verified' : value === 'pending_verification' ? 'pending' : ['needs_correction', 'rejected'].includes(String(value)) ? 'fix' : value === 'scheduled' ? 'scheduled' : 'unrecorded'
const dateOfVisit = (visit: Record<string, any> | undefined): string => visit?.visitDate || visit?.createdAt?.slice?.(0, 10) || ''
const measurementOf = (visit: Record<string, any> | undefined): Record<string, any> => visit?.measurement || {}
const chartRows = (visits: Array<Record<string, any>>): ChartDatum[] => visits.filter(v => v.verificationStatus === 'verified' && v.measurement && !v.measurement.supersededAt)
  .sort((a, b) => dateOfVisit(a).localeCompare(dateOfVisit(b)))
  .map(v => ({ date: dateLabel(dateOfVisit(v)), m: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(new Date(`${dateOfVisit(v)}T00:00:00`)), w: Number(measurementOf(v).weightKg), h: Number(measurementOf(v).lengthHeightCm), visitId: String(v.id) }))
  .filter(v => Number.isFinite(v.w) && Number.isFinite(v.h))

const CHILD_STORE_KEY = 'posify-selected-child'
const SCREENING_LABEL: Record<string, string> = {
  sesuai: 'Sesuai tahap usia',
  meragukan: 'Perlu stimulasi & pemantauan ulang',
  perlu_rujukan: 'Disarankan rujukan evaluasi petugas kesehatan',
  perlu_verifikasi: 'Perlu verifikasi petugas',
}

const INDICATOR_INFO: Record<string, { label: string; short: string }> = {
  WAZ: { label: 'Berat menurut Umur (BB/U)', short: 'WAZ' },
  LAZ_HAZ: { label: 'Tinggi/Panjang menurut Umur (TB/U)', short: 'LAZ / HAZ' },
  WLZ_WHZ: { label: 'Berat menurut Tinggi/Panjang (BB/TB)', short: 'WLZ / WHZ' },
}

function LoadState({ loading = false, error = '', empty = 'Belum ada data yang tercatat.' }: { loading?: boolean; error?: string; empty?: string }) {
  if (loading) return <p className="muted" role="status">Memuat data dari Posyandu…</p>
  if (error) return <div className="notice notice-fix"><Icon n="info" size={18} /><p>{error}</p></div>
  return <div className="empty-state"><Icon n="info" size={18} /><span>{empty}</span></div>
}

function useParentRecords() {
  const children = useApiData('/children')
  const [selectedId, setSelectedId] = useState('')

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(CHILD_STORE_KEY)
      if (saved) setSelectedId(saved)
    } catch { /* ignore */ }
  }, [])

  const child = children.data.find((c) => c.id === selectedId) || children.data[0] || null
  const selectChild = (id: string) => {
    setSelectedId(id)
    try { sessionStorage.setItem(CHILD_STORE_KEY, id) } catch { /* ignore */ }
  }

  const visits = useApiData(child ? `/visits?childId=${encodeURIComponent(child.id)}` : null, { enabled: Boolean(child), deps: [child?.id] })
  const immunizations = useApiData(child ? `/immunizations?childId=${encodeURIComponent(child.id)}` : null, { enabled: Boolean(child), deps: [child?.id] })
  const supplements = useApiData(child ? `/supplements?childId=${encodeURIComponent(child.id)}` : null, { enabled: Boolean(child), deps: [child?.id] })
  return { children, child, selectChild, visits, immunizations, supplements }
}

function ChildSwitcher({ childrenList, activeChild, onSelect }: { childrenList: Array<Record<string, any>>; activeChild: Record<string, any> | null; onSelect: (id: string) => void }) {
  if (!Array.isArray(childrenList) || childrenList.length <= 1) return null
  return (
    <div className="chips" role="group" aria-label="Pilih anak">
      {childrenList.map((c) => (
        <button key={c.id} type="button" className={`chip-btn ${activeChild?.id === c.id ? 'on' : ''}`} onClick={() => onSelect(c.id)}>
          {activeChild?.id === c.id && <Icon n="check" size={14} />} {childName(c)}
        </button>
      ))}
    </div>
  )
}

function Toggle({ value, onChange }: { value: 'w' | 'h'; onChange: (next: 'w' | 'h') => void }) {
  const opts: Array<['w' | 'h', string, IconName]> = [['w', 'Berat', 'scale'], ['h', 'Tinggi', 'ruler']]
  return <div className="seg" role="tablist" aria-label="Jenis grafik">{opts.map(([k, label, icon]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}><Icon n={icon} size={16} /> {label}</button>)}</div>
}

export function ParentHome() {
  const { child, children, selectChild, visits } = useParentRecords()
  const [metric, setMetric] = useState<'w' | 'h'>('w')
  const upcoming = useApiData(child ? `/immunizations/upcoming?childId=${encodeURIComponent(child.id)}` : null, { enabled: Boolean(child), deps: [child?.id] })
  const series = useMemo(() => chartRows(visits.data), [visits.data])
  const latest = [...series].reverse()[0]
  const next = visits.data.filter(v => v.verificationStatus === 'scheduled').sort((a,b) => dateOfVisit(a).localeCompare(dateOfVisit(b)))[0]
  const nextImun = upcoming.data[0]
  return <div className="page">
    <motion.div className="greet" {...stagger(0)}><div><small>Selamat datang kembali</small><h1>Halo, {child?.guardianName || 'Orang Tua'}</h1></div><span className="date-chip"><Icon n="calendar" size={15} /> {dateLabel(new Date().toISOString().slice(0,10))}</span></motion.div>
    <ChildSwitcher childrenList={children.data} activeChild={child} onSelect={selectChild} />
    {children.loading ? <LoadState loading /> : child ? <motion.section className="hero-card" {...stagger(1)}><span className="hc-c c1" /><span className="hc-c c2" /><Avatar name={childName(child)} size={68} tone={1} /><div className="hc-tx"><h2>{childName(child)}</h2><p>{sexLabel(child.sex)} · {ageMonths(child.dateOfBirth) ?? '—'} bulan · {registration(child)}</p><span className="hc-pos"><Icon n="pin" size={14} /> {child.posyanduName || 'Posyandu aktif'}</span></div>{child.recordStatus === 'needs_verification' ? <Badge s="fix" /> : null}</motion.section> : <div className="notice"><Icon n="info" size={20}/><p>Belum ada anak yang ditautkan ke akun Anda. Hubungi kader Posyandu untuk mengaitkan data anak.</p></div>}
    {child && <><div className="metrics"><motion.div className="metric" {...stagger(2)}><span className="m-ic"><Icon n="scale" size={22}/></span><small>Berat badan terakhir</small><strong>{latest ? fmt(latest.w) : '—'} <em>kg</em></strong><span className="m-delta">{latest ? dateLabel(dateOfVisit(visits.data.find(v=>v.id===latest.visitId))) : 'Belum tercatat'}</span></motion.div><motion.div className="metric" {...stagger(3)}><span className="m-ic"><Icon n="ruler" size={22}/></span><small>Tinggi badan terakhir</small><strong>{latest ? fmt(latest.h) : '—'} <em>cm</em></strong><span className="m-delta">{latest ? 'Pengukuran terverifikasi' : 'Belum tercatat'}</span></motion.div><motion.div className="metric metric-cal" {...stagger(4)}><div className="cal"><b>{next ? new Date(`${dateOfVisit(next)}T00:00:00`).toLocaleDateString('id-ID',{month:'short'}) : '—'}</b><strong>{next ? dateOfVisit(next).slice(-2) : '—'}</strong></div><div><small>{next ? 'Posyandu berikutnya' : 'Jadwal vaksin disahkan'}</small><span className="m-place">{next ? dateLabel(dateOfVisit(next)) : nextImun ? `${nextImun.name} (${nextImun.targetAgeMonths} bln)` : 'Belum ada jadwal'}</span></div></motion.div></div>
    <motion.section className="card" {...stagger(5)}><div className="card-h"><h3>Grafik tumbuh</h3><Toggle value={metric} onChange={setMetric}/></div>{series.length >= 2 ? <GrowthChart data={series} metric={metric} height={260}/> : <LoadState loading={visits.loading} error={visits.error} empty="Belum cukup pengukuran terverifikasi untuk menampilkan grafik."/>}<TLink to="/ortu/pertumbuhan" soft className="link-more">Lihat riwayat lengkap <Icon n="arrow" size={16}/></TLink></motion.section>
    <div className="two"><motion.section className="card ai-teaser" {...stagger(6)}><span className="ai-ic"><Icon n="sparkle" size={26}/></span><h3>Ringkasan kunjungan</h3><p>Ringkasan hanya ditampilkan jika telah dibuat oleh petugas dari kunjungan terverifikasi.</p><TLink to="/ortu/ringkasan" soft className="btn btn-pri">Baca <Icon n="arrow" size={18}/></TLink></motion.section><motion.section className="card note-card" {...stagger(7)}><span className="ai-ic ai-ic-2"><Icon n="flag" size={24}/></span><h3>Ada yang tidak sesuai?</h3><p>Ajukan koreksi. Catatan resmi tidak berubah sebelum ditinjau petugas.</p><TLink to="/ortu/koreksi" soft className="btn btn-ghost">Ajukan koreksi</TLink></motion.section></div></>}
  </div>
}

export function ParentGrowth() {
  const { child, children, selectChild, visits } = useParentRecords()
  const [metric, setMetric] = useState<'w' | 'h'>('w')
  const assessments = useApiData(child ? `/growth-assessments?childId=${encodeURIComponent(child.id)}` : null, { enabled: Boolean(child), deps: [child?.id] })
  const screenings = useApiData(child ? `/screenings?childId=${encodeURIComponent(child.id)}` : null, { enabled: Boolean(child), deps: [child?.id] })
  const series = useMemo(() => chartRows(visits.data), [visits.data])
  const rows = [...series].reverse()
  const latestIndicators = useMemo(() => {
    const byCode = new Map<string, Record<string, any>>()
    for (const a of assessments.data) {
      if (a.indicator && !byCode.has(a.indicator)) byCode.set(a.indicator, a)
    }
    return ['WAZ', 'LAZ_HAZ', 'WLZ_WHZ'].map((code) => byCode.get(code)).filter((item): item is Record<string, any> => Boolean(item))
  }, [assessments.data])
  const refMeta = latestIndicators[0]
  return <div className="page"><motion.header className="page-h" {...stagger(0)}><div><small>{child ? childName(child) : 'Data anak'}</small><h1>Pertumbuhan</h1></div><Toggle value={metric} onChange={setMetric}/></motion.header>
    <ChildSwitcher childrenList={children.data} activeChild={child} onSelect={selectChild} />
    <motion.section className="card" {...stagger(1)}>{series.length >= 2 ? <><GrowthChart data={series} metric={metric} height={320}/><p className="chart-text">Data berdasarkan {series.length} pengukuran yang telah diverifikasi.</p></> : <LoadState loading={children.loading || visits.loading} error={children.error || visits.error} empty="Belum ada dua pengukuran terverifikasi untuk membuat grafik."/>}</motion.section>
    <motion.section className="howto" {...stagger(2)}>{([['check','Titik','Pengukuran yang sudah disahkan'],['trend','Garis','Arah perubahan dari waktu ke waktu'],['info','Pita','Ilustrasi saja, bukan standar WHO']] as const).map(([ic,t,d])=><div key={t}><span><Icon n={ic} size={20}/></span><b>{t}</b><small>{d}</small></div>)}</motion.section>
    <section className="card">
      <div className="card-h">
        <h3>Indikator Pertumbuhan</h3>
        {refMeta && <Badge s={refMeta.zScore !== null && refMeta.zScore !== undefined ? 'verified' : 'pending'} />}
      </div>
      {assessments.loading ? <LoadState loading /> : latestIndicators.length ? (
        <>
          <div className="blocks ind-grid">
            {latestIndicators.map((a) => {
              const info = INDICATOR_INFO[a.indicator] || { label: a.indicator, short: a.indicator }
              const hasZ = a.zScore !== null && a.zScore !== undefined
              return (
                <div key={a.id} className="block">
                  <span className="b-ic"><Icon n={hasZ ? 'check' : 'clock'} size={20} /></span>
                  <small>{info.short} · {info.label}</small>
                  <strong>{hasZ ? `Z-score ${Number(a.zScore).toFixed(2)}` : 'Menunggu dataset WHO resmi'}</strong>
                </div>
              )
            })}
          </div>
          {refMeta && (
            <p className="ind-foot">
              <Icon n="shield" size={14} /> Standar: {refMeta.referenceStandard === 'WHO_CHILD_GROWTH_STANDARDS' ? 'WHO Child Growth Standards' : refMeta.referenceStandard} · Versi referensi: {refMeta.referenceVersion === 'reference-data-not-installed' ? 'belum terpasang' : refMeta.referenceVersion} · Engine: {refMeta.calculationEngineVersion}
            </p>
          )}
        </>
      ) : <LoadState empty="Belum ada hasil perhitungan indikator pertumbuhan terverifikasi." />}
    </section>
    <section className="card">
      <h3>Pemantauan Tumbuh Kembang</h3>
      {screenings.loading ? <LoadState loading /> : screenings.data.length ? (
        <ul className="rows">{screenings.data.map((s) => (
          <li key={s.id}>
            <div>
              <strong>{s.instrumentName} ({s.instrumentVersion}) — {dateLabel(s.screeningDate)}</strong>
              <small>{SCREENING_LABEL[s.resultCategory || s.result] || s.resultCategory || s.result}{(s.referralPathway || s.followUpAction) ? ` · Rujukan: ${s.referralPathway || s.followUpAction}` : ''}</small>
            </div>
            <Badge s="verified" />
          </li>
        ))}</ul>
      ) : <LoadState empty="Belum ada catatan skrining tumbuh kembang terverifikasi." />}
    </section>
    <section className="card"><h3>Riwayat pengukuran</h3>{rows.length ? <ul className="history">{rows.map((r,i)=><motion.li key={r.visitId || r.date} initial={{opacity:0,x:-24}} whileInView={{opacity:1,x:0}} viewport={{once:true}} transition={{delay:i*.05}}><span className="h-date"><Icon n="calendar" size={15}/> {r.date}</span><span className="h-val"><Icon n="scale" size={15}/> {fmt(r.w)} kg</span><span className="h-val"><Icon n="ruler" size={15}/> {fmt(r.h)} cm</span><Badge s="verified"/></motion.li>)}</ul>:<LoadState loading={visits.loading} error={visits.error}/>}</section>
  </div>
}

export function ParentImmun() {
  const { child, children, selectChild, immunizations, supplements } = useParentRecords()
  const [upcoming, setUpcoming] = useState<{ items: Array<Record<string, any>>; catalogCount: number; loading: boolean }>({ items: [], catalogCount: 0, loading: false })
  useEffect(() => {
    if (!child) return
    setUpcoming((s) => ({ ...s, loading: true }))
    apiFetch<{ items?: Array<Record<string, any>>; catalogCount?: number }>(`/immunizations/upcoming?childId=${encodeURIComponent(child.id)}`)
      .then((res) => setUpcoming({ items: res.items || [], catalogCount: Number(res.catalogCount || 0), loading: false }))
      .catch(() => setUpcoming({ items: [], catalogCount: 0, loading: false }))
  }, [child])

  const items: Array<Record<string, any>> = [...immunizations.data.map(v=>({...v, label:v.vaccineCode, date:v.administrationDate, kind:'Imunisasi'})), ...supplements.data.map(v=>({...v,label:v.supplementType,date:v.administrationDate,kind:'Vitamin/suplemen'}))].sort((a,b)=>String(b.date).localeCompare(String(a.date)))
  const verified = items.filter(v=>v.verificationStatus==='verified').length
  return <div className="page"><motion.header className="page-h" {...stagger(0)}><div><small>{child ? childName(child) : 'Data anak'}</small><h1>Imunisasi &amp; Vitamin</h1></div></motion.header>
    <ChildSwitcher childrenList={children.data} activeChild={child} onSelect={selectChild} />
    <motion.div className="notice" {...stagger(1)}><Icon n="info" size={20}/><p>Halaman ini hanya menampilkan pemberian yang telah diverifikasi tenaga kesehatan. Tidak adanya catatan bukan berarti layanan belum diberikan.</p></motion.div>
    <motion.section className="card prog-card" {...stagger(2)}><div className="ring" style={{'--p':items.length ? verified/items.length*100 : 0} as CSSProperties}><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" className="ring-bg"/><motion.circle cx="50" cy="50" r="42" className="ring-fg" strokeDasharray="263.9" initial={{strokeDashoffset:263.9}} animate={{strokeDashoffset:263.9*(1-(items.length?verified/items.length:0))}}/></svg><strong><Counter to={verified}/><small>/{items.length}</small></strong></div><div><h3>Terverifikasi</h3><p className="muted">{verified} catatan layanan telah diverifikasi.</p></div></motion.section>
    <section className="card">
      <h3>Jadwal Imunisasi Berikutnya (Katalog Resmi)</h3>
      {upcoming.loading ? <LoadState loading /> : upcoming.items.length ? (
        <ul className="rows">{upcoming.items.map((r) => (
          <li key={r.id}>
            <div><strong>{r.vaccineCode} — {r.name}</strong><small>Target usia {r.targetAgeMonths} bulan · versi {r.version} · berlaku {r.effectiveFrom}</small></div>
            <Badge s="scheduled" />
          </li>
        ))}</ul>
      ) : <p className="muted">{upcoming.catalogCount > 0 ? 'Tidak ada jadwal imunisasi lanjutan yang tertunda berdasarkan katalog.' : 'Belum ada katalog jadwal imunisasi resmi yang disahkan reviewer konten.'}</p>}
    </section>
    {items.length ? <ol className="timeline">{items.map((v,i)=><motion.li key={`${v.kind}-${v.id}`} className={`tl ${v.verificationStatus==='verified'?'tl-done':'tl-unrecorded'}`} initial={{opacity:0,x:-30}} whileInView={{opacity:1,x:0}} viewport={{once:true}} transition={{delay:i*.04,...spring}}><span className="tl-dot"><Icon n={v.verificationStatus==='verified'?'check':'info'} size={16}/></span><div className="tl-body"><div><strong>{v.label || 'Layanan tercatat'}</strong><small>{v.kind} · {dateLabel(v.date)}</small></div><div className="tl-r"><Badge s={statusOf(v.verificationStatus)}/></div></div></motion.li>)}</ol> : <LoadState loading={children.loading||immunizations.loading||supplements.loading} error={children.error||immunizations.error||supplements.error} empty="Belum ada catatan imunisasi atau vitamin terverifikasi untuk anak ini."/>}
  </div>
}

export function ParentSummary() {
  const { child, children, selectChild, visits } = useParentRecords()
  const summaries = useApiData(child ? `/ai/summaries?childId=${encodeURIComponent(child.id)}` : null, { enabled: Boolean(child), deps: [child?.id] })
  const education = useApiData('/knowledge/approved')
  const [run, setRun] = useState(0)
  const summary = summaries.data[0]
  const latest = [...visits.data].filter(v => v.verificationStatus === 'verified').sort((a,b) => dateOfVisit(b).localeCompare(dateOfVisit(a)))[0]
  const measurement = latest?.measurement
  const text = summary?.generatedText || (latest ? `Pada kunjungan ${dateLabel(dateOfVisit(latest))}, berat badan tercatat ${fmt(measurement?.weightKg)} kg dan panjang/tinggi badan ${fmt(measurement?.lengthHeightCm)} cm. Belum ada ringkasan otomatis yang tersimpan untuk kunjungan ini. Informasi ini bukan diagnosis.` : 'Belum tersedia kunjungan terverifikasi atau ringkasan dari petugas.')
  const blocks: Array<{ icon: IconName; t: string; c: string }> = [
    { icon: 'clipboard', t: 'Tercatat', c: measurement ? `Berat ${fmt(measurement.weightKg)} kg · Tinggi ${fmt(measurement.lengthHeightCm)} cm` : 'Belum tersedia' },
    { icon: 'sparkle', t: 'Ringkasan', c: summary ? 'Tersedia dari petugas' : 'Belum dibuat' },
    { icon: 'calendar', t: 'Tanggal', c: latest ? dateLabel(dateOfVisit(latest)) : '—' },
  ]
  return <div className="page">
    <motion.header className="page-h" {...stagger(0)}><div><small>{child ? childName(child) : 'Data anak'}</small><h1>Ringkasan</h1></div><button className="btn btn-ghost" onClick={() => setRun(v => v + 1)}><Icon n="sparkle" size={16} /> Putar ulang</button></motion.header>
    <ChildSwitcher childrenList={children.data} activeChild={child} onSelect={selectChild} />
    <div className="blocks">{blocks.map((b,i)=><motion.div key={b.t} className="block" {...stagger(i+1)}><span className="b-ic"><Icon n={b.icon} size={22}/></span><small>{b.t}</small><strong>{b.c}</strong></motion.div>)}</div>
    <motion.section className="card ai-card" {...stagger(4)}><div className="ai-top"><span className="ai-ic"><Icon n="sparkle" size={22}/></span><div><b>{summary ? 'Ringkasan tersimpan' : 'Informasi kunjungan'}</b><small>{summary?.generatedAt ? dateLabel(String(summary.generatedAt).slice(0,10)) : latest ? dateLabel(dateOfVisit(latest)) : 'Belum tersedia'}</small></div></div><Typewriter text={text} run={run}/></motion.section>
    <motion.div className="notice" {...stagger(5)}><Icon n="shield" size={20}/><p>Ini informasi pemantauan, <b>bukan diagnosis</b> dan bukan pengganti penilaian bidan atau tenaga kesehatan.</p></motion.div>
    <h3 className="sec-t">Edukasi yang disahkan</h3>
    {education.data.length ? <div className="edu">{education.data.map((e,i)=><motion.article key={e.id} className="edu-card" {...stagger(i+6)}><span className="edu-ic"><Icon n="book" size={24}/></span><h4>{e.title}</h4><small>{e.sourceTitle || 'Sumber tidak dicantumkan'}</small><small className="edu-d">Versi {e.version || '—'}</small>{e.sourceUrl && <a href={e.sourceUrl} target="_blank" rel="noreferrer">Buka sumber</a>}</motion.article>)}</div> : <LoadState loading={education.loading || children.loading || visits.loading} error={education.error || summaries.error} empty="Belum ada materi edukasi yang disahkan untuk ditampilkan."/>}
  </div>
}

const STEPS = ['Diajukan','Ditinjau','Selesai']
export function ParentFix() {
  const toast = useToast()
  const { child, children, selectChild, visits } = useParentRecords()
  const requests = useApiData('/corrections/request')
  const [rec, setRec] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const records = visits.data.filter(v => v.verificationStatus === 'verified')
  const submit = async () => {
    if (!rec) return toast('Pilih kunjungan yang ingin dikoreksi')
    if (reason.trim().length < 5) return toast('Alasan koreksi minimal 5 karakter')
    setSaving(true)
    try {
      await apiFetch('/corrections/request', { method: 'POST', body: { visitId: rec, reason } })
      setReason('')
      await requests.reload()
      toast('Permintaan koreksi berhasil dikirim')
    } catch (error) { toast((error as Error)?.message || 'Permintaan gagal dikirim') }
    finally { setSaving(false) }
  }
  const stepFor = (status: string) => status === 'pending_review' ? 0 : status === 'accepted_pending_correction' ? 1 : 2
  return <div className="page">
    <motion.header className="page-h" {...stagger(0)}><div><small>{child ? childName(child) : 'Catatan tidak sesuai?'}</small><h1>Ajukan koreksi</h1></div></motion.header>
    <ChildSwitcher childrenList={children.data} activeChild={child} onSelect={selectChild} />
    <motion.div className="notice" {...stagger(1)}><Icon n="lock" size={20}/><p>Catatan resmi <b>tidak berubah</b> sebelum ditinjau petugas. Riwayat lama tetap tersimpan.</p></motion.div>
    <motion.section className="card" {...stagger(2)}><h3>Kunjungan mana?</h3><div className="chips">{records.map(v=><button key={v.id} className={`chip-btn ${rec===v.id?'on':''}`} onClick={()=>setRec(v.id)}>{rec===v.id&&<Icon n="check" size={14}/>} {dateLabel(dateOfVisit(v))}</button>)}</div>
      {!records.length && <LoadState loading={children.loading || visits.loading} error={visits.error} empty="Belum ada kunjungan terverifikasi yang dapat dipilih."/>}
      <label className="field"><span>Apa yang tidak sesuai?</span><textarea rows={3} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Jelaskan bagian catatan yang perlu diperiksa"/></label>
      <button className="btn btn-pri" disabled={saving || !records.length} onClick={submit}>{saving?'Mengirim…':'Kirim permintaan'} <Icon n="arrow" size={18}/></button>
    </motion.section>
    <h3 className="sec-t">Status permintaan</h3>
    {requests.data.length ? <AnimatePresence initial={false}>{requests.data.map(t=><motion.article key={t.id} layout className="ticket" initial={{opacity:0,y:-20,scale:.96}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0}} transition={spring}><div><strong>Kunjungan {dateLabel(dateOfVisit(records.find(v=>v.id===t.visitId)))}</strong><p>{t.reason}</p>{t.reviewNote&&<small>Catatan petugas: {t.reviewNote}</small>}</div><ol className="stepper">{STEPS.map((label,i)=><li key={label} className={i<=stepFor(t.status)?'on':''}><span>{i<=stepFor(t.status)?<Icon n="check" size={13}/>:i+1}</span><small>{label}</small></li>)}</ol></motion.article>)}</AnimatePresence> : <LoadState loading={requests.loading} error={requests.error} empty="Belum ada permintaan koreksi."/>}
  </div>
}

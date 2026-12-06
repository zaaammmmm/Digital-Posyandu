'use client'

import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { useToast } from '../components/Toast.tsx'
import { Badge, Icon } from '../components/ui.tsx'
import { useApiData, useApiMutation } from '../lib/data/use-api-data.ts'

const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })

export function ReviewerKnowledge() {
  const toast = useToast()
  const { data: docs, loading, error, reload } = useApiData('/knowledge')
  const { run, loading: saving } = useApiMutation()
  const [show, setShow] = useState(false)
  const [form, setForm] = useState({ title: '', text: '', sourceTitle: '', sourceUrl: '', version: '1.0', keywords: '' })

  const create = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await run('/knowledge', {
        method: 'POST',
        body: {
          title: form.title,
          text: form.text,
          sourceTitle: form.sourceTitle,
          sourceUrl: form.sourceUrl || undefined,
          version: form.version,
          keywords: form.keywords.split(',').map((s) => s.trim()).filter(Boolean),
        },
      })
      setForm({ title: '', text: '', sourceTitle: '', sourceUrl: '', version: '1.0', keywords: '' })
      setShow(false)
      await reload()
      toast('Materi edukasi disimpan sebagai menunggu tinjauan')
    } catch (err) { toast((err as Error)?.message || 'Gagal menyimpan materi') }
  }

  const approve = async (id: string) => {
    try {
      await run(`/knowledge/${encodeURIComponent(id)}/approve`, { method: 'POST' })
      await reload()
      toast('Materi disahkan dan diindeks untuk edukasi serta RAG')
    } catch (err) { toast((err as Error)?.message || 'Gagal mengesahkan materi') }
  }

  return (
    <div className="page">
      <motion.header className="page-h" {...stagger(0)}>
        <div><small>Reviewer Konten Kesehatan</small><h1>Materi Edukasi &amp; Panduan</h1></div>
        <button type="button" className="btn btn-pri" onClick={() => setShow((v) => !v)}><Icon n="plus" size={18} /> Tambah materi</button>
      </motion.header>

      {show && (
        <form className="card" onSubmit={create}>
          <h3>Buat draft materi terverifikasi</h3>
          <label className="field"><span>Judul</span><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
          <label className="field"><span>Sumber resmi</span><input value={form.sourceTitle} onChange={(e) => setForm({ ...form, sourceTitle: e.target.value })} placeholder="Contoh: Kemenkes RI — Buku KIA 2024" required /></label>
          <label className="field"><span>Tautan sumber (opsional, https)</span><input type="url" value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} /></label>
          <label className="field"><span>Versi</span><input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} required /></label>
          <label className="field"><span>Kata kunci (pisahkan koma)</span><input value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} placeholder="mpasi, asi, gizi" /></label>
          <label className="field"><span>Isi materi</span><textarea rows={4} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} required /></label>
          <div className="sheet-act">
            <button type="submit" className="btn btn-pri" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan Draft'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setShow(false)}>Batal</button>
          </div>
        </form>
      )}

      {loading ? <p className="muted" role="status">Memuat dokumen…</p>
        : error ? <div className="notice notice-fix"><Icon n="info" size={18} /><p>{error}</p></div>
        : (
          <ul className="vlist">
            {docs.map((d) => (
              <li key={d.id} className="vcard">
                <div className="vc-top">
                  <div>
                    <strong>{d.title}</strong>
                    <small>{d.sourceTitle} · versi {d.version}</small>
                  </div>
                  <Badge s={d.status === 'approved' ? 'verified' : 'pending'} />
                </div>
                <p className="guide-text">{String(d.text || '').slice(0, 260)}{String(d.text || '').length > 260 ? '…' : ''}</p>
                {d.status === 'pending_review' && (
                  <div className="vc-act">
                    <button type="button" className="btn btn-pri" disabled={saving} onClick={() => approve(d.id)}>
                      <Icon n="check" size={16} /> Sahkan &amp; Terbitkan
                    </button>
                  </div>
                )}
              </li>
            ))}
            {!docs.length && <li className="empty">Belum ada materi edukasi.</li>}
          </ul>
        )}
    </div>
  )
}

export function ReviewerImmunizations() {
  const toast = useToast()
  const { data: rules, loading, error, reload } = useApiData('/immunization-rules')
  const { run, loading: saving } = useApiMutation()
  const [show, setShow] = useState(false)
  const [form, setForm] = useState({
    vaccineCode: '', name: '', targetAgeMonths: '0', version: '1.0',
    effectiveFrom: new Date().toISOString().slice(0, 10),
    officialSource: '', sourceDocumentVersion: '',
  })

  const create = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await run('/immunization-rules', {
        method: 'POST',
        body: { ...form, targetAgeMonths: Number(form.targetAgeMonths) },
      })
      setForm({
        vaccineCode: '', name: '', targetAgeMonths: '0', version: '1.0',
        effectiveFrom: new Date().toISOString().slice(0, 10),
        officialSource: '', sourceDocumentVersion: '',
      })
      setShow(false)
      await reload()
      toast('Draft aturan imunisasi tersimpan')
    } catch (err) { toast((err as Error)?.message || 'Gagal membuat draft aturan') }
  }

  const approve = async (id: string) => {
    try {
      await run(`/immunization-rules/${encodeURIComponent(id)}/approve`, { method: 'POST' })
      await reload()
      toast('Aturan imunisasi disahkan ke katalog resmi')
    } catch (err) { toast((err as Error)?.message || 'Gagal mengesahkan aturan') }
  }

  return (
    <div className="page">
      <motion.header className="page-h" {...stagger(0)}>
        <div><small>Katalog Jadwal Resmi Berversi</small><h1>Aturan Imunisasi</h1></div>
        <button type="button" className="btn btn-pri" onClick={() => setShow((v) => !v)}><Icon n="plus" size={18} /> Buat aturan</button>
      </motion.header>

      {show && (
        <form className="card" onSubmit={create}>
          <h3>Buat draft aturan imunisasi</h3>
          <label className="field"><span>Kode vaksin</span><input value={form.vaccineCode} onChange={(e) => setForm({ ...form, vaccineCode: e.target.value })} placeholder="HB0 / BCG / POLIO1" required /></label>
          <label className="field"><span>Nama vaksin</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <label className="field"><span>Usia target (bulan)</span><input type="number" min={0} max={240} value={form.targetAgeMonths} onChange={(e) => setForm({ ...form, targetAgeMonths: e.target.value })} required /></label>
          <label className="field"><span>Versi aturan</span><input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} required /></label>
          <label className="field"><span>Berlaku sejak</span><input type="date" value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} required /></label>
          <label className="field"><span>Sumber resmi (HTTPS)</span><input type="url" value={form.officialSource} onChange={(e) => setForm({ ...form, officialSource: e.target.value })} placeholder="https://kemkes.go.id/..." required /></label>
          <label className="field"><span>Versi dokumen sumber</span><input value={form.sourceDocumentVersion} onChange={(e) => setForm({ ...form, sourceDocumentVersion: e.target.value })} placeholder="PMK-12-2017" required /></label>
          <div className="sheet-act">
            <button type="submit" className="btn btn-pri" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan Draft'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setShow(false)}>Batal</button>
          </div>
        </form>
      )}

      {loading ? <p className="muted" role="status">Memuat katalog aturan…</p>
        : error ? <div className="notice notice-fix"><Icon n="info" size={18} /><p>{error}</p></div>
        : (
          <ul className="vlist">
            {rules.map((r) => (
              <li key={r.id} className="vcard">
                <div className="vc-top">
                  <div>
                    <strong>{r.vaccineCode} — {r.name}</strong>
                    <small>Target usia {r.targetAgeMonths} bulan · versi {r.version} · berlaku {r.effectiveFrom}</small>
                  </div>
                  <Badge s={r.status === 'approved' ? 'verified' : 'draft'} />
                </div>
                <small className="muted">Sumber: {r.officialSource} ({r.sourceDocumentVersion})</small>
                {r.status === 'draft' && (
                  <div className="vc-act">
                    <button type="button" className="btn btn-pri" disabled={saving} onClick={() => approve(r.id)}>
                      <Icon n="check" size={16} /> Sahkan Aturan
                    </button>
                  </div>
                )}
              </li>
            ))}
            {!rules.length && <li className="empty">Belum ada aturan jadwal imunisasi.</li>}
          </ul>
        )}
    </div>
  )
}

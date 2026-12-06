'use client'

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Icon } from '../components/ui.tsx'
import { useApiData } from '../lib/data/use-api-data.ts'

const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })
const isHttp = (url: unknown): url is string => typeof url === 'string' && /^https?:\/\//i.test(url)

export default function Guides() {
  const { data, loading, error } = useApiData('/knowledge/guides')
  const [q, setQ] = useState('')
  const needle = q.trim().slice(0, 100).toLowerCase()
  const docs = useMemo(() => data.filter((d) => !needle || [d.title, d.text, ...(d.keywords || [])].some((v) => String(v || '').toLowerCase().includes(needle))), [data, needle])

  return <div className="page">
    <motion.header className="page-h" {...stagger(0)}><div><small>Materi acuan teknis pengukuran dan pelayanan</small><h1>Panduan Kader</h1></div></motion.header>
    <motion.label className="field search" {...stagger(1)}><span>Cari panduan</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari judul, isi, atau kata kunci" maxLength={100}/></motion.label>
    <motion.section className="card" {...stagger(2)}>
      <h3><Icon n="ruler" size={20}/> Panduan standar pengukuran antropometri</h3>
      <p>Gunakan infantometer (panjang badan) dengan posisi terlentang untuk balita di bawah usia 24 bulan. Gunakan stadiometer (tinggi badan) tegak untuk anak usia 24 bulan ke atas. Selalu pastikan timbangan terkalibrasi ke angka nol.</p>
      <small className="muted">Sumber: Petunjuk Teknis Antropometri Kemenkes RI</small>
    </motion.section>
    {loading ? <p className="muted" role="status">Memuat panduan…</p>
      : error ? <div className="notice"><Icon n="info" size={18}/><p>{error}</p></div>
      : <>
        {docs.map((d) => <article key={d.id} className="card">
          <h3>{d.title}</h3>
          <p className="guide-text">{d.text}</p>
          <small className="muted">Sumber: {d.sourceTitle} · Versi {d.version}{d.reviewedAt ? <> · disahkan {String(d.reviewedAt).slice(0, 10)}</> : null}{isHttp(d.sourceUrl) && <> · <a className="guide-link" href={d.sourceUrl} target="_blank" rel="noreferrer noopener">tautan sumber</a></>}</small>
        </article>)}
        {!docs.length && <p className="muted">{needle ? 'Tidak ada materi yang cocok dengan pencarian.' : 'Belum ada materi tambahan yang disahkan reviewer.'}</p>}
      </>}
    <motion.section className="card" {...stagger(3)}>
      <h3><Icon n="book" size={20}/> Referensi 6 Bidang SPM Posyandu</h3>
      <p className="muted">Tautan acuan lintas bidang (Permendagri 13/2024). Aplikasi ini berfokus pada alur layanan kesehatan Posyandu dan administrasi operasional terkait, bukan klaim pengelolaan penuh seluruh bidang SPM.</p>
      <ul className="rows">
        {[
          ['Kesehatan', 'Pemantauan pertumbuhan, imunisasi, KIA, gizi, dan penyuluhan'],
          ['Pendidikan', 'PAUD / bina keluarga balita dan literasi pengasuhan'],
          ['Pekerjaan Umum', 'Sanitasi lingkungan, air bersih, dan sarana desa'],
          ['Perumahan Rakyat', 'Lingkungan rumah sehat bagi keluarga balita'],
          ['Ketenteraman & Ketertiban Umum', 'Perlindungan anak dan keamanan lingkungan'],
          ['Sosial', 'Pendataan keluarga rentan dan koordinasi bantuan'],
        ].map(([bidang, ringkas]) => (
          <li key={bidang}><strong>{bidang}</strong><small>{ringkas}</small></li>
        ))}
      </ul>
    </motion.section>
  </div>
}

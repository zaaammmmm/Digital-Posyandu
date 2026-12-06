'use client'

import { Fragment, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Icon } from '../components/ui.tsx'
import { apiFetch } from '../lib/api.ts'

const spring = { type: 'spring' as const, stiffness: 260, damping: 20 }
const stagger = (i: number) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 4) * 0.025, duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } })

const MAX = 500
const MIN = 3

const STATUS_LABEL: Record<string, string> = {
  answered: 'Jawaban dari materi yang disahkan',
  abstained_no_source: 'Belum ada sumber yang memadai',
  emergency_referral: 'Segera cari bantuan medis',
  declined_clinical: 'Perlu ditanyakan ke petugas',
  refused_injection: 'Pertanyaan tidak dapat diproses',
  fallback_unverified: 'Jawaban tidak dapat diverifikasi',
  invalid_question: 'Pertanyaan tidak valid',
}

type Citation = {
  marker: string
  title: string
  sourceTitle: string
  version: string
  reviewedAt?: string
  sourceUrl?: string
}

type ChatResult = {
  status: string
  answer: string
  citations?: Citation[]
  disclaimer?: string
}

const isHttp = (url: unknown): url is string => typeof url === 'string' && /^https?:\/\//i.test(url)

/** Penanda [S1] ditampilkan sebagai superskrip; teks tidak pernah disisipkan sebagai HTML. */
function AnswerText({ text }: { text: string }) {
  const parts = String(text || '').split(/(\[S\d{1,2}(?:\s*,\s*S\d{1,2})*\])/g)
  return (
    <p className="chat-answer">
      {parts.map((part, i) => /^\[S/.test(part)
        ? <sup key={i} className="chat-cite">{part.replace(/[[\]\s]/g, '')}</sup>
        : <Fragment key={i}>{part}</Fragment>)}
    </p>
  )
}

export default function Chat() {
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ChatResult | null>(null)
  const [error, setError] = useState('')
  const valid = question.trim().length >= MIN

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (loading || !valid) return
    setLoading(true); setError(''); setResult(null)
    try {
      setResult(await apiFetch('/ai/chat', { method: 'POST', body: { question } }))
    } catch (err) {
      setError((err as Error)?.message || 'Koneksi bermasalah. Coba lagi atau tanyakan kepada petugas Posyandu.')
    } finally {
      setLoading(false)
    }
  }

  const urgent = result?.status === 'emergency_referral'
  const citations = Array.isArray(result?.citations) ? result.citations : []

  return <div className="page">
    <motion.header className="page-h" {...stagger(0)}><div><small>Jawaban hanya dari materi yang disahkan reviewer</small><h1>Tanya Edukasi</h1></div></motion.header>
    <motion.div className="notice" {...stagger(1)}><Icon n="lock" size={20}/><p>Jangan menulis nama, nomor telepon, atau data pribadi anak. Chatbot <b>tidak memberi diagnosis, obat, atau dosis</b>.</p></motion.div>
    <motion.form className="card" onSubmit={submit} {...stagger(2)}>
      <label className="field"><span>Pertanyaan edukasi</span>
        <textarea rows={3} value={question} maxLength={MAX} onChange={e => setQuestion(e.target.value.slice(0, MAX))} placeholder="Contoh: Kapan bayi mulai diberi MPASI?"/>
      </label>
      <div className="chat-foot">
        <small className="muted">{question.length}/{MAX}</small>
        <button type="submit" className="btn btn-pri" disabled={loading || !valid}>{loading ? 'Mencari sumber…' : 'Tanya'} <Icon n="arrow" size={18}/></button>
      </div>
    </motion.form>
    <div aria-live="polite">
      <AnimatePresence mode="wait">
        {error && <motion.div key="err" role="alert" className="notice notice-fix" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Icon n="info" size={18}/><p>{error}</p></motion.div>}
        {result && <motion.section key="res" className={`card chat-result ${urgent ? 'urgent' : ''}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
          <h3 className="chat-status"><Icon n={urgent ? 'flag' : 'shield'} size={20}/> {STATUS_LABEL[result.status] || 'Hasil'}</h3>
          <AnswerText text={result.answer}/>
          {citations.length > 0 && <div className="chat-sources"><h4>Sumber</h4>
            <ul>{citations.map(c => <li key={c.marker}>
              <b>{c.marker}</b> {c.title} · {c.sourceTitle} · versi {c.version} · ditinjau {String(c.reviewedAt || '').slice(0, 10)}
              {isHttp(c.sourceUrl) && <> · <a href={c.sourceUrl} target="_blank" rel="noreferrer noopener">tautan</a></>}
            </li>)}</ul>
          </div>}
          {result.disclaimer && <div className="notice chat-disclaimer"><Icon n="info" size={18}/><p>{result.disclaimer}</p></div>}
        </motion.section>}
      </AnimatePresence>
    </div>
  </div>
}

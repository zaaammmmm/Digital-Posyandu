'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, useInView } from 'framer-motion'
import { fmt } from '../lib/data/format.ts'

export type ChartDatum = {
  date: string
  m: string
  w: number
  h: number
  visitId?: string
}

const W = 640
const pad = { l: 46, r: 22, t: 22, b: 38 }

const smooth = (pts: number[][]): string =>
  pts.reduce((d, p, i) => {
    if (i === 0) return `M${p[0]},${p[1]}`
    const q = pts[i - 1]
    const mx = (q[0] + p[0]) / 2
    return `${d} C${mx},${q[1]} ${mx},${p[1]} ${p[0]},${p[1]}`
  }, '')

/**
 * Grafik tren. Pita "ilustrasi" BUKAN standar WHO — hanya visual demo.
 * Interpretasi asli harus datang dari modul perhitungan tervalidasi (lihat PRD §4.1 D).
 */
export default function GrowthChart({ data, metric = 'w', height = 300 }: { data: ChartDatum[]; metric?: 'w' | 'h'; height?: number }) {
  const ref = useRef<HTMLElement | null>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const [active, setActive] = useState(data.length - 1)
  const [px, setPx] = useState(W)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setPx(e.contentRect.width || W))
    ro.observe(el)
    return () => ro.disconnect()
  }, [metric])

  const t = Math.min(2, Math.max(1, 0.85 / (px / W)))
  const pd = { ...pad, l: pad.l + Math.round((t - 1) * 16), b: pad.b + Math.round((t - 1) * 10) }
  const H = height
  const unit = metric === 'w' ? 'kg' : 'cm'
  const vals = data.map((d) => d[metric])
  const spread = metric === 'w' ? 1.4 : 4
  const lo = Math.floor(Math.min(...vals) - spread)
  const hi = Math.ceil(Math.max(...vals) + spread)
  const x = (i: number) => pd.l + (i * (W - pd.l - pd.r)) / Math.max(1, data.length - 1)
  const y = (v: number) => pd.t + ((hi - v) * (H - pd.t - pd.b)) / Math.max(0.1, hi - lo)

  const pts = data.map((d, i) => [x(i), y(d[metric])])
  const line = smooth(pts)
  const area = `${line} L${x(data.length - 1)},${H - pd.b} L${x(0)},${H - pd.b} Z`

  // pita ilustrasi: garis tengah + selisih tetap
  const base = vals[0] - (metric === 'w' ? 0.2 : 0.8)
  const slope = (vals[vals.length - 1] - vals[0]) / Math.max(1, data.length - 1)
  const delta = metric === 'w' ? 1.0 : 3
  const up = data.map((_, i) => [x(i), y(base + slope * i + delta)])
  const dn = data.map((_, i) => [x(i), y(base + slope * i - delta)]).reverse()
  const band = `${smooth(up)} L${dn[0][0]},${dn[0][1]} ${smooth(dn).replace(/^M[^C]*/, '')} Z`

  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
  const safeActive = Math.min(active, Math.max(0, data.length - 1))
  const a = data[safeActive]
  const half = Math.max(80, 62 * t + 4)
  const tx = Math.min(Math.max(x(safeActive), half), W - half)
  const ty = Math.max(y(a[metric]) - (38 * t + 14), 4)

  return (
    <figure className="chart" ref={ref} key={metric}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ '--t': t } as CSSProperties} role="img" aria-label={`Grafik ${metric === 'w' ? 'berat badan' : 'tinggi badan'} dari ${fmt(vals[0])} ${unit} sampai ${fmt(vals[vals.length - 1])} ${unit}`}>
        <defs>
          <linearGradient id={`ga-${metric}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ED1566" stopOpacity=".28" />
            <stop offset="1" stopColor="#ED1566" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pd.l} x2={W - pd.r} y1={y(v)} y2={y(v)} className="grid" />
            <text x={pd.l - 10} y={y(v) + 4} textAnchor="end" className="axis">{v.toFixed(metric === 'w' ? 1 : 0).replace('.', ',')}</text>
          </g>
        ))}
        <motion.path d={band} className="band" initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : {}} transition={{ duration: 0.35 }} />
        <motion.path d={area} fill={`url(#ga-${metric})`} initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : {}} transition={{ duration: 0.35, delay: 0.1 }} />
        <motion.path d={line} className="line" initial={{ pathLength: 0 }} animate={inView ? { pathLength: 1 } : {}} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} />
        {data.map((d, i) => (
          <g key={d.date}>
            <text x={x(i)} y={H - 12} textAnchor="middle" className="axis">{d.m}</text>
            <motion.circle
              cx={x(i)} cy={y(d[metric])} r={(i === safeActive ? 8 : 5.5) * t}
              className={`dot ${i === safeActive ? 'dot-on' : ''}`}
              initial={{ scale: 0 }} animate={inView ? { scale: 1 } : {}}
              style={{ transformOrigin: `${x(i)}px ${y(d[metric])}px` }}
              transition={{ delay: Math.min(i, 6) * 0.04, duration: 0.2 }}
              onMouseEnter={() => setActive(i)} onClick={() => setActive(i)}
              onFocus={() => setActive(i)} tabIndex={0}
              aria-label={`${d.date}: ${fmt(d[metric])} ${unit}`}
            />
          </g>
        ))}
        <circle cx={x(safeActive)} cy={y(a[metric])} r={14 * t} className="pulse" />
        <g transform={`translate(${tx},${ty}) scale(${t})`} className="tip">
          <rect x="-62" width="124" height="38" rx="12" />
          <text y="16" textAnchor="middle" className="tip-t">{fmt(a[metric])} {unit}</text>
          <text y="31" textAnchor="middle" className="tip-d">{a.date}</text>
        </g>
      </svg>
      <figcaption>
        <span className="key"><i className="k-line" /> Pengukuran terverifikasi</span>
        <span className="key"><i className="k-band" /> Pita ilustrasi (bukan standar WHO)</span>
      </figcaption>
    </figure>
  )
}

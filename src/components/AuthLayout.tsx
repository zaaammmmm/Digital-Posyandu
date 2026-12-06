'use client'

import type { CSSProperties, ReactNode } from 'react'
import { motion } from 'framer-motion'
import { TLink } from '../context/Transition.tsx'
import { Blobs, Icon, Logo } from './ui.tsx'

/* Kerangka halaman masuk & daftar: panel pink di kiri, form di kanan */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="login">
      <aside className="login-art">
        <Blobs />
        <TLink to="/" className="login-back"><Icon n="back" size={18} /> Beranda</TLink>
        <div className="login-art-in">
          <Logo light size={48} />
          <motion.h2 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            Tumbuh bersama,<br />tercatat rapi.
          </motion.h2>
          <div className="login-orbs" aria-hidden="true">
            {(['scale', 'syringe', 'chart', 'bell'] as const).map((n, i) => (
              <motion.span key={n} className="orb" style={{ '--i': i } as CSSProperties} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.04, duration: 0.22 }}>
                <Icon n={n} size={26} />
              </motion.span>
            ))}
          </div>
        </div>
      </aside>

      <section className="login-form">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          {children}
        </motion.div>
      </section>
    </div>
  )
}

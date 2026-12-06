'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { usePathname } from 'next/navigation'
import { TLink } from '../context/Transition.tsx'
import { useAuth } from '../context/Auth.tsx'
import { Avatar, Icon, Logo, type IconName } from './ui.tsx'
import type { UiRole } from '../lib/auth/role-routes.ts'

export type ShellKind = 'parent' | 'cadre' | 'admin' | 'reviewer'

type NavItem = {
  to: string
  label: string
  icon: IconName
  end?: boolean
  only?: UiRole[]
}

const NAV: Record<ShellKind, NavItem[]> = {
  parent: [
    { to: '/ortu', label: 'Beranda', icon: 'home', end: true },
    { to: '/ortu/pertumbuhan', label: 'Tumbuh', icon: 'chart' },
    { to: '/ortu/imunisasi', label: 'Imunisasi', icon: 'syringe' },
    { to: '/ortu/ringkasan', label: 'Ringkasan', icon: 'sparkle' },
    { to: '/ortu/koreksi', label: 'Koreksi', icon: 'flag' },
  ],
  cadre: [
    { to: '/kader', label: 'Dashboard', icon: 'home', end: true },
    { to: '/kader/anak', label: 'Anak', icon: 'baby' },
    { to: '/kader/kunjungan', label: 'Kunjungan', icon: 'plus' },
    { to: '/kader/verifikasi', label: 'Verifikasi', icon: 'shield' },
    { to: '/kader/rekap', label: 'Rekap', icon: 'chart' },
    { to: '/kader/buku', label: 'Buku', icon: 'book' },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', icon: 'home', end: true },
    { to: '/admin/posyandu', label: 'Posyandu', icon: 'pin' },
    { to: '/admin/pengguna', label: 'Pengguna', icon: 'users' },
  ],
  reviewer: [
    { to: '/reviewer', label: 'Materi', icon: 'book', end: true },
    { to: '/reviewer/imunisasi', label: 'Jadwal Vaksin', icon: 'syringe' },
  ],
}

// Halaman pendukung di luar tab bar: menu samping (desktop) dan menu "lainnya" di topbar
// (ponsel), agar tab bar bawah tidak bertambah padat. `only` membatasi tampil per role.
const EXTRA: Record<ShellKind, NavItem[]> = {
  parent: [
    { to: '/ortu/tanya', label: 'Tanya', icon: 'chat' },
    { to: '/ortu/privasi', label: 'Privasi', icon: 'lock' },
  ],
  cadre: [
    { to: '/kader/layanan', label: 'Layanan', icon: 'syringe' },
    { to: '/kader/tindaklanjut', label: 'Tindak lanjut', icon: 'clipboard', only: ['cadre'] },
    { to: '/kader/koreksi', label: 'Koreksi', icon: 'flag', only: ['midwife'] },
    { to: '/kader/panduan', label: 'Panduan', icon: 'book' },
    { to: '/kader/tanya', label: 'Tanya', icon: 'chat' },
  ],
  admin: [],
  reviewer: [],
}

export default function Shell({ kind, children }: { kind: ShellKind; children: ReactNode }) {
  const pathname = usePathname()
  const { user, logout, role } = useAuth()
  const items = NAV[kind]
  const extras = EXTRA[kind].filter((i) => !i.only || (role ? i.only.includes(role) : false))
  const [more, setMore] = useState(false)
  useEffect(() => { setMore(false) }, [pathname])
  useEffect(() => {
    if (!more) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMore(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [more])
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }) }, [pathname])
  const isActive = (i: NavItem) => (i.end ? pathname === i.to : pathname.startsWith(i.to))

  return (
    <div className="shell">
      <aside className="side">
        <TLink to="/" className="side-logo" aria-label="Posify beranda"><Logo /></TLink>
        <nav aria-label="Menu utama">
          {items.map((i) => (
            <TLink key={i.to} to={i.to} soft className={`side-link ${isActive(i) ? 'on' : ''}`} aria-current={isActive(i) ? 'page' : undefined}>
              {isActive(i) && <motion.span layoutId="side-pill" className="side-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <Icon n={i.icon} size={21} />
              <span>{i.label}</span>
            </TLink>
          ))}
          {extras.map((i) => (
            <TLink key={i.to} to={i.to} soft className={`side-link ${pathname === i.to ? 'on' : ''}`} aria-current={pathname === i.to ? 'page' : undefined}>
              {pathname === i.to && <motion.span layoutId="side-pill" className="side-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <Icon n={i.icon} size={21} />
              <span>{i.label}</span>
            </TLink>
          ))}
        </nav>
        <div className="side-user">
          <Avatar name={(user?.person || '').replace(/^(Bu|Kader|Bidan) /, '')} size={40} />
          <div>
            <strong>{user?.person}</strong>
            <small>{user?.label}</small>
          </div>
          <TLink to="/" onNavigate={logout} className="icon-btn" aria-label="Keluar"><Icon n="logout" size={18} /></TLink>
        </div>
      </aside>

      <header className="topbar">
        <TLink to="/" aria-label="Posify beranda"><Logo size={32} /></TLink>
        <div className="topbar-r">
          {extras.length > 0 && (
            <div className="more">
              <button type="button" className="icon-btn" aria-label="Menu lainnya" aria-expanded={more} aria-haspopup="true" onClick={() => setMore((v) => !v)}><Icon n={more ? 'x' : 'menu'} size={18} /></button>
              {more && <nav className="more-pop" aria-label="Menu lainnya">
                {extras.map((i) => (
                  <TLink key={i.to} to={i.to} soft className={`more-item ${pathname === i.to ? 'on' : ''}`} aria-current={pathname === i.to ? 'page' : undefined}>
                    <Icon n={i.icon} size={18} /><span>{i.label}</span>
                  </TLink>
                ))}
              </nav>}
            </div>
          )}
          <span className="role-chip">{user?.label}</span>
          <TLink to="/" onNavigate={logout} className="icon-btn" aria-label="Keluar"><Icon n="logout" size={18} /></TLink>
        </div>
      </header>

      <main className="content">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </main>

      <nav className="tabbar" aria-label="Menu utama" data-role={role || ''}>
        {items.map((i) => (
          <TLink key={i.to} to={i.to} soft className={`tab ${isActive(i) ? 'on' : ''}`} aria-current={isActive(i) ? 'page' : undefined}>
            {isActive(i) && <motion.span layoutId="tab-pill" className="tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            <Icon n={i.icon} size={20} />
            <span>{i.label}</span>
          </TLink>
        ))}
      </nav>
    </div>
  )
}

'use client'

import { createContext, useCallback, useContext, useRef, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

type NavContextValue = {
  go: (to: string, afterNav?: () => void) => Promise<void> | void
}

const Ctx = createContext<NavContextValue>({ go: () => {} })
export const useNav = () => useContext(Ctx)

const ease: [number, number, number, number] = [0.76, 0, 0.24, 1]

/**
 * Transisi halaman: tirai cepat untuk navigasi utama (landing/auth) dan
 * navigasi instan berbasis <Link prefetch> untuk menu internal aplikasi.
 */
export function TransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const a = useAnimationControls()
  const b = useAnimationControls()
  const t = useAnimationControls()
  const busy = useRef(false)

  const go = useCallback(
    async (to: string, afterNav?: () => void) => {
      const current = pathname + window.location.search
      if (busy.current || to === current) return
      busy.current = true
      try {
        router.prefetch(to)
        await Promise.all([
          a.start({ y: '0%', transition: { duration: 0.24, ease } }),
          b.start({ y: '0%', transition: { duration: 0.24, ease, delay: 0.04 } }),
          t.start({ opacity: 1, y: 0, transition: { delay: 0.12, duration: 0.16 } }),
        ])
        router.push(to)
        afterNav?.()
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
        await Promise.all([
          t.start({ opacity: 0, transition: { duration: 0.12 } }),
          b.start({ y: '-100%', transition: { duration: 0.26, ease } }),
          a.start({ y: '-100%', transition: { duration: 0.26, ease, delay: 0.04 } }),
        ])
      } finally {
        a.set({ y: '100%' })
        b.set({ y: '100%' })
        t.set({ opacity: 0, y: 14 })
        busy.current = false
      }
    },
    [pathname, router, a, b, t]
  )

  return (
    <Ctx.Provider value={{ go }}>
      {children}
      <div className="curtain" aria-hidden="true">
        <motion.div className="curtain-layer curtain-a" initial={{ y: '100%' }} animate={a} />
        <motion.div className="curtain-layer curtain-b" initial={{ y: '100%' }} animate={b}>
          <motion.div className="curtain-word" initial={{ opacity: 0, y: 14 }} animate={t}>
            <img src="/logoo.png" alt="" className="curtain-logo" />
            <span>Posify</span>
          </motion.div>
        </motion.div>
      </div>
    </Ctx.Provider>
  )
}

export type TLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: string
  soft?: boolean
  onNavigate?: () => void
  children: ReactNode
}

/** Link dengan prefetch otomatis Next.js; soft = navigasi instan tanpa tirai. */
export function TLink({ to, soft = false, onClick, onNavigate, children, ...rest }: TLinkProps) {
  const { go } = useNav()
  if (soft) {
    return (
      <Link
        href={to}
        prefetch
        {...rest}
        onClick={(e: MouseEvent<HTMLAnchorElement>) => {
          onClick?.(e)
          onNavigate?.()
        }}
      >
        {children}
      </Link>
    )
  }
  return (
    <Link
      href={to}
      prefetch
      {...rest}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        onClick?.(e)
        go(to, onNavigate)
      }}
    >
      {children}
    </Link>
  )
}

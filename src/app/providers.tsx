'use client'

import { useEffect, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import { TransitionProvider } from '../context/Transition.tsx'
import { AuthProvider } from '../context/Auth.tsx'
import { ToastProvider } from '../components/Toast.tsx'

/** Provider klien yang sama seperti sebelumnya, kini dipasang di root layout App Router. */
export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <TransitionProvider>
          <ToastProvider>{children}</ToastProvider>
        </TransitionProvider>
      </AuthProvider>
    </MotionConfig>
  )
}

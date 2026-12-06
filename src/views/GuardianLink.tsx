'use client'

import { useState } from 'react'
import { useToast } from '../components/Toast.tsx'
import { Icon } from '../components/ui.tsx'
import { useApiData, useApiMutation } from '../lib/data/use-api-data.ts'

type ChildProp = { id: string; guardianUids?: string[] }

/**
 * Menautkan wali (membership parent aktif) ke anak. Orang tua baru dapat melihat data
 * anak setelah akunnya tertaut di sini. Hanya kader yang dapat mengubah tautan.
 */
export default function GuardianLink({ child, onChanged }: { child: ChildProp; onChanged?: () => Promise<void> | void }) {
  const toast = useToast()
  const guardians = useApiData('/guardian-accounts')
  const { run, loading } = useApiMutation()
  const [pick, setPick] = useState('')
  const linked = Array.isArray(child.guardianUids) ? child.guardianUids : []
  const nameOf = (uid: string) => guardians.data.find((g) => g.uid === uid)
  const free = guardians.data.filter((g) => !linked.includes(g.uid))

  const save = async (next: string[], message: string) => {
    try {
      await run(`/children/${encodeURIComponent(child.id)}`, { method: 'PATCH', body: { guardianUids: next } })
      setPick('')
      await onChanged?.()
      toast(message)
    } catch (e) { toast((e as Error)?.message || 'Tautan wali gagal disimpan') }
  }

  return <div className="guardian-link">
    <h3>Wali tertaut</h3>
    {guardians.loading ? <p className="muted" role="status">Memuat daftar wali…</p>
      : guardians.error ? <div className="notice notice-fix"><Icon n="info" size={18}/><p>{guardians.error}</p></div>
      : <>
        {!linked.length ? <p className="muted">Belum ada wali tertaut. Orang tua belum dapat melihat data anak ini.</p>
          : <ul className="chat-sources">{linked.map((uid) => <li key={uid}><b>{nameOf(uid)?.name || 'Wali'}</b> {nameOf(uid)?.email}
            {' '}<button type="button" className="guide-link" disabled={loading} onClick={() => save(linked.filter((x) => x !== uid), 'Tautan wali dilepas')}>Lepas</button></li>)}</ul>}
        {free.length > 0 && <div className="reject">
          <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Pilih wali">
            <option value="">Pilih akun wali…</option>
            {free.map((g) => <option key={g.uid} value={g.uid}>{g.name} {g.email && `(${g.email})`}</option>)}
          </select>
          <button className="btn btn-pri" disabled={loading || !pick} onClick={() => save([...linked, pick], 'Wali berhasil ditautkan')}>Tautkan</button>
        </div>}
        {!free.length && !guardians.data.length && <p className="tiny"><Icon n="info" size={13}/> Belum ada akun wali dengan membership aktif. Administrator perlu mengaktifkan membership akun orang tua terlebih dahulu.</p>}
      </>}
  </div>
}

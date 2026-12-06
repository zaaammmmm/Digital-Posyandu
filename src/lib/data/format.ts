export const fmt = (value: unknown, digits = 1): string =>
  Number.isFinite(Number(value)) ? Number(value).toFixed(digits).replace('.', ',') : '—'

export const dateLabel = (value: unknown): string => {
  if (!value) return 'Tanggal tidak tersedia'
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export const ageMonths = (dob: unknown): number | null => {
  if (!dob || typeof dob !== 'string') return null
  const birth = new Date(`${dob}T00:00:00`)
  if (Number.isNaN(birth.getTime())) return null
  const now = new Date()
  return Math.max(
    0,
    (now.getFullYear() - birth.getFullYear()) * 12 +
      now.getMonth() -
      birth.getMonth() -
      (now.getDate() < birth.getDate() ? 1 : 0)
  )
}

type ChildLike = { fullName?: string; name?: string; registrationNumber?: string; id?: string } | null | undefined

export const childName = (child: ChildLike): string => child?.fullName || child?.name || 'Anak'
export const registration = (child: ChildLike): string => child?.registrationNumber || child?.id || '—'
export const sexLabel = (sex: unknown): string =>
  sex === 'female' || sex === 'P' ? 'Perempuan' : sex === 'male' || sex === 'L' ? 'Laki-laki' : '—'

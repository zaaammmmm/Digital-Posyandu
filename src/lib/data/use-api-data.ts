import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch, type ApiFetchOptions } from '../api.ts'

const CACHE_TTL_MS = 30_000
const MAX_CACHE_ENTRIES = 60
const responseCache = new Map<string, { raw: unknown; ts: number }>()

export function clearApiCache(): void {
  responseCache.clear()
}

function readCache(path: string | null): unknown | null {
  if (!path) return null
  const entry = responseCache.get(path)
  if (!entry) return null
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    responseCache.delete(path)
    return null
  }
  return entry.raw
}

function writeCache(path: string, raw: unknown): void {
  if (!path) return
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value
    if (oldestKey) responseCache.delete(oldestKey)
  }
  responseCache.set(path, { raw, ts: Date.now() })
}

export type UseApiDataOptions<T> = {
  enabled?: boolean
  transform?: (data: any) => T[]
  deps?: unknown[]
}

export function useApiData<T = Record<string, any>>(
  path: string | null,
  { enabled = true, transform = (data) => data?.items || [], deps = [] }: UseApiDataOptions<T> = {}
) {
  const transformRef = useRef(transform)
  transformRef.current = transform

  const initialRaw = enabled && path ? readCache(path) : null
  const [data, setData] = useState<T[]>(() => {
    if (initialRaw === null) return []
    const value = transform(initialRaw)
    return Array.isArray(value) ? value : []
  })
  const [loading, setLoading] = useState<boolean>(() => Boolean(enabled && path && initialRaw === null))
  const [error, setError] = useState<string>('')

  const reload = useCallback(async ({ silent = false }: { silent?: boolean } = {}): Promise<T[]> => {
    if (!enabled || !path) {
      setData([])
      setLoading(false)
      return []
    }
    const cached = readCache(path)
    if (cached !== null && !silent) {
      const cachedValue = transformRef.current(cached)
      setData(Array.isArray(cachedValue) ? cachedValue : [])
      setLoading(false)
    } else if (!silent) {
      setLoading(true)
    }
    setError('')
    try {
      const result = await apiFetch(path)
      writeCache(path, result)
      const value = transformRef.current(result)
      const list = Array.isArray(value) ? value : []
      setData(list)
      return list
    } catch (err) {
      setError((err as Error)?.message || 'Data tidak dapat dimuat')
      if (cached === null) setData([])
      return []
    } finally {
      setLoading(false)
    }
  // `deps` intentionally lets callers bind the request to selected entity IDs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, enabled, ...deps])

  useEffect(() => {
    reload()
  }, [reload])

  return { data, setData, loading, error, reload }
}

export function useApiMutation() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const run = useCallback(async <T = any>(path: string, options?: ApiFetchOptions): Promise<T> => {
    setLoading(true)
    setError('')
    try {
      const result = await apiFetch<T>(path, options)
      clearApiCache()
      return result
    } catch (err) {
      setError((err as Error)?.message || 'Permintaan gagal')
      throw err
    } finally {
      setLoading(false)
    }
  }, [])
  return { run, loading, error }
}

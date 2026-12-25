import { useCallback, useEffect, useState } from 'react'

export function usePolling<T>(load: () => Promise<T>, ms = 5000) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const refresh = useCallback(() => {
    load().then(d => { setData(d); setError('') }).catch((e: Error) => setError(e.message))
  }, [load])
  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, ms)
    return () => clearInterval(timer)
  }, [refresh, ms])
  return { data, error, refresh }
}

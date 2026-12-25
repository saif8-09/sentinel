export type Me = { username: string; role: string }
export type Resource = { id: number; name: string; type: string; address: string }
export type Check = { id: number; resourceId?: number; resource_id?: number; type: string; target: string }
export type Incident = { id: number; title: string; severity: string; status: string }
export type Metrics = Record<string, number>

const KEY = 'sentinel.auth'
export const hasToken = () => sessionStorage.getItem(KEY) !== null
export const setToken = (u: string, p: string) => sessionStorage.setItem(KEY, btoa(u + ':' + p))
export const clearToken = () => sessionStorage.removeItem(KEY)

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch('/api' + path, {
    method,
    headers: {
      Authorization: 'Basic ' + sessionStorage.getItem(KEY),
      'X-Requested-With': 'XMLHttpRequest',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(String(res.status))
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function latestMetrics(id: number): Promise<Metrics> {
  const data = await api<unknown>('/metrics/' + id)
  if (!Array.isArray(data)) return data as Metrics
  return Object.fromEntries(data.map((m: { name: string; value: number }) => [m.name, m.value]))
}

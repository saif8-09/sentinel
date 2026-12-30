import { useCallback } from 'react'
import { api } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Latest = { name: string; value: number; time: string }

export default function Containers({ id }: { id: string }) {
  const load = useCallback(() => api<Latest[]>('/metrics/' + id), [id])
  const { data } = usePolling(load, 5000)
  if (!data) return null

  // ignore containers that stopped being reported (removed)
  const newest = Math.max(...data.map(m => Date.parse(m.time)))
  const fresh = new Map(data.filter(m => newest - Date.parse(m.time) < 30000).map(m => [m.name, m.value]))
  const names = [...fresh.keys()]
      .filter(k => k.startsWith('docker.') && k.endsWith('.up'))
      .map(k => k.slice(7, -3))
      .sort()
  if (!names.length) return null

  const pct = (v: number | undefined) => v === undefined ? '-' : v.toFixed(1) + ' %'

  return (
      <section className="chart">
        <div className="chart-header">
          <h3>Docker containers</h3>
        </div>
        <table style={{ width: '100%', textAlign: 'left' }}>
          <thead>
          <tr><th>Name</th><th>State</th><th>CPU</th><th>RAM</th></tr>
          </thead>
          <tbody>
          {names.map(n => {
            const up = fresh.get('docker.' + n + '.up') === 1
            return (
                <tr key={n}>
                  <td className="mono">{n}</td>
                  <td style={{ color: up ? '#22c55e' : '#fb7185' }}>{up ? 'RUNNING' : 'STOPPED'}</td>
                  <td>{pct(fresh.get('docker.' + n + '.cpu'))}</td>
                  <td>{pct(fresh.get('docker.' + n + '.ram'))}</td>
                </tr>
            )
          })}
          </tbody>
        </table>
      </section>
  )
}

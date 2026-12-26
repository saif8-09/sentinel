import { useCallback, useState } from 'react'
import { api } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Row = Record<string, string | number | null>

export default function Reports() {
  const [hours, setHours] = useState(24)
  const load = useCallback(() => api<Row[]>('/reports?hours=' + hours), [hours])
  const { data, error } = usePolling(load, 30000)
  const columns = data?.[0] ? Object.keys(data[0]) : []

  function exportCsv() {
    const lines = [columns.join(','), ...(data ?? []).map(r => columns.map(c => r[c] ?? '').join(','))]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    a.download = 'sentinel-report-' + hours + 'h.csv'
    a.click()
  }

  return (
    <main className="reports">
      <h2>Reports</h2>
      <select value={hours} onChange={e => setHours(Number(e.target.value))}>
        <option value={1}>Last hour</option>
        <option value={24}>Last 24 hours</option>
        <option value={168}>Last 7 days</option>
        <option value={720}>Last 30 days</option>
      </select>
      <button onClick={exportCsv} disabled={!data}>Export CSV</button>
      {error && <p className="error">Error {error}</p>}
      <table>
        <thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>
          {data?.map(r => <tr key={String(r.resource)}>{columns.map(c => <td key={c}>{r[c] ?? '-'}</td>)}</tr>)}
        </tbody>
      </table>
    </main>
  )
}

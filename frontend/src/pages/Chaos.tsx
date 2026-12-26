import { useState } from 'react'
import { api, type Incident } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Scenario = { id: string; server: string; label: string; restorable: boolean }
type Row = Incident & { resource_name: string; opened_at: string }

const load = async () => ({
  scenarios: await api<Scenario[]>('/chaos'),
  incidents: await api<Row[]>('/incidents'),
})

export default function Chaos() {
  const { data, error } = usePolling(load, 2000)
  const [last, setLast] = useState<{ server: string; label: string; at: number }>()

  function run(s: Scenario, action: 'break' | 'restore') {
    const at = Date.now()
    api('/chaos/' + s.id + '/' + action, 'POST')
      .then(() => { if (action === 'break') setLast({ server: s.server, label: s.label, at }) })
      .catch((e: Error) => alert('Failed: ' + e.message))
  }

  if (!data) return <p>{error ? 'Error ' + error : 'Loading...'}</p>
  const hit = last && data.incidents.find(i => i.resource_name === last.server && i.title.startsWith(last.label.includes('CPU') ? 'CPU overload' : last.label.includes('nginx') ? 'Web service down' : last.label.includes('demo-api') ? 'API down' : 'Database down') && Date.parse(i.opened_at) >= last.at - 2000)

  return (
    <main className="chaos">
      <h2>Chaos lab</h2>
      <p>Break something on purpose and watch Sentinel detect it.</p>
      {data.scenarios.map(s => (
        <div className="scenario" key={s.id}>
          <span>{s.label}</span>
          <button onClick={() => run(s, 'break')}>Break</button>
          {s.restorable && <button onClick={() => run(s, 'restore')}>Restore</button>}
        </div>
      ))}
      {last && (
        <p className="detection">
          {last.label}: {hit
            ? 'detected in ' + Math.max(0, Math.round((Date.parse(hit.opened_at) - last.at) / 1000)) + ' s (' + hit.title + ')'
            : 'waiting for detection...'}
        </p>
      )}
    </main>
  )
}


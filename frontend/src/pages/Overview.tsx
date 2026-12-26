import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, latestMetrics, type Check, type Incident, type Resource } from '../api/client'
import { usePolling } from '../hooks/usePolling'

async function load() {
  const [resources, checks, incidents, groups] = await Promise.all([
    api<Resource[]>('/resources'), api<Check[]>('/checks'), api<Incident[]>('/incidents'), api<{ id: number; name: string }[]>('/groups'),
  ])
  const metrics = await Promise.all(resources.map(r => latestMetrics(r.id)))
  return { resources, checks, incidents, metrics, groups }
}

export default function Overview() {
  const { data, error } = usePolling(load)
  const [view, setView] = useState<{ group: string; hidden: number[]; metrics: string[] }>(() =>
    JSON.parse(localStorage.getItem('sentinel.view') ?? '{"group":"","hidden":[],"metrics":["cpu","ram","disk"]}'))
  const save = (v: typeof view) => { setView(v); localStorage.setItem('sentinel.view', JSON.stringify(v)) }
  const flip = <T,>(list: T[], x: T) => list.includes(x) ? list.filter(y => y !== x) : [...list, x]
  if (!data) return <p>{error ? 'Error ' + error : 'Loading...'}</p>
  const active = data.incidents.filter(i => i.status !== 'CLOSED')

  return (
    <main className="overview">
      {error && <p className="error">Refresh failed: {error}</p>}
      <h2>Active incidents: {active.length}</h2>
      <ul className="incidents">
        {active.map(i => <li key={i.id} className={i.severity}>{i.severity} - {i.title} ({i.status})</li>)}
      </ul>
      <details className="customize">
        <summary>Customize dashboard</summary>
        <select value={view.group} onChange={e => save({ ...view, group: e.target.value })}>
          <option value="">All groups</option>
          {data.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <div>Servers: {data.resources.map(r => <label key={r.id}><input type="checkbox" checked={!view.hidden.includes(r.id)} onChange={() => save({ ...view, hidden: flip(view.hidden, r.id) })} />{r.name}</label>)}</div>
        <div>Metrics: {['cpu', 'ram', 'swap', 'disk'].map(m => <label key={m}><input type="checkbox" checked={view.metrics.includes(m)} onChange={() => save({ ...view, metrics: flip(view.metrics, m) })} />{m}</label>)}</div>
      </details>
      <div className="cards">
        {data.resources.map((r, n) => [r, n] as const).sort((a, b) => a[0].id - b[0].id).map(([r, n]) => (
          <section className="card" key={r.id} hidden={view.hidden.includes(r.id) || (view.group !== '' && String((r as { groupId?: number }).groupId) !== view.group)}>
            <h3><Link to={"/resources/" + r.id}>{r.name}</Link></h3>
            <small>{r.address}</small>
            {view.metrics.map(name => (
              <div className="gauge" key={name}>
                <span>{name} {data.metrics[n][name]?.toFixed(1) ?? '-'}%</span>
                <meter min={0} max={100} value={data.metrics[n][name] ?? 0} />
              </div>
            ))}
            <ul className="checks">
              {data.checks.filter(c => (c.resourceId ?? c.resource_id) === r.id).map(c => {
                const up = data.metrics[n]['check.' + c.id + '.up']
                const state = up === undefined ? 'UNKNOWN' : up === 1 ? 'UP' : 'DOWN'
                return <li key={c.id} className={state}>{c.type} {c.target}: {state}</li>
              })}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}



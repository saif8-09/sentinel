import { Link } from 'react-router-dom'
import { api, latestMetrics, type Check, type Incident, type Resource } from '../api/client'
import { usePolling } from '../hooks/usePolling'

async function load() {
  const [resources, checks, incidents] = await Promise.all([
    api<Resource[]>('/resources'), api<Check[]>('/checks'), api<Incident[]>('/incidents'),
  ])
  const metrics = await Promise.all(resources.map(r => latestMetrics(r.id)))
  return { resources, checks, incidents, metrics }
}

export default function Overview() {
  const { data, error } = usePolling(load)
  if (!data) return <p>{error ? 'Error ' + error : 'Loading...'}</p>
  const active = data.incidents.filter(i => i.status !== 'CLOSED')

  return (
    <main className="overview">
      {error && <p className="error">Refresh failed: {error}</p>}
      <h2>Active incidents: {active.length}</h2>
      <ul className="incidents">
        {active.map(i => <li key={i.id} className={i.severity}>{i.severity} - {i.title} ({i.status})</li>)}
      </ul>
      <div className="cards">
        {data.resources.map((r, n) => (
          <section className="card" key={r.id}>
            <h3><Link to={"/resources/" + r.id}>{r.name}</Link></h3>
            <small>{r.address}</small>
            {['cpu', 'ram', 'disk'].map(name => (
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


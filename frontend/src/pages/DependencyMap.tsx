import { useState, type FormEvent } from 'react'
import { api, type Incident, type Me, type Resource } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Dep = { resourceId: number; dependsOnId: number }

async function load() {
  const [resources, deps, incidents] = await Promise.all([
    api<Resource[]>('/resources'),
    api<Dep[]>('/dependencies'),
    api<(Incident & { resource_name: string; root_incident_id: number | null })[]>('/incidents'),
  ])
  return { resources, deps, incidents: incidents.filter(i => i.status !== 'CLOSED') }
}

export default function DependencyMap({ me }: { me: Me }) {
  const { data, error, refresh } = usePolling(load)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const run = (p: Promise<unknown>) => p.then(refresh).catch((e: Error) => alert('Failed: ' + e.message))

  if (!data) return <p>{error ? 'Error ' + error : 'Loading...'}</p>
  const resources = [...data.resources].sort((a, b) => a.id - b.id)
  const name = (id: number) => resources.find(r => r.id === id)?.name ?? '#' + id

  const level = (id: number, seen: number[] = []): number => {
    if (seen.includes(id)) return 0
    const parents = data.deps.filter(d => d.resourceId === id)
    return parents.length ? 1 + Math.max(...parents.map(p => level(p.dependsOnId, [...seen, id]))) : 0
  }
  const count: Record<number, number> = {}
  const pos = new Map(resources.map(r => {
    const l = level(r.id)
    count[l] = (count[l] ?? 0) + 1
    return [r.id, { x: 20 + (count[l] - 1) * 200, y: 20 + l * 120 }]
  }))

  // root = has an incident of its own, impacted = its incident is caused by another one
  const state = (r: Resource) => {
    const mine = data.incidents.filter(i => i.resource_name === r.name)
    if (!mine.length) return 'ok'
    return mine.every(i => i.root_incident_id) ? 'impacted' : 'root'
  }
  const fill = { ok: '#d9f2d9', impacted: '#ffe2b3', root: '#f6b3b3' }

  function add(e: FormEvent) {
    e.preventDefault()
    run(api('/dependencies', 'POST', { resourceId: Number(from), dependsOnId: Number(to) }))
  }

  return (
    <main className="map">
      <h2>Dependency map</h2>
      <p>An arrow goes from a server to what it depends on. Red: root cause. Orange: impacted.</p>
      <svg width={Math.max(600, resources.length * 200)} height={(Math.max(0, ...resources.map(r => level(r.id))) + 1) * 120}>
        <defs>
          <marker id="arrow" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
            <path d="M0,0 L9,3 L0,6 Z" />
          </marker>
        </defs>
        {data.deps.map(d => {
          const a = pos.get(d.resourceId)
          const b = pos.get(d.dependsOnId)
          return a && b && <line key={d.resourceId + '-' + d.dependsOnId} x1={a.x + 80} y1={a.y} x2={b.x + 80} y2={b.y + 50}
            stroke="#555" markerEnd="url(#arrow)" />
        })}
        {resources.map(r => {
          const p = pos.get(r.id)!
          return (
            <g key={r.id} className={state(r)}>
              <rect x={p.x} y={p.y} width={160} height={50} rx={8} fill={fill[state(r)]} stroke="#555" />
              <text x={p.x + 80} y={p.y + 30} textAnchor="middle">{r.name}</text>
            </g>
          )
        })}
      </svg>
      <ul>
        {data.deps.map(d => (
          <li key={d.resourceId + '-' + d.dependsOnId}>{name(d.resourceId)} depends on {name(d.dependsOnId)}
            {me.role === 'ROLE_ADMIN' && <button onClick={() => run(api('/dependencies/' + d.resourceId + '/' + d.dependsOnId, 'DELETE'))}>Remove</button>}
          </li>
        ))}
      </ul>
      {me.role === 'ROLE_ADMIN' && (
        <form onSubmit={add}>
          <select required value={from} onChange={e => setFrom(e.target.value)}>
            <option value="">Server...</option>
            {resources.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          {' depends on '}
          <select required value={to} onChange={e => setTo(e.target.value)}>
            <option value="">Server...</option>
            {resources.filter(r => String(r.id) !== from).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button type="submit">Add</button>
        </form>
      )}
    </main>
  )
}

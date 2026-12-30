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

  if (!data) {
    return (
        <div className="overview-loading">
          {error ? <p className="error">Error {error}</p> : (
              <>
                <span className="spinner" aria-hidden="true" />
                <span>Loading dependency map&hellip;</span>
              </>
          )}
        </div>
    )
  }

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
    return [r.id, { x: 40 + (count[l] - 1) * 220, y: 36 + l * 130 }]
  }))

  // root = has an incident of its own, impacted = its incident is caused by another one
  const state = (r: Resource) => {
    const mine = data.incidents.filter(i => i.resource_name === r.name)
    if (!mine.length) return 'ok'
    return mine.every(i => i.root_incident_id) ? 'impacted' : 'root'
  }

  const styles = {
    ok: {
      fill: 'rgba(16, 185, 129, 0.14)',
      stroke: '#22c55e',
      text: '#f0fdf4',
      sub: '#86efac',
      label: 'OK',
      filter: 'none',
    },
    impacted: {
      fill: 'rgba(245, 158, 11, 0.16)',
      stroke: '#f59e0b',
      text: '#fffbeb',
      sub: '#fcd34d',
      label: 'IMPACTED',
      filter: 'url(#glow-warn)',
    },
    root: {
      fill: 'rgba(239, 68, 68, 0.2)',
      stroke: '#ef4444',
      text: '#fef2f2',
      sub: '#fca5a5',
      label: 'ROOT CAUSE',
      filter: 'url(#glow-root)',
    },
  }

  const rootCount = resources.filter(r => state(r) === 'root').length
  const impactedCount = resources.filter(r => state(r) === 'impacted').length
  const okCount = resources.filter(r => state(r) === 'ok').length

  const maxPerRow = Math.max(1, ...Object.values(count))
  const svgW = Math.max(680, maxPerRow * 220 + 40)
  const svgH = Math.max(240, (Math.max(0, ...resources.map(r => level(r.id))) + 1) * 130 + 36)

  function add(e: FormEvent) {
    e.preventDefault()
    run(api('/dependencies', 'POST', { resourceId: Number(from), dependsOnId: Number(to) }))
  }

  return (
      <div className="map">
        {error && <p className="error" role="alert">Refresh failed: {error}</p>}

        <section className="map-hero">
          <div className="overview-title-block">
            <div className={`live-indicator ${rootCount > 0 ? 'is-crit' : ''}`}>
              <span className={`pulse-dot ${rootCount > 0 ? 'CRITICAL' : 'UP'}`} aria-hidden="true" />
              <span>{rootCount > 0 ? `${rootCount} Root Cause Detected` : 'Topology Healthy'}</span>
            </div>
            <h1>Dependency Map</h1>
            <p className="overview-subtitle">
              An arrow goes from a server to what it depends on. Red: root cause. Orange: impacted.
            </p>
          </div>

          <div className="kpi-grid">
            <div className="kpi-card tone-up">
              <span className="kpi-label">Healthy Nodes</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{okCount}</strong>
                <span className="badge UP">OK</span>
              </div>
            </div>
            <div className={`kpi-card ${impactedCount > 0 ? 'tone-warn' : 'tone-neutral'}`}>
              <span className="kpi-label">Impacted Nodes</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{impactedCount}</strong>
                <span className="badge WARNING">Impacted</span>
              </div>
            </div>
            <div className={`kpi-card ${rootCount > 0 ? 'tone-down' : 'tone-neutral'}`}>
              <span className="kpi-label">Root Cause Nodes</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{rootCount}</strong>
                <span className="badge CRITICAL">Root Cause</span>
              </div>
            </div>
            <div className="kpi-card tone-accent">
              <span className="kpi-label">Dependencies</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{data.deps.length}</strong>
                <span className="kpi-meta">links</span>
              </div>
            </div>
          </div>
        </section>

        {/* SVG Topology Canvas */}
        <section className="map-canvas-card">
          <div className="map-canvas-bar">
            <span className="map-canvas-title">Service Topology</span>
            <div className="map-legend">
              <span className="badge UP"><span className="status-dot UP" aria-hidden="true" />OK</span>
              <span className="badge WARNING"><span className="status-dot WARNING" aria-hidden="true" />Impacted</span>
              <span className="badge CRITICAL"><span className="status-dot CRITICAL" aria-hidden="true" />Root cause</span>
            </div>
          </div>

          <div className="map-svg-scroll">
            <svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label="Service dependency graph">
              <defs>
                <marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto">
                  <path d="M0,0 L9,3.5 L0,7 Z" fill="#64748b" />
                </marker>
                <filter id="glow-root" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#ef4444" floodOpacity="0.5" />
                </filter>
                <filter id="glow-warn" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow dx="0" dy="0" stdDeviation="5" floodColor="#f59e0b" floodOpacity="0.4" />
                </filter>
              </defs>

              {data.deps.map(d => {
                const a = pos.get(d.resourceId)
                const b = pos.get(d.dependsOnId)
                if (!a || !b) return null
                return (
                    <line
                        key={d.resourceId + '-' + d.dependsOnId}
                        className="map-edge"
                        x1={a.x + 90}
                        y1={a.y}
                        x2={b.x + 90}
                        y2={b.y + 62}
                        stroke="#64748b"
                        strokeWidth="2"
                        strokeDasharray="6 4"
                        markerEnd="url(#arrow)"
                    />
                )
              })}

              {resources.map(r => {
                const p = pos.get(r.id)!
                const s = state(r)
                const st = styles[s]
                return (
                    <g key={r.id} className={`map-node ${s}`} filter={st.filter}>
                      <rect
                          x={p.x}
                          y={p.y}
                          width={180}
                          height={60}
                          rx={12}
                          fill={st.fill}
                          stroke={st.stroke}
                          strokeWidth={s === 'ok' ? 1.5 : 2}
                      />
                      <text
                          x={p.x + 90}
                          y={p.y + 27}
                          textAnchor="middle"
                          fill={st.text}
                          fontSize="14"
                          fontWeight="700"
                          fontFamily="system-ui, sans-serif"
                      >
                        {r.name}
                      </text>
                      <text
                          x={p.x + 90}
                          y={p.y + 45}
                          textAnchor="middle"
                          fill={st.sub}
                          fontSize="10"
                          fontWeight="700"
                          letterSpacing="0.08em"
                          fontFamily="ui-monospace, monospace"
                      >
                        {st.label}
                      </text>
                    </g>
                )
              })}
            </svg>
          </div>
        </section>

        {/* Dependency List & Admin Editor */}
        <div className="map-bottom-grid">
          <section className="panel map-list-panel">
            <h3>Active Dependencies ({data.deps.length})</h3>
            {data.deps.length === 0 ? (
                <p className="details-empty">No dependencies configured yet.</p>
            ) : (
                <ul className="dep-list">
                  {data.deps.map(d => (
                      <li key={d.resourceId + '-' + d.dependsOnId} className="dep-item">
                  <span className="dep-relation">
                    <strong className="dep-node-name">{name(d.resourceId)}</strong>
                    <span className="dep-arrow" aria-hidden="true">&rarr; depends on &rarr;</span>
                    <strong className="dep-node-name">{name(d.dependsOnId)}</strong>
                  </span>
                        {me.role === 'ROLE_ADMIN' && (
                            <button
                                className="danger"
                                onClick={() => run(api('/dependencies/' + d.resourceId + '/' + d.dependsOnId, 'DELETE'))}
                            >
                              Remove
                            </button>
                        )}
                      </li>
                  ))}
                </ul>
            )}
          </section>

          {me.role === 'ROLE_ADMIN' && (
              <section className="panel map-form-panel">
                <h3>Add Dependency</h3>
                <p className="overview-subtitle">Define which upstream server a resource relies on.</p>
                <form className="map-add-form" onSubmit={add}>
                  <select required value={from} onChange={e => setFrom(e.target.value)}>
                    <option value="">Server...</option>
                    {resources.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <span className="dep-form-join">depends on</span>
                  <select required value={to} onChange={e => setTo(e.target.value)}>
                    <option value="">Server...</option>
                    {resources.filter(r => String(r.id) !== from).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <button className="primary" type="submit">Add</button>
                </form>
              </section>
          )}
        </div>
      </div>
  )
}
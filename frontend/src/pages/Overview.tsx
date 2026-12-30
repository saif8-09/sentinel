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

    if (!data) {
        return (
            <div className="overview-loading">
                {error ? <p className="error">Error {error}</p> : (
                    <>
                        <span className="spinner" aria-hidden="true" />
                        <span>Loading telemetry&hellip;</span>
                    </>
                )}
            </div>
        )
    }

    const active = data.incidents.filter(i => i.status !== 'CLOSED')

    // Derived visual counts from existing loaded data (no API changes)
    let checksUp = 0
    let checksDown = 0
    let checksUnknown = 0
    data.resources.forEach((r, n) => {
        const rChecks = data.checks.filter(c => (c.resourceId ?? c.resource_id) === r.id)
        rChecks.forEach(c => {
            const up = data.metrics[n]['check.' + c.id + '.up']
            if (up === undefined) checksUnknown++
            else if (up === 1) checksUp++
            else checksDown++
        })
    })

    const totalChecks = checksUp + checksDown + checksUnknown
    const criticalCount = active.filter(i => i.severity === 'CRITICAL').length

    return (
        <div className="overview">
            {error && <p className="error" role="alert">Refresh failed: {error}</p>}

            {/* Hero Header */}
            <section className="overview-hero">
                <div className="overview-title-block">
                    <div className="live-indicator">
                        <span className="pulse-dot UP" aria-hidden="true" />
                        <span>Live Telemetry</span>
                    </div>
                    <h1>Infrastructure Overview</h1>
                    <p className="overview-subtitle">
                        Real-time health, resource saturation, and service checks across your monitored fleet.
                    </p>
                </div>

                <div className="kpi-grid">
                    <div className={`kpi-card ${active.length > 0 ? (criticalCount > 0 ? 'tone-down' : 'tone-warn') : 'tone-up'}`}>
                        <span className="kpi-label">Active Incidents</span>
                        <div className="kpi-value-row">
                            <strong className="kpi-value">{active.length}</strong>
                            <span className={`badge ${active.length > 0 ? (criticalCount > 0 ? 'CRITICAL' : 'WARNING') : 'UP'}`}>
                {active.length > 0 ? (criticalCount > 0 ? `${criticalCount} Critical` : 'Warning') : 'Clear'}
              </span>
                        </div>
                    </div>

                    <div className="kpi-card tone-accent">
                        <span className="kpi-label">Monitored Servers</span>
                        <div className="kpi-value-row">
                            <strong className="kpi-value">{data.resources.length}</strong>
                            <span className="kpi-meta">{data.groups.length} groups</span>
                        </div>
                    </div>

                    <div className="kpi-card tone-up">
                        <span className="kpi-label">Checks Healthy</span>
                        <div className="kpi-value-row">
                            <strong className="kpi-value">{checksUp}</strong>
                            <span className="kpi-meta">of {totalChecks}</span>
                        </div>
                    </div>

                    <div className={`kpi-card ${checksDown > 0 ? 'tone-down' : 'tone-neutral'}`}>
                        <span className="kpi-label">Checks Down</span>
                        <div className="kpi-value-row">
                            <strong className="kpi-value">{checksDown}</strong>
                            <span className={`badge ${checksDown > 0 ? 'DOWN' : 'UNKNOWN'}`}>
                {checksDown > 0 ? 'Action Needed' : checksUnknown > 0 ? `${checksUnknown} Unknown` : 'None'}
              </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Active Incidents Feed */}
            <section className={`incidents-panel ${active.length > 0 ? 'has-incidents' : 'all-clear'}`}>
                <div className="incidents-panel-header">
                    <div className="incidents-heading">
                        <span className={`status-dot ${active.length > 0 ? (criticalCount > 0 ? 'CRITICAL' : 'WARNING') : 'UP'}`} aria-hidden="true" />
                        <h2>Active incidents: {active.length}</h2>
                    </div>
                    {active.length > 0 ? (
                        <Link to="/incidents" className="panel-link">Open incident console &rarr;</Link>
                    ) : (
                        <span className="badge UP">All systems nominal</span>
                    )}
                </div>

                {active.length > 0 && (
                    <ul className="incidents">
                        {active.map(i => (
                            <li key={i.id} className={i.severity}>
                                <span className={`badge ${i.severity}`}>{i.severity}</span>
                                <span className="incident-title">{i.title}</span>
                                <span className="incident-status">{i.status}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {/* Dashboard Customization Drawer */}
            <details className="customize">
                <summary>
                    <span className="customize-title">Customize dashboard</span>
                    <span className="customize-hint">Filter group, servers &amp; visible metrics</span>
                </summary>
                <div className="customize-body">
                    <div className="customize-row">
                        <span className="customize-label">Group</span>
                        <select value={view.group} onChange={e => save({ ...view, group: e.target.value })}>
                            <option value="">All groups</option>
                            {data.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                        </select>
                    </div>

                    <div className="customize-row">
                        <span className="customize-label">Servers</span>
                        <div className="chip-group">
                            {data.resources.map(r => (
                                <label key={r.id} className={`chip-toggle ${!view.hidden.includes(r.id) ? 'active' : ''}`}>
                                    <input
                                        type="checkbox"
                                        checked={!view.hidden.includes(r.id)}
                                        onChange={() => save({ ...view, hidden: flip(view.hidden, r.id) })}
                                    />
                                    <span>{r.name}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="customize-row">
                        <span className="customize-label">Metrics</span>
                        <div className="chip-group">
                            {['cpu', 'ram', 'swap', 'disk'].map(m => (
                                <label key={m} className={`chip-toggle ${view.metrics.includes(m) ? 'active' : ''}`}>
                                    <input
                                        type="checkbox"
                                        checked={view.metrics.includes(m)}
                                        onChange={() => save({ ...view, metrics: flip(view.metrics, m) })}
                                    />
                                    <span>{m.toUpperCase()}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                </div>
            </details>

            {/* Resource Cards Grid */}
            <div className="cards">
                {data.resources.map((r, n) => [r, n] as const).sort((a, b) => a[0].id - b[0].id).map(([r, n], idx) => {
                    const rChecks = data.checks.filter(c => (c.resourceId ?? c.resource_id) === r.id)
                    const hasDown = rChecks.some(c => data.metrics[n]['check.' + c.id + '.up'] === 0)
                    const hasUp = rChecks.some(c => data.metrics[n]['check.' + c.id + '.up'] === 1)
                    const cardHealth = hasDown ? 'DOWN' : hasUp ? 'UP' : 'UNKNOWN'

                    return (
                        <section
                            className={`card health-${cardHealth}`}
                            style={{ animationDelay: `${Math.min(idx * 45, 360)}ms` }}
                            key={r.id}
                            hidden={view.hidden.includes(r.id) || (view.group !== '' && String((r as { groupId?: number }).groupId) !== view.group)}
                        >
                            <div className="card-header">
                                <div className="card-title-wrap">
                                    <h3><Link to={"/resources/" + r.id}>{r.name}</Link></h3>
                                    <small className="card-address">{r.address}</small>
                                </div>
                                <span className={`badge ${cardHealth}`}>
                  <span className={`status-dot ${cardHealth}`} aria-hidden="true" />
                                    {cardHealth}
                </span>
                            </div>

                            <div className="card-metrics">
                                {view.metrics.map(name => {
                                    const val = data.metrics[n][name]
                                    const pct = val ?? 0
                                    const tone = val === undefined ? 'unknown' : pct >= 85 ? 'critical' : pct >= 70 ? 'warn' : 'ok'
                                    return (
                                        <div className={`gauge tone-${tone}`} key={name}>
                                            <div className="gauge-top">
                                                <span className="gauge-name">{name.toUpperCase()}</span>
                                                <span className="gauge-value">{val?.toFixed(1) ?? '-'}%</span>
                                            </div>
                                            <meter min={0} max={100} low={70} high={85} optimum={25} value={pct} />
                                        </div>
                                    )
                                })}
                            </div>

                            {rChecks.length > 0 && (
                                <ul className="checks">
                                    {rChecks.map(c => {
                                        const up = data.metrics[n]['check.' + c.id + '.up']
                                        const state = up === undefined ? 'UNKNOWN' : up === 1 ? 'UP' : 'DOWN'
                                        return (
                                            <li key={c.id} className={`check-row ${state}`}>
                        <span className="check-info">
                          <span className={`status-dot ${state}`} aria-hidden="true" />
                          <span className="check-type">{c.type}</span>
                          <span className="check-target">{c.target}</span>
                        </span>
                                                <span className={`badge ${state}`}>{state}</span>
                                            </li>
                                        )
                                    })}
                                </ul>
                            )}
                        </section>
                    )
                })}
            </div>
        </div>
    )
}
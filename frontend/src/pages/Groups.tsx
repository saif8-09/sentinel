import { useState, type FormEvent } from 'react'
import { api, type Resource } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Group = { id: number; name: string }
const load = async () => ({
    groups: await api<Group[]>('/groups'),
    resources: await api<(Resource & { groupId: number | null })[]>('/resources'),
})

export default function Groups() {
    const { data, error, refresh } = usePolling(load, 10000)
    const [name, setName] = useState('')
    const run = (p: Promise<unknown>) => p.then(refresh).catch((e: Error) => alert('Failed: ' + e.message))

    function add(e: FormEvent) {
        e.preventDefault()
        run(api('/groups', 'POST', { name }).then(() => setName('')))
    }

    if (!data) {
        return (
            <div className="overview-loading">
                {error ? <p className="error">Error {error}</p> : (
                    <>
                        <span className="spinner" aria-hidden="true" />
                        <span>Loading groups&hellip;</span>
                    </>
                )}
            </div>
        )
    }

    const assignedCount = data.resources.filter(r => r.groupId !== null).length
    const unassignedCount = data.resources.length - assignedCount

    return (
        <div className="groups">
            {error && <p className="error" role="alert">Refresh failed: {error}</p>}

            <section className="groups-hero">
                <div className="overview-title-block">
                    <div className="live-indicator">
                        <span className="pulse-dot UP" aria-hidden="true" />
                        <span>Organization &middot; Auto-refresh 10s</span>
                    </div>
                    <h1>Groups</h1>
                    <p className="overview-subtitle">
                        Organize monitored servers into logical groups for filtering and cleaner dashboard views.
                    </p>
                </div>

                <div className="kpi-grid">
                    <div className="kpi-card tone-accent">
                        <span className="kpi-label">Total Groups</span>
                        <div className="kpi-value-row">
                            <strong className="kpi-value">{data.groups.length}</strong>
                            <span className="kpi-meta">defined</span>
                        </div>
                    </div>

                    <div className="kpi-card tone-up">
                        <span className="kpi-label">Assigned Servers</span>
                        <div className="kpi-value-row">
                            <strong className="kpi-value">{assignedCount}</strong>
                            <span className="kpi-meta">of {data.resources.length}</span>
                        </div>
                    </div>

                    <div className={`kpi-card ${unassignedCount > 0 ? 'tone-warn' : 'tone-neutral'}`}>
                        <span className="kpi-label">Unassigned</span>
                        <div className="kpi-value-row">
                            <strong className="kpi-value">{unassignedCount}</strong>
                            <span className={`badge ${unassignedCount > 0 ? 'WARNING' : 'UP'}`}>
                {unassignedCount > 0 ? 'No group' : 'All set'}
              </span>
                        </div>
                    </div>
                </div>
            </section>

            <div className="groups-grid">
                {/* Groups List & Creator */}
                <section className="panel groups-panel">
                    <div className="details-section-head">
                        <h2>Manage Groups</h2>
                        <span className="kpi-meta">{data.groups.length} total</span>
                    </div>

                    <form className="groups-add-form" onSubmit={add}>
                        <input
                            required
                            placeholder="New group"
                            value={name}
                            onChange={e => setName(e.target.value)}
                        />
                        <button className="primary" type="submit">Add</button>
                    </form>

                    {data.groups.length === 0 ? (
                        <p className="details-empty">No groups yet. Create one above to get started.</p>
                    ) : (
                        <ul className="groups-list">
                            {data.groups.map(g => {
                                const count = data.resources.filter(r => r.groupId === g.id).length
                                return (
                                    <li key={g.id} className="group-item">
                                        <div className="group-item-info">
                                            <span className="group-name">{g.name}</span>
                                            <span className="group-count">{count} {count === 1 ? 'server' : 'servers'}</span>
                                        </div>
                                        <button
                                            className="danger"
                                            onClick={() => run(api('/groups/' + g.id, 'DELETE'))}
                                        >
                                            Delete
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </section>

                {/* Resource Assignment */}
                <section className="panel groups-panel">
                    <div className="details-section-head">
                        <h3>Assign resources</h3>
                        <span className="kpi-meta">{data.resources.length} servers</span>
                    </div>

                    <div className="assign-list">
                        {data.resources.map(r => (
                            <div key={r.id} className="assign-row">
                                <div className="assign-info">
                                    <span className="assign-name">{r.name}</span>
                                    <span className="assign-address mono">{r.address}</span>
                                </div>
                                <select
                                    aria-label={`Group for ${r.name}`}
                                    value={r.groupId ?? ''}
                                    onChange={e => run(api('/resources/' + r.id + '/group', 'PUT', { groupId: e.target.value ? Number(e.target.value) : null }))}
                                >
                                    <option value="">No group</option>
                                    {data.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                                </select>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </div>
    )
}
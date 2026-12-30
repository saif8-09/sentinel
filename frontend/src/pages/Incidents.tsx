import { Fragment, useState } from 'react'
import { api, type Incident, type Me } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Row = Incident & { root_incident_id: number | null; opened_at: string }
type Event = { time: string; type: string; message: string }
type Snap = { resource: string; metric: string; min: number; avg: number; max: number }

const load = () => api<Row[]>('/incidents')
const when = (t: string) => new Date(t).toLocaleString()

export default function Incidents({ me }: { me: Me }) {
  const { data, error, refresh } = usePolling(load)
  const [open, setOpen] = useState<{ id: number; events: Event[]; snap: Snap[] }>()
  const canAct = me.role !== 'ROLE_VIEWER'
  const fail = (e: Error) => alert('Failed: ' + e.message)
  const act = (id: number, action: 'ack' | 'close') =>
      api('/incidents/' + id + '/' + action, 'POST').then(refresh).catch(fail)

  function toggle(id: number) {
    if (open?.id === id) return setOpen(undefined)
    Promise.all([api<Event[]>('/incidents/' + id + '/events'), api<Snap[]>('/incidents/' + id + '/snapshot')])
        .then(([events, snap]) => setOpen({ id, events, snap })).catch(fail)
  }

  if (!data) {
    return (
        <div className="overview-loading">
          {error ? <p className="error">Error {error}</p> : (
              <>
                <span className="spinner" aria-hidden="true" />
                <span>Loading incidents&hellip;</span>
              </>
          )}
        </div>
    )
  }

  const sorted = [...data].sort((a, b) => b.id - a.id)
  const openCount = data.filter(i => i.status === 'OPEN').length
  const ackCount = data.filter(i => i.status === 'ACKNOWLEDGED' || i.status === 'ACK').length
  const closedCount = data.filter(i => i.status === 'CLOSED').length
  const critActive = data.filter(i => i.status !== 'CLOSED' && i.severity === 'CRITICAL').length

  return (
      <div className="incidents-page">
        {error && <p className="error" role="alert">Refresh failed: {error}</p>}

        <section className="incidents-hero">
          <div className="overview-title-block">
            <div className={`live-indicator ${critActive > 0 ? 'is-crit' : ''}`}>
              <span className={`pulse-dot ${critActive > 0 ? 'CRITICAL' : 'UP'}`} aria-hidden="true" />
              <span>{critActive > 0 ? `${critActive} Critical Active` : 'Incident Console'}</span>
            </div>
            <h1>Incidents</h1>
            <p className="overview-subtitle">
              Track, acknowledge, and investigate root-cause events with 5-minute black-box snapshots.
            </p>
          </div>

          <div className="kpi-grid">
            <div className={`kpi-card ${openCount > 0 ? 'tone-down' : 'tone-up'}`}>
              <span className="kpi-label">Open</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{openCount}</strong>
                <span className={`badge ${openCount > 0 ? 'CRITICAL' : 'UP'}`}>
                {openCount > 0 ? 'Needs triage' : 'Clear'}
              </span>
              </div>
            </div>

            <div className={`kpi-card ${ackCount > 0 ? 'tone-warn' : 'tone-neutral'}`}>
              <span className="kpi-label">Acknowledged</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{ackCount}</strong>
                <span className="kpi-meta">in progress</span>
              </div>
            </div>

            <div className="kpi-card tone-up">
              <span className="kpi-label">Closed</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{closedCount}</strong>
                <span className="kpi-meta">resolved</span>
              </div>
            </div>

            <div className="kpi-card tone-accent">
              <span className="kpi-label">Total Logged</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{data.length}</strong>
                <span className="kpi-meta">records</span>
              </div>
            </div>
          </div>
        </section>

        <div className="incidents-table-wrap">
          <table className="incidents-table">
            <thead>
            <tr>
              <th>#</th>
              <th>Opened</th>
              <th>Severity</th>
              <th>Title</th>
              <th>Status</th>
              <th>Root cause</th>
              <th className="col-actions">Actions</th>
            </tr>
            </thead>
            <tbody>
            {sorted.map(i => {
              const isOpen = open?.id === i.id
              const statusTone = i.status === 'CLOSED' ? 'UP' : i.status === 'OPEN' ? 'DOWN' : 'WARNING'
              return (
                  <Fragment key={i.id}>
                    <tr className={`incident-row ${isOpen ? 'is-expanded' : ''} status-${i.status.toLowerCase()}`}>
                      <td className="mono inc-id">#{i.id}</td>
                      <td className="mono inc-time">{when(i.opened_at)}</td>
                      <td>
                      <span className={`badge ${i.severity}`}>
                        <span className={`status-dot ${i.severity}`} aria-hidden="true" />
                        {i.severity}
                      </span>
                      </td>
                      <td className="inc-title">{i.title}</td>
                      <td>
                        <span className={`badge ${statusTone}`}>{i.status}</span>
                      </td>
                      <td>
                        {i.root_incident_id ? (
                            <span className="root-cause-pill">Caused by #{i.root_incident_id}</span>
                        ) : (
                            <span className="muted-dash">&mdash;</span>
                        )}
                      </td>
                      <td className="col-actions">
                        <div className="action-group">
                          <button
                              className={isOpen ? 'btn-active' : ''}
                              onClick={() => toggle(i.id)}
                          >
                            {isOpen ? 'Hide' : 'Details'}
                          </button>
                          {canAct && i.status === 'OPEN' && (
                              <button className="btn-ack" onClick={() => act(i.id, 'ack')}>
                                Acknowledge
                              </button>
                          )}
                          {canAct && i.status !== 'CLOSED' && (
                              <button className="danger" onClick={() => act(i.id, 'close')}>
                                Close
                              </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {isOpen && (
                        <tr className="details">
                          <td colSpan={7}>
                            <div className="details-drawer">
                              <div className="details-section">
                                <div className="details-section-head">
                                  <h4>History</h4>
                                  <span className="kpi-meta">{open.events.length} events</span>
                                </div>
                                {open.events.length === 0 ? (
                                    <p className="details-empty">No history events recorded.</p>
                                ) : (
                                    <ul className="timeline">
                                      {open.events.map((e, n) => (
                                          <li key={n} className="timeline-item">
                                            <span className="timeline-dot" aria-hidden="true" />
                                            <div className="timeline-content">
                                              <div className="timeline-meta">
                                                <span className="timeline-type">{e.type}</span>
                                                <span className="mono timeline-time">{when(e.time)}</span>
                                              </div>
                                              <p className="timeline-message">{e.message}</p>
                                            </div>
                                          </li>
                                      ))}
                                    </ul>
                                )}
                              </div>

                              <div className="details-section">
                                <div className="details-section-head">
                                  <h4>Black box (5 minutes before the incident)</h4>
                                  <span className="kpi-meta">{open.snap.length} metrics</span>
                                </div>
                                {open.snap.length === 0 ? (
                                    <p className="details-empty">No snapshot.</p>
                                ) : (
                                    <div className="snap-table-wrap">
                                      <table className="snap-table">
                                        <thead>
                                        <tr>
                                          <th>Server</th>
                                          <th>Metric</th>
                                          <th>Min</th>
                                          <th>Avg</th>
                                          <th>Max</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {open.snap.map(s => (
                                            <tr key={s.resource + s.metric}>
                                              <td className="snap-server">{s.resource}</td>
                                              <td className="mono snap-metric">{s.metric}</td>
                                              <td className="mono">{s.min}</td>
                                              <td className="mono snap-avg">{s.avg}</td>
                                              <td className="mono snap-max">{s.max}</td>
                                            </tr>
                                        ))}
                                        </tbody>
                                      </table>
                                    </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                    )}
                  </Fragment>
              )
            })}
            </tbody>
          </table>
        </div>
      </div>
  )
}
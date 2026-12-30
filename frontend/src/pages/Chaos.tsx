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

  if (!data) {
    return (
        <div className="overview-loading">
          {error ? <p className="error">Error {error}</p> : (
              <>
                <span className="spinner" aria-hidden="true" />
                <span>Loading chaos scenarios&hellip;</span>
              </>
          )}
        </div>
    )
  }

  const hit = last && data.incidents.find(i =>
      i.resource_name === last.server &&
      i.title.startsWith(last.label.includes('CPU') ? 'CPU overload' : last.label.includes('nginx') ? 'Web service down' : last.label.includes('demo-api') ? 'API down' : 'Database down') &&
      Date.parse(i.opened_at) >= last.at - 2000
  )

  const activeIncidents = data.incidents.filter(i => i.status !== 'CLOSED').length
  const restorableCount = data.scenarios.filter(s => s.restorable).length

  return (
      <div className="chaos">
        {error && <p className="error" role="alert">Refresh failed: {error}</p>}

        <section className="chaos-hero">
          <div className="overview-title-block">
            <div className="live-indicator is-warn">
              <span className="pulse-dot WARNING" aria-hidden="true" />
              <span>Chaos Lab &middot; Live 2s Polling</span>
            </div>
            <h1>Chaos Lab</h1>
            <p className="overview-subtitle">
              Break something on purpose and watch Sentinel detect it.
            </p>
          </div>

          <div className="kpi-grid">
            <div className="kpi-card tone-warn">
              <span className="kpi-label">Available Scenarios</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{data.scenarios.length}</strong>
                <span className="kpi-meta">{restorableCount} restorable</span>
              </div>
            </div>

            <div className={`kpi-card ${activeIncidents > 0 ? 'tone-down' : 'tone-up'}`}>
              <span className="kpi-label">Active Incidents</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">{activeIncidents}</strong>
                <span className={`badge ${activeIncidents > 0 ? 'CRITICAL' : 'UP'}`}>
                {activeIncidents > 0 ? 'Triggered' : 'Clear'}
              </span>
              </div>
            </div>

            <div className={`kpi-card ${hit ? 'tone-up' : last ? 'tone-warn' : 'tone-accent'}`}>
              <span className="kpi-label">Last Detection</span>
              <div className="kpi-value-row">
                <strong className="kpi-value">
                  {hit
                      ? `${Math.max(0, Math.round((Date.parse(hit.opened_at) - last!.at) / 1000))}s`
                      : last ? '...' : '--'}
                </strong>
                <span className={`badge ${hit ? 'UP' : last ? 'WARNING' : 'UNKNOWN'}`}>
                {hit ? 'Detected' : last ? 'Waiting' : 'Idle'}
              </span>
              </div>
            </div>
          </div>
        </section>

        {last && (
            <section className={`detection ${hit ? 'is-detected' : 'is-waiting'}`} role="status" aria-live="polite">
              <div className="detection-left">
                <span className={`pulse-dot ${hit ? 'UP' : 'WARNING'}`} aria-hidden="true" />
                <div className="detection-copy">
                  <span className="detection-label">{last.label}</span>
                  <p className="detection-text">
                    {hit
                        ? `detected in ${Math.max(0, Math.round((Date.parse(hit.opened_at) - last.at) / 1000))} s (${hit.title})`
                        : 'waiting for detection...'}
                  </p>
                </div>
              </div>
              <span className={`badge ${hit ? 'UP' : 'WARNING'}`}>
            {hit ? 'Detection Confirmed' : 'Monitoring'}
          </span>
            </section>
        )}

        <div className="chaos-grid">
          {data.scenarios.map((s, idx) => (
              <section
                  className="scenario"
                  key={s.id}
                  style={{ animationDelay: `${Math.min(idx * 55, 330)}ms` }}
              >
                <div className="scenario-top">
                  <span className="scenario-server mono">{s.server}</span>
                  <span className={`badge ${s.restorable ? 'UP' : 'UNKNOWN'}`}>
                {s.restorable ? 'Restorable' : 'One-shot'}
              </span>
                </div>

                <h3 className="scenario-label">{s.label}</h3>

                <div className="scenario-actions">
                  <button className="danger scenario-break" onClick={() => run(s, 'break')}>
                    Break
                  </button>
                  {s.restorable && (
                      <button className="btn-restore" onClick={() => run(s, 'restore')}>
                        Restore
                      </button>
                  )}
                </div>
              </section>
          ))}
        </div>
      </div>
  )
}
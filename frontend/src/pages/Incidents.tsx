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

  if (!data) return <p>{error ? 'Error ' + error : 'Loading...'}</p>
  return (
    <main className="incidents-page">
      <h2>Incidents</h2>
      <table>
        <thead><tr><th>#</th><th>Opened</th><th>Severity</th><th>Title</th><th>Status</th><th>Root cause</th><th>Actions</th></tr></thead>
        <tbody>
          {[...data].sort((a, b) => b.id - a.id).map(i => (
            <Fragment key={i.id}>
              <tr>
                <td>{i.id}</td>
                <td>{when(i.opened_at)}</td>
                <td className={i.severity}>{i.severity}</td>
                <td>{i.title}</td>
                <td>{i.status}</td>
                <td>{i.root_incident_id ? 'Caused by #' + i.root_incident_id : ''}</td>
                <td>
                  <button onClick={() => toggle(i.id)}>{open?.id === i.id ? 'Hide' : 'Details'}</button>
                  {canAct && i.status === 'OPEN' && <button onClick={() => act(i.id, 'ack')}>Acknowledge</button>}
                  {canAct && i.status !== 'CLOSED' && <button onClick={() => act(i.id, 'close')}>Close</button>}
                </td>
              </tr>
              {open?.id === i.id && (
                <tr className="details">
                  <td colSpan={7}>
                    <h4>History</h4>
                    <ul>{open.events.map((e, n) => <li key={n}>{when(e.time)} - {e.type}: {e.message}</li>)}</ul>
                    <h4>Black box (5 minutes before the incident)</h4>
                    {open.snap.length === 0 ? <p>No snapshot.</p> : (
                      <table>
                        <thead><tr><th>Server</th><th>Metric</th><th>Min</th><th>Avg</th><th>Max</th></tr></thead>
                        <tbody>{open.snap.map(s => (
                          <tr key={s.resource + s.metric}><td>{s.resource}</td><td>{s.metric}</td><td>{s.min}</td><td>{s.avg}</td><td>{s.max}</td></tr>
                        ))}</tbody>
                      </table>
                    )}
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </main>
  )
}

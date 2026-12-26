import { api, type Incident, type Me } from '../api/client'
import { usePolling } from '../hooks/usePolling'

const load = () => api<Incident[]>('/incidents')

export default function Incidents({ me }: { me: Me }) {
  const { data, error, refresh } = usePolling(load)
  const canAct = me.role !== 'ROLE_VIEWER'
  const act = (id: number, action: 'ack' | 'close') =>
    api('/incidents/' + id + '/' + action, 'POST').then(refresh).catch((e: Error) => alert('Failed: ' + e.message))

  if (!data) return <p>{error ? 'Error ' + error : 'Loading...'}</p>
  return (
    <main className="incidents-page">
      <h2>Incidents</h2>
      <table>
        <thead><tr><th>#</th><th>Severity</th><th>Title</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {[...data].sort((a, b) => b.id - a.id).map(i => (
            <tr key={i.id}>
              <td>{i.id}</td>
              <td className={i.severity}>{i.severity}</td>
              <td>{i.title}</td>
              <td>{i.status}</td>
              <td>
                {canAct && i.status === 'OPEN' && <button onClick={() => act(i.id, 'ack')}>Acknowledge</button>}
                {canAct && i.status !== 'CLOSED' && <button onClick={() => act(i.id, 'close')}>Close</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}

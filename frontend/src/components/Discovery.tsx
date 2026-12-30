import { useState } from 'react'
import { api } from '../api/client'

type Host = { address: string; ports: number[]; knownAs: string | null }

export default function Discovery() {
  const [hosts, setHosts] = useState<Host[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function scan() {
    setBusy(true)
    setError('')
    try {
      setHosts(await api<Host[]>('/discovery', 'POST'))
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  async function add(address: string) {
    const name = 'host-' + address.split('.').pop()
    try {
      await api('/resources', 'POST', { name, type: 'SERVER', address })
      setHosts(list => list?.map(h => h.address === address ? { ...h, knownAs: name } : h))
    } catch (e) {
      setError(String(e))
    }
  }

  return (
      <section className="chart">
        <div className="chart-header">
          <h3>Network discovery</h3>
          <button type="button" className="primary" onClick={scan} disabled={busy}>
            {busy ? 'Scanning…' : 'Scan network'}
          </button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {hosts && (
            <table style={{ width: '100%', textAlign: 'left' }}>
              <thead>
              <tr><th>Address</th><th>Open ports</th><th>Resource</th></tr>
              </thead>
              <tbody>
              {hosts.map(h => (
                  <tr key={h.address}>
                    <td className="mono">{h.address}</td>
                    <td className="mono">{h.ports.join(', ') || 'ping only'}</td>
                    <td>{h.knownAs ?? <button type="button" onClick={() => add(h.address)}>Add</button>}</td>
                  </tr>
              ))}
              </tbody>
            </table>
        )}
      </section>
  )
}

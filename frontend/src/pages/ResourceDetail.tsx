import { useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import { usePolling } from '../hooks/usePolling'

const NAMES = ['cpu', 'ram', 'swap', 'disk', 'net_in_kbps', 'net_out_kbps', 'processes']
type Point = { t: number; v: number }
const time = (t: unknown) => new Date(Number(t)).toLocaleTimeString()

export default function ResourceDetail() {
  const { id } = useParams()
  const load = useCallback(
    () => Promise.all(NAMES.map(n => api<Point[]>('/metrics/' + id + '/history?name=' + n + '&minutes=60'))),
    [id])
  const { data, error } = usePolling(load, 10000)

  if (!data) return <p>{error ? 'Error ' + error : 'Loading...'}</p>
  return (
    <main className="detail">
      <h2>Resource {id} - last 60 minutes</h2>
      {NAMES.map((name, n) => (
        <section className="chart" key={name}>
          <h3>{name}</h3>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={data[n]}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="t" tickFormatter={time} />
              <YAxis />
              <Tooltip labelFormatter={time} />
              <Line dataKey="v" dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </section>
      ))}
    </main>
  )
}

import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import { usePolling } from '../hooks/usePolling'
import Containers from '../components/Containers'

const NAMES = ['cpu', 'ram', 'swap', 'disk', 'net_in_kbps', 'net_out_kbps', 'processes']
type Point = { t: number; v: number }
const time = (t: unknown) => new Date(Number(t)).toLocaleTimeString()

const META: Record<string, { label: string; unit: string; color: string }> = {
  cpu: { label: 'CPU Utilization', unit: '%', color: '#38bdf8' },
  ram: { label: 'Memory (RAM)', unit: '%', color: '#a78bfa' },
  swap: { label: 'Swap Usage', unit: '%', color: '#f59e0b' },
  disk: { label: 'Disk Utilization', unit: '%', color: '#22c55e' },
  net_in_kbps: { label: 'Network Inbound', unit: 'kbps', color: '#2dd4bf' },
  net_out_kbps: { label: 'Network Outbound', unit: 'kbps', color: '#fb7185' },
  processes: { label: 'Active Processes', unit: '', color: '#94a3b8' },
}

export default function ResourceDetail() {
  const { id } = useParams()
  const load = useCallback(
      () => Promise.all(NAMES.map(n => api<Point[]>('/metrics/' + id + '/history?name=' + n + '&minutes=60'))),
      [id])
  const { data, error } = usePolling(load, 10000)

  if (!data) {
    return (
        <div className="overview-loading">
          {error ? <p className="error">Error {error}</p> : (
              <>
                <span className="spinner" aria-hidden="true" />
                <span>Loading resource metrics&hellip;</span>
              </>
          )}
        </div>
    )
  }

  return (
      <div className="detail">
        {error && <p className="error" role="alert">Refresh failed: {error}</p>}

        <section className="detail-hero">
          <div className="detail-hero-top">
            <Link to="/" className="detail-back">&larr; Back to Overview</Link>
            <div className="live-indicator">
              <span className="pulse-dot UP" aria-hidden="true" />
              <span>Last 60 minutes &middot; Auto-refresh 10s</span>
            </div>
          </div>
          <h1>Resource {id} &mdash; Telemetry History</h1>
          <p className="overview-subtitle">
            Time-series performance graphs across compute, memory, storage, network, and process metrics.
          </p>
        </section>

        <Containers id={id!} />

        <div className="charts-grid">
          {NAMES.map((name, n) => {
            const series = data[n]
            const meta = META[name] ?? { label: name, unit: '', color: '#38bdf8' }
            const values = series.map(p => p.v)
            const latest = values.length ? values[values.length - 1] : undefined
            const max = values.length ? Math.max(...values) : undefined
            const min = values.length ? Math.min(...values) : undefined
            const fmt = (v: number | undefined) => v === undefined ? '-' : `${v.toFixed(meta.unit === '%' ? 1 : 0)}${meta.unit ? ` ${meta.unit}` : ''}`

            return (
                <section
                    className="chart"
                    key={name}
                    style={{
                      animationDelay: `${Math.min(n * 50, 350)}ms`,
                      ['--chart-accent' as string]: meta.color,
                    }}
                >
                  <div className="chart-header">
                    <div className="chart-title-group">
                      <h3>{meta.label}</h3>
                      <span className="chart-key mono">{name}</span>
                    </div>
                    <div className="chart-stats">
                      <div className="chart-stat">
                        <span className="chart-stat-label">Latest</span>
                        <span className="chart-stat-value" style={{ color: meta.color }}>{fmt(latest)}</span>
                      </div>
                      <div className="chart-stat">
                        <span className="chart-stat-label">Min</span>
                        <span className="chart-stat-value">{fmt(min)}</span>
                      </div>
                      <div className="chart-stat">
                        <span className="chart-stat-label">Max</span>
                        <span className="chart-stat-value">{fmt(max)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="chart-body">
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={series} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.14)" vertical={false} />
                        <XAxis
                            dataKey="t"
                            tickFormatter={time}
                            stroke="#64748b"
                            tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                            tickLine={false}
                            axisLine={{ stroke: 'rgba(148, 163, 184, 0.2)' }}
                        />
                        <YAxis
                            stroke="#64748b"
                            tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                            tickLine={false}
                            axisLine={false}
                        />
                        <Tooltip
                            labelFormatter={time}
                            contentStyle={{
                              backgroundColor: 'rgba(15, 23, 42, 0.96)',
                              border: '1px solid #334155',
                              borderRadius: '10px',
                              boxShadow: '0 12px 28px rgba(0, 0, 0, 0.45)',
                              color: '#f8fafc',
                              fontFamily: 'ui-monospace, monospace',
                              fontSize: '0.82rem',
                            }}
                            labelStyle={{ color: '#94a3b8', marginBottom: '4px' }}
                            itemStyle={{ color: meta.color, fontWeight: 600 }}
                        />
                        <Line
                            dataKey="v"
                            stroke={meta.color}
                            strokeWidth={2.25}
                            dot={false}
                            activeDot={{ r: 5, fill: meta.color, stroke: '#0b0f17', strokeWidth: 2 }}
                            isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </section>
            )
          })}
        </div>
      </div>
  )
}
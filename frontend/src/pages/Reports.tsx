import { useCallback, useState } from 'react'
import { api } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Row = Record<string, string | number | null>

const WINDOW_LABELS: Record<number, string> = {
    1: 'Last hour',
    24: 'Last 24 hours',
    168: 'Last 7 days',
    720: 'Last 30 days',
}

export default function Reports() {
    const [hours, setHours] = useState(24)
    const load = useCallback(() => api<Row[]>('/reports?hours=' + hours), [hours])
    const { data, error } = usePolling(load, 30000)
    const columns = data?.[0] ? Object.keys(data[0]) : []

    function exportCsv() {
        const lines = [columns.join(','), ...(data ?? []).map(r => columns.map(c => r[c] ?? '').join(','))]
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
        a.download = 'sentinel-report-' + hours + 'h.csv'
        a.click()
    }

    return (
        <div className="reports">
            <section className="reports-hero">
                <div className="overview-title-block">
                    <div className="live-indicator">
                        <span className="pulse-dot UP" aria-hidden="true" />
                        <span>{WINDOW_LABELS[hours] ?? `${hours}h window`} &middot; Auto-refresh 30s</span>
                    </div>
                    <h1>Reports</h1>
                    <p className="overview-subtitle">
                        Aggregated uptime and performance summaries across monitored resources, ready for CSV export.
                    </p>
                </div>

                <div className="reports-toolbar">
                    <div className="reports-control">
                        <label htmlFor="report-hours">Time window</label>
                        <select id="report-hours" value={hours} onChange={e => setHours(Number(e.target.value))}>
                            <option value={1}>Last hour</option>
                            <option value={24}>Last 24 hours</option>
                            <option value={168}>Last 7 days</option>
                            <option value={720}>Last 30 days</option>
                        </select>
                    </div>

                    <div className="reports-meta">
                        <span className="kpi-meta">{data ? `${data.length} resources` : 'Loading...'}</span>
                        <button className="primary" onClick={exportCsv} disabled={!data}>
                            Export CSV
                        </button>
                    </div>
                </div>
            </section>

            {error && <p className="error" role="alert">Error {error}</p>}

            {!data && !error ? (
                <div className="overview-loading">
                    <span className="spinner" aria-hidden="true" />
                    <span>Generating report&hellip;</span>
                </div>
            ) : data && data.length === 0 ? (
                <div className="panel reports-empty">
                    <p className="details-empty">No report data available for this time window.</p>
                </div>
            ) : (
                <div className="reports-table-wrap">
                    <table className="reports-table">
                        <thead>
                        <tr>
                            {columns.map(c => (
                                <th key={c}>{c.replace(/_/g, ' ')}</th>
                            ))}
                        </tr>
                        </thead>
                        <tbody>
                        {data?.map(r => (
                            <tr key={String(r.resource)} className="reports-row">
                                {columns.map(c => {
                                    const val = r[c]
                                    const isFirst = c === 'resource' || c === columns[0]
                                    return (
                                        <td key={c} className={isFirst ? 'reports-resource' : 'mono'}>
                                            {val ?? '-'}
                                        </td>
                                    )
                                })}
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { usePolling } from '../hooks/usePolling'
import Discovery from '../components/Discovery'

type Row = Record<string, unknown> & { id: number }

type Field = {
  name: string
  options?: string[]
  kind?: 'number' | 'password'
  step?: string
}

type SectionConfig = {
  title: string
  path: string
  editable?: boolean
  fields: Field[]
}

const SECTIONS: SectionConfig[] = [
  {
    title: 'Resources',
    path: '/resources',
    editable: true,
    fields: [
      { name: 'name' },
      { name: 'type', options: ['SERVER', 'SERVICE'] },
      { name: 'address' },
    ],
  },
  {
    title: 'Checks',
    path: '/checks',
    fields: [
      { name: 'resourceId', kind: 'number', step: '1' },
      { name: 'type', options: ['HTTP', 'TCP', 'PING'] },
      { name: 'target' },
      { name: 'intervalSeconds', kind: 'number', step: '1' },
    ],
  },
  {
    title: 'Rules',
    path: '/rules',
    fields: [
      { name: 'name' },
      { name: 'resourceId', kind: 'number', step: '1' },
      { name: 'metric' },
      { name: 'operator', options: ['>', '>=', '<', '<=', '=='] },
      { name: 'threshold', kind: 'number', step: 'any' },
      { name: 'durationSeconds', kind: 'number', step: '1' },
      { name: 'severity', options: ['INFO', 'WARNING', 'CRITICAL'] },
    ],
  },
  {
    title: 'Users',
    path: '/users',
    fields: [
      { name: 'username' },
      { name: 'password', kind: 'password' },
      { name: 'role', options: ['VIEWER', 'OPERATOR', 'ADMIN'] },
    ],
  },
]

const BADGE_CLASS: Record<string, string> = {
  CRITICAL: 'CRITICAL',
  WARNING: 'WARNING',
  INFO: 'UNKNOWN',
  ADMIN: 'CRITICAL',
  OPERATOR: 'WARNING',
  VIEWER: 'UP',
  ROLE_ADMIN: 'CRITICAL',
  ROLE_OPERATOR: 'WARNING',
  ROLE_VIEWER: 'UP',
}

const FIELD_LABELS: Record<string, string> = {
  resourceId: 'Resource ID',
  intervalSeconds: 'Interval (s)',
  durationSeconds: 'Duration (s)',
}

const MONO_FIELDS = new Set([
  'address',
  'target',
  'metric',
  'operator',
  'resourceId',
  'intervalSeconds',
  'durationSeconds',
  'threshold',
])

function formatLabel(name: string): string {
  return FIELD_LABELS[name] ?? name.charAt(0).toUpperCase() + name.slice(1)
}

function sectionId(title: string): string {
  return `manage-${title.toLowerCase().replace(/\s+/g, '-')}`
}

function initialForm(fields: Field[]): Record<string, string> {
  const form: Record<string, string> = {}
  for (const f of fields) {
    form[f.name] = f.options ? f.options[0] : ''
  }
  return form
}

function renderCell(field: Field, value: unknown) {
  if (value === null || value === undefined || value === '') {
    return <span className="muted-dash">—</span>
  }

  const text = String(value)
  const badgeTone = BADGE_CLASS[text]
  if (badgeTone) {
    return <span className={`badge ${badgeTone}`}>{text}</span>
  }

  if (field.name === 'name' || field.name === 'username') {
    return <span className="manage-primary-cell">{text}</span>
  }

  if (MONO_FIELDS.has(field.name)) {
    return <span className="mono">{text}</span>
  }

  return text
}

function CrudSection({ section }: { section: SectionConfig }) {
  const [rows, setRows] = useState<Row[]>([])
  const [form, setForm] = useState<Record<string, string>>(() => initialForm(section.fields))
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [error, setError] = useState('')

  const secId = sectionId(section.title)
  const tableFields = section.fields.filter(f => f.kind !== 'password')

  const load = useCallback(
      () =>
          api<Row[]>(section.path)
              .then(data => {
                setRows(data)
                setError('')
              })
              .catch(err => {
                setError((err as Error).message || `Failed to load ${section.title.toLowerCase()}`)
              }),
      [section.path, section.title],
  )

  useEffect(() => {
    void load()
  }, [load])

  usePolling(load, 10000)

  function reset() {
    setEditingId(null)
    setForm(initialForm(section.fields))
    setError('')
  }

  function startEdit(row: Row) {
    const next: Record<string, string> = {}
    for (const f of section.fields) {
      const val = row[f.name]
      if (f.kind === 'password') {
        next[f.name] = ''
      } else if (val !== null && val !== undefined) {
        next[f.name] = String(val)
      } else {
        next[f.name] = f.options ? f.options[0] : ''
      }
    }
    setEditingId(row.id)
    setForm(next)
    setError('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (submitting) return

    const body: Record<string, string | number> = {}
    for (const f of section.fields) {
      const raw = form[f.name] ?? ''

      if (f.kind === 'password') {
        if (!raw) {
          if (editingId !== null) continue
          setError(`${formatLabel(f.name)} is required`)
          return
        }
        body[f.name] = raw
        continue
      }

      const trimmed = raw.trim()
      if (!trimmed) {
        setError(`${formatLabel(f.name)} is required`)
        return
      }

      if (f.kind === 'number') {
        const parsed = Number(trimmed)
        if (!Number.isFinite(parsed)) {
          setError(`${formatLabel(f.name)} must be a valid number`)
          return
        }
        body[f.name] = parsed
      } else {
        body[f.name] = trimmed
      }
    }

    setSubmitting(true)
    setError('')
    try {
      if (editingId !== null) {
        await api(`${section.path}/${editingId}`, 'PUT', body)
      } else {
        await api(section.path, 'POST', body)
      }
      setEditingId(null)
      setForm(initialForm(section.fields))
      await load()
    } catch (err) {
      setError((err as Error).message || 'Save failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function remove(id: number) {
    if (deletingId !== null) return
    if (!window.confirm(`Delete #${id} from ${section.title}?`)) return

    setDeletingId(id)
    setError('')
    try {
      await api(`${section.path}/${id}`, 'DELETE')
      if (editingId === id) {
        setEditingId(null)
        setForm(initialForm(section.fields))
      }
      await load()
    } catch (err) {
      setError((err as Error).message || 'Delete failed')
    } finally {
      setDeletingId(null)
    }
  }

  return (
      <section
          id={secId}
          className={editingId !== null ? 'manage-section is-editing' : 'manage-section'}
      >
        <div className="manage-section-head">
          <div className="manage-section-title">
            <h2>{section.title}</h2>
            <span className="badge UNKNOWN">{rows.length}</span>
          </div>
          {editingId !== null && (
              <span className="badge WARNING">Editing #{editingId}</span>
          )}
        </div>

        {error && (
            <p className="error" role="alert">
              {error}
            </p>
        )}

        <div className="manage-table-wrap">
          <table className="manage-table">
            <thead>
            <tr>
              <th>ID</th>
              {tableFields.map(f => (
                  <th key={f.name}>{formatLabel(f.name)}</th>
              ))}
              <th className="col-actions">Actions</th>
            </tr>
            </thead>
            <tbody>
            {rows.length === 0 ? (
                <tr>
                  <td colSpan={tableFields.length + 2} className="details-empty">
                    No {section.title.toLowerCase()} configured yet.
                  </td>
                </tr>
            ) : (
                rows.map(row => (
                    <tr
                        key={row.id}
                        className={editingId === row.id ? 'is-editing-row' : undefined}
                    >
                      <td className="mono inc-id">#{row.id}</td>
                      {tableFields.map(f => (
                          <td key={f.name}>{renderCell(f, row[f.name])}</td>
                      ))}
                      <td className="col-actions">
                        <div className="action-group">
                          {section.editable && (
                              <button
                                  type="button"
                                  className="btn-ack"
                                  onClick={() => startEdit(row)}
                                  disabled={deletingId === row.id}
                              >
                                Edit
                              </button>
                          )}
                          <button
                              type="button"
                              className="danger"
                              onClick={() => void remove(row.id)}
                              disabled={deletingId === row.id}
                          >
                            {deletingId === row.id ? 'Removing...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                ))
            )}
            </tbody>
          </table>
        </div>

        <form className="manage-form" onSubmit={e => void submit(e)}>
          <div className="manage-form-grid">
            {section.fields.map(f => {
              const inputId = `${secId}-${f.name}`
              return (
                  <div key={f.name} className="manage-field">
                    <label htmlFor={inputId} className="manage-field-label">
                      {formatLabel(f.name)}
                    </label>
                    {f.options ? (
                        <select
                            id={inputId}
                            value={form[f.name] ?? f.options[0]}
                            onChange={e =>
                                setForm(prev => ({ ...prev, [f.name]: e.target.value }))
                            }
                            disabled={submitting}
                        >
                          {f.options.map(opt => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                          ))}
                        </select>
                    ) : (
                        <input
                            id={inputId}
                            type={f.kind ?? 'text'}
                            step={f.step}
                            placeholder={formatLabel(f.name)}
                            value={form[f.name] ?? ''}
                            onChange={e =>
                                setForm(prev => ({ ...prev, [f.name]: e.target.value }))
                            }
                            disabled={submitting}
                        />
                    )}
                  </div>
              )
            })}
          </div>

          <div className="manage-form-actions">
            <button type="submit" className="primary" disabled={submitting}>
              {submitting
                  ? 'Saving...'
                  : editingId !== null
                      ? `Save #${editingId}`
                      : `Add ${section.title.replace(/s$/, '')}`}
            </button>
            {editingId !== null && (
                <button type="button" onClick={reset} disabled={submitting}>
                  Cancel
                </button>
            )}
          </div>
        </form>
      </section>
  )
}

export default function Manage() {
  // check types come from the backend, so a new one appears here by itself
  const [types, setTypes] = useState<string[]>([])
  useEffect(() => {
    api<string[]>('/check-types').then(setTypes).catch(() => {})
  }, [])
  const sections = SECTIONS.map(s => s.path === '/checks' && types.length
      ? { ...s, fields: s.fields.map(f => f.name === 'type' ? { ...f, options: types } : f) }
      : s)

  return (
      <div className="manage">
        <section className="manage-hero">
          <div className="overview-title-block">
            <div className="live-indicator">
              <span className="pulse-dot" aria-hidden="true" />
              Admin Console
            </div>
            <h1>Manage</h1>
            <p className="overview-subtitle">
              Configure monitored resources, probe checks, alert rules, and console users.
            </p>
          </div>

          <nav className="manage-jump-nav" aria-label="Manage sections">
            {SECTIONS.map(section => (
                <a
                    key={section.path}
                    href={`#${sectionId(section.title)}`}
                    className="manage-jump-pill"
                >
                  {section.title}
                </a>
            ))}
          </nav>
        </section>

        <Discovery />

        {sections.map(section => (
            <CrudSection key={section.path} section={section} />
        ))}
      </div>
  )
}
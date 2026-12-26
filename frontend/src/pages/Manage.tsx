import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Row = Record<string, unknown> & { id: number }
type Field = { name: string; options?: string[]; kind?: 'number' | 'password' }

const SECTIONS: { title: string; path: string; editable?: boolean; fields: Field[] }[] = [
  { title: 'Resources', path: '/resources', editable: true, fields: [
    { name: 'name' }, { name: 'type', options: ['SERVER', 'SERVICE'] }, { name: 'address' }] },
  { title: 'Checks', path: '/checks', fields: [
    { name: 'resourceId', kind: 'number' }, { name: 'type', options: ['HTTP', 'TCP', 'PING'] },
    { name: 'target' }, { name: 'intervalSeconds', kind: 'number' }] },
  { title: 'Rules', path: '/rules', fields: [
    { name: 'name' }, { name: 'resourceId', kind: 'number' }, { name: 'metric' },
    { name: 'operator', options: ['>', '>=', '<', '<=', '=='] }, { name: 'threshold', kind: 'number' },
    { name: 'durationSeconds', kind: 'number' }, { name: 'severity', options: ['INFO', 'WARNING', 'CRITICAL'] }] },
  { title: 'Users', path: '/users', fields: [
    { name: 'username' }, { name: 'password', kind: 'password' },
    { name: 'role', options: ['VIEWER', 'OPERATOR', 'ADMIN'] }] },
]

function Section({ title, path, editable, fields }: (typeof SECTIONS)[number]) {
  const empty = () => Object.fromEntries(fields.map(f => [f.name, f.options?.[0] ?? '']))
  const [form, setForm] = useState<Record<string, string>>(empty)
  const [editId, setEditId] = useState<number>()
  const load = useCallback(() => api<Row[]>(path), [path])
  const { data, error, refresh } = usePolling(load, 10000)
  const fail = (e: Error) => alert(title + ' failed: ' + e.message)
  const reset = () => { setForm(empty()); setEditId(undefined) }

  function submit(e: FormEvent) {
    e.preventDefault()
    const body = Object.fromEntries(fields.map(f => [f.name, f.kind === 'number' ? Number(form[f.name]) : form[f.name]]))
    api(editId ? path + '/' + editId : path, editId ? 'PUT' : 'POST', body).then(() => { reset(); refresh() }).catch(fail)
  }

  function remove(id: number) {
    if (confirm('Delete #' + id + '?')) api(path + '/' + id, 'DELETE').then(refresh).catch(fail)
  }

  const columns = data?.[0] ? Object.keys(data[0]) : []
  return (
    <section className="manage-section">
      <h2>{title}</h2>
      {error && <p className="error">Error {error}</p>}
      <table>
        <thead><tr>{columns.map(c => <th key={c}>{c}</th>)}<th /></tr></thead>
        <tbody>
          {data?.map(row => (
            <tr key={row.id}>
              {columns.map(c => <td key={c}>{String(row[c] ?? '')}</td>)}
              <td>
                {editable && <button onClick={() => { setEditId(row.id); setForm(Object.fromEntries(fields.map(f => [f.name, String(row[f.name] ?? '')]))) }}>Edit</button>}
                <button onClick={() => remove(row.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form onSubmit={submit}>
        {fields.map(f => (
          <label key={f.name}>{f.name}
            {f.options
              ? <select value={form[f.name]} onChange={e => setForm({ ...form, [f.name]: e.target.value })}>{f.options.map(o => <option key={o}>{o}</option>)}</select>
              : <input required type={f.kind ?? 'text'} step="any" value={form[f.name]} onChange={e => setForm({ ...form, [f.name]: e.target.value })} />}
          </label>
        ))}
        <button type="submit">{editId ? 'Save #' + editId : 'Add'}</button>
        {editId && <button type="button" onClick={reset}>Cancel</button>}
      </form>
    </section>
  )
}

export default function Manage() {
  const [types, setTypes] = useState(['HTTP', 'TCP', 'PING'])
  useEffect(() => { api<string[]>('/check-types').then(setTypes).catch(() => {}) }, [])
  return (
    <main className="manage">
      {SECTIONS.map(s => <Section key={s.path} {...s}
        fields={s.path === '/checks' ? s.fields.map(f => f.name === 'type' ? { ...f, options: types } : f) : s.fields} />)}
    </main>
  )
}

import { useState, type FormEvent } from 'react'
import { api, type Resource } from '../api/client'
import { usePolling } from '../hooks/usePolling'

type Group = { id: number; name: string }
const load = async () => ({
  groups: await api<Group[]>('/groups'),
  resources: await api<(Resource & { groupId: number | null })[]>('/resources'),
})

export default function Groups() {
  const { data, error, refresh } = usePolling(load, 10000)
  const [name, setName] = useState('')
  const run = (p: Promise<unknown>) => p.then(refresh).catch((e: Error) => alert('Failed: ' + e.message))

  function add(e: FormEvent) {
    e.preventDefault()
    run(api('/groups', 'POST', { name }).then(() => setName('')))
  }

  if (!data) return <p>{error ? 'Error ' + error : 'Loading...'}</p>
  return (
    <main className="groups">
      <h2>Groups</h2>
      <ul>
        {data.groups.map(g => <li key={g.id}>{g.name} <button onClick={() => run(api('/groups/' + g.id, 'DELETE'))}>Delete</button></li>)}
      </ul>
      <form onSubmit={add}>
        <input required placeholder="New group" value={name} onChange={e => setName(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      <h3>Assign resources</h3>
      {data.resources.map(r => (
        <label key={r.id} style={{ display: 'block' }}>{r.name}
          <select value={r.groupId ?? ''} onChange={e => run(api('/resources/' + r.id + '/group', 'PUT', { groupId: e.target.value ? Number(e.target.value) : null }))}>
            <option value="">No group</option>
            {data.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      ))}
    </main>
  )
}

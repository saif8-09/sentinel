import { useState, type FormEvent } from 'react'
import { api, clearToken, setToken, type Me } from '../api/client'

export default function Login({ onLogin }: { onLogin: (me: Me) => void }) {
  const [user, setUser] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setToken(user, password)
    try {
      onLogin(await api<Me>('/me'))
    } catch (err) {
      clearToken()
      setError((err as Error).message === '401' ? 'Wrong username or password' : 'Server unreachable')
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1>Sentinel</h1>
      <input placeholder="Username" value={user} onChange={e => setUser(e.target.value)} />
      <input placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} />
      <button type="submit">Sign in</button>
      {error && <p className="error">{error}</p>}
    </form>
  )
}

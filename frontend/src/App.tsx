import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { api, clearToken, hasToken, type Me } from './api/client'
import Login from './pages/Login'
import Overview from './pages/Overview'

export default function App() {
  const [me, setMe] = useState<Me>()

  useEffect(() => {
    if (hasToken()) api<Me>('/me').then(setMe).catch(clearToken)
  }, [])

  if (!me) return <Login onLogin={setMe} />

  return (
    <BrowserRouter>
      <header className="topbar">
        <Link to="/">Sentinel</Link>
        <span>{me.username} ({me.role})</span>
        <button onClick={() => { clearToken(); setMe(undefined) }}>Sign out</button>
      </header>
      <Routes>
        <Route path="*" element={<Overview />} />
      </Routes>
    </BrowserRouter>
  )
}

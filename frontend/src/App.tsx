import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { api, clearToken, hasToken, type Me } from './api/client'
import Login from './pages/Login'
import Overview from './pages/Overview'
import Incidents from './pages/Incidents'
import DependencyMap from './pages/DependencyMap'
import Reports from './pages/Reports'
import Groups from './pages/Groups'
import Manage from './pages/Manage'
import ResourceDetail from './pages/ResourceDetail'
import Chaos from './pages/Chaos'

export default function App() {
  const [me, setMe] = useState<Me>()

  useEffect(() => {
    if (hasToken()) api<Me>('/me').then(setMe).catch(clearToken)
  }, [])

  if (!me) return <Login onLogin={setMe} />
  const admin = me.role === 'ROLE_ADMIN'

  return (
    <BrowserRouter>
      <header className="topbar">
        <Link to="/">Sentinel</Link>
        <Link to="/incidents">Incidents</Link>
        <Link to="/map">Map</Link>
        <Link to="/reports">Reports</Link>
        {admin && <Link to="/groups">Groups</Link>}
        {admin && <Link to="/manage">Manage</Link>}
        {admin && <Link to="/chaos">Chaos lab</Link>}
        <span>{me.username} ({me.role})</span>
        <button onClick={() => { clearToken(); setMe(undefined) }}>Sign out</button>
      </header>
      <Routes>
        <Route path="/incidents" element={<Incidents me={me} />} />
        <Route path="/map" element={<DependencyMap me={me} />} />
        <Route path="/reports" element={<Reports />} />
        {admin && <Route path="/groups" element={<Groups />} />}
        {admin && <Route path="/manage" element={<Manage />} />}
        {admin && <Route path="/chaos" element={<Chaos />} />}
        <Route path="/resources/:id" element={<ResourceDetail />} />
        <Route path="*" element={<Overview />} />
      </Routes>
    </BrowserRouter>
  )
}

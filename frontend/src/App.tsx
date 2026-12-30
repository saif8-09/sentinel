import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { BrowserRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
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

export type ThemeId = 'carbon' | 'orbital' | 'foundry'
type Density = 'standard' | 'wallboard'
type LinkState = 'active' | 'degraded' | 'offline'
type TimerMap = Map<number, number>
type NumberSet = Set<number>

interface IncidentSummary {
    id: number
    title: string
    status: string
    severity: string
    root_incident_id?: number | null
    opened_at?: string
}

interface ResourceSummary {
    id: number
    name: string
    address: string
    groupId?: number | null
}

interface AlertToast {
    id: number
    title: string
    severity: string
}

const THEMES: { id: ThemeId; label: string; desc: string }[] = [
    { id: 'carbon', label: 'Carbon', desc: 'Architectural matte obsidian' },
    { id: 'orbital', label: 'Orbital', desc: 'Deep-space blueprint NOC' },
    { id: 'foundry', label: 'Foundry', desc: 'Warm-obsidian amber console' },
]

function readStoredTheme(): ThemeId {
    try {
        const val = window.localStorage.getItem('sentinel:theme')
        if (val === 'carbon' || val === 'orbital' || val === 'foundry') return val
    } catch {
        // Ignore storage errors
    }
    return 'carbon'
}

function readStoredDensity(): Density {
    try {
        const val = window.localStorage.getItem('sentinel:density')
        if (val === 'standard' || val === 'wallboard') return val
    } catch {
        // Ignore storage errors
    }
    return 'standard'
}

function getRouteMeta(pathname: string): { title: string; section: string } {
    if (pathname.startsWith('/incidents')) return { title: 'Incidents', section: 'INCIDENT COMMAND' }
    if (pathname.startsWith('/map')) return { title: 'Dependency Map', section: 'TOPOLOGY SCOPE' }
    if (pathname.startsWith('/reports')) return { title: 'Reports', section: 'SLA & REPORTS' }
    if (pathname.startsWith('/groups')) return { title: 'Groups', section: 'CLUSTER GROUPS' }
    if (pathname.startsWith('/manage')) return { title: 'Manage', section: 'ADMIN CONSOLE' }
    if (pathname.startsWith('/chaos')) return { title: 'Chaos Lab', section: 'FAULT INJECTION' }
    if (pathname.startsWith('/resources/')) return { title: 'Resource Telemetry', section: 'NODE TELEMETRY' }
    return { title: 'Overview', section: 'FLEET OVERVIEW' }
}

function formatUtcTime(): string {
    const now = new Date()
    const hh = String(now.getUTCHours()).padStart(2, '0')
    const mm = String(now.getUTCMinutes()).padStart(2, '0')
    const ss = String(now.getUTCSeconds()).padStart(2, '0')
    return `${hh}:${mm}:${ss}`
}

function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false
    const tag = target.tagName
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

function TopbarClock() {
    const [time, setTime] = useState(formatUtcTime)

    useEffect(() => {
        const id = window.setInterval(() => setTime(formatUtcTime()), 1000)
        return () => window.clearInterval(id)
    }, [])

    return (
        <span className="topbar-clock mono" title="Coordinated Universal Time">
      <span className="clock-label">UTC</span>
            {time}
    </span>
    )
}

function SentinelCrest() {
    return (
        <svg className="brand-crest" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
                d="M12 2.5L20 6.5V12.5C20 17.2 16.5 20.6 12 22C7.5 20.6 4 17.2 4 12.5V6.5L12 2.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="3" fill="currentColor" />
            <path
                d="M8.2 12H9.5M14.5 12H15.8M12 8.2V9.5M12 14.5V15.8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
            />
        </svg>
    )
}

type IconName =
    | 'overview'
    | 'incidents'
    | 'map'
    | 'reports'
    | 'groups'
    | 'manage'
    | 'chaos'
    | 'logout'
    | 'search'
    | 'palette'
    | 'display'
    | 'server'

function NavIcon({ name }: { name: IconName }) {
    switch (name) {
        case 'overview':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
                </svg>
            )
        case 'incidents':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 3L21 19H3L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M12 10V14M12 16.8V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            )
        case 'map':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="5" r="2.5" stroke="currentColor" strokeWidth="2" />
                    <circle cx="5" cy="18" r="2.5" stroke="currentColor" strokeWidth="2" />
                    <circle cx="19" cy="18" r="2.5" stroke="currentColor" strokeWidth="2" />
                    <path d="M10.8 7.2L6.3 15.8M13.2 7.2L17.7 15.8M7.5 18H16.5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
            )
        case 'reports':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M4 19H20M7 16V11M12 16V6M17 16V13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            )
        case 'groups':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 3L20 7.5L12 12L4 7.5L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M4 12.5L12 17L20 12.5M4 16.5L12 21L20 16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            )
        case 'manage':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M4 7H14M18 7H20M4 12H8M12 12H20M4 17H14M18 17H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <circle cx="16" cy="7" r="2" stroke="currentColor" strokeWidth="2" />
                    <circle cx="10" cy="12" r="2" stroke="currentColor" strokeWidth="2" />
                    <circle cx="16" cy="17" r="2" stroke="currentColor" strokeWidth="2" />
                </svg>
            )
        case 'chaos':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M13 2L4 14H11L10 22L20 10H13L13 2Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                </svg>
            )
        case 'logout':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M10 4H6C4.9 4 4 4.9 4 6V18C4 19.1 4.9 20 6 20H10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M14 8L19 12L14 16M9 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            )
        case 'search':
            return (
                <svg className="palette-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                    <path d="M20 20L16.2 16.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            )
        case 'palette':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
                    <circle cx="9" cy="10" r="1.4" fill="currentColor" />
                    <circle cx="14.5" cy="9" r="1.4" fill="currentColor" />
                    <circle cx="15" cy="14" r="1.4" fill="currentColor" />
                </svg>
            )
        case 'display':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="2" />
                    <path d="M8 20H16M12 16V20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            )
        case 'server':
            return (
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.9" />
                    <rect x="3" y="14" width="18" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.9" />
                    <circle cx="7" cy="7" r="1" fill="currentColor" />
                    <circle cx="7" cy="17" r="1" fill="currentColor" />
                </svg>
            )
    }
}

function BootScreen() {
    return (
        <div className="boot-screen" role="status" aria-live="polite">
            <div className="boot-card">
                <div className="spinner" aria-hidden="true" />
                <div className="boot-title-row">
                    <SentinelCrest />
                    <span className="boot-brand">SENTINEL</span>
                </div>
                <p className="boot-status">Verifying command session...</p>
            </div>
        </div>
    )
}

interface PaletteItem {
    id: string
    group: 'Navigate' | 'Servers' | 'Theme' | 'Display' | 'Session'
    title: string
    sub?: string
    badge?: string
    badgeTone?: 'crit' | 'warn'
    shortcut?: string
    icon: IconName
    keywords: string
    run: () => void
}

function CommandPalette({
                            open,
                            onClose,
                            admin,
                            theme,
                            density,
                            resources,
                            activeIncidentCount,
                            hasCritUnacked,
                            onThemeChange,
                            onDensityToggle,
                            onSignOut,
                        }: {
    open: boolean
    onClose: () => void
    admin: boolean
    theme: ThemeId
    density: Density
    resources: ResourceSummary[]
    activeIncidentCount: number
    hasCritUnacked: boolean
    onThemeChange: (t: ThemeId) => void
    onDensityToggle: () => void
    onSignOut: () => void
}) {
    const navigate = useNavigate()
    const [query, setQuery] = useState('')
    const [selected, setSelected] = useState(0)
    const inputRef = useRef<HTMLInputElement>(null)
    const listRef = useRef<HTMLDivElement>(null)

    const allItems = useMemo<PaletteItem[]>(() => {
        const items: PaletteItem[] = [
            {
                id: 'nav-overview',
                group: 'Navigate',
                title: 'Overview',
                sub: 'Fleet cards & active alerts',
                shortcut: 'G O',
                icon: 'overview',
                keywords: 'home dashboard servers',
                run: () => navigate('/'),
            },
            {
                id: 'nav-incidents',
                group: 'Navigate',
                title: 'Incidents',
                sub: 'Triage, timeline & snapshots',
                badge: activeIncidentCount > 0 ? `${activeIncidentCount} ACTIVE` : undefined,
                badgeTone: hasCritUnacked ? 'crit' : 'warn',
                shortcut: 'G I',
                icon: 'incidents',
                keywords: 'alerts outage ack',
                run: () => navigate('/incidents'),
            },
            {
                id: 'nav-map',
                group: 'Navigate',
                title: 'Dependency Map',
                sub: 'Service topology scope',
                shortcut: 'G M',
                icon: 'map',
                keywords: 'graph nodes links',
                run: () => navigate('/map'),
            },
            {
                id: 'nav-reports',
                group: 'Navigate',
                title: 'Reports',
                sub: 'SLA metrics & uptime history',
                shortcut: 'G R',
                icon: 'reports',
                keywords: 'pdf export print sla',
                run: () => navigate('/reports'),
            },
        ]

        if (admin) {
            items.push(
                {
                    id: 'nav-groups',
                    group: 'Navigate',
                    title: 'Groups',
                    sub: 'Cluster assignments',
                    shortcut: 'G G',
                    icon: 'groups',
                    keywords: 'clusters tags organize',
                    run: () => navigate('/groups'),
                },
                {
                    id: 'nav-manage',
                    group: 'Navigate',
                    title: 'Manage',
                    sub: 'Resources, checks, rules & users',
                    shortcut: 'G A',
                    icon: 'manage',
                    keywords: 'admin crud config',
                    run: () => navigate('/manage'),
                },
                {
                    id: 'nav-chaos',
                    group: 'Navigate',
                    title: 'Chaos Lab',
                    sub: 'Inject controlled faults',
                    shortcut: 'G C',
                    icon: 'chaos',
                    keywords: 'fault stress test demo',
                    run: () => navigate('/chaos'),
                },
            )
        }

        for (const r of resources) {
            const name = r.name || `Resource #${r.id}`
            const address = r.address || ''
            items.push({
                id: `res-${r.id}`,
                group: 'Servers',
                title: name,
                sub: address,
                badge: `#${r.id}`,
                icon: 'server',
                keywords: `resource node server host telemetry ${name} ${address} ${r.id}`,
                run: () => navigate(`/resources/${r.id}`),
            })
        }

        for (const t of THEMES) {
            items.push({
                id: `theme-${t.id}`,
                group: 'Theme',
                title: `Theme: ${t.label}`,
                sub: t.desc,
                badge: theme === t.id ? 'ACTIVE' : undefined,
                icon: 'palette',
                keywords: `skin color style ${t.id} ${t.label}`,
                run: () => onThemeChange(t.id),
            })
        }

        items.push(
            {
                id: 'display-density',
                group: 'Display',
                title: density === 'wallboard' ? 'Exit Wallboard Mode' : 'Enable Wallboard Mode',
                sub: 'Oversized KPIs & wide TV layout',
                badge: density === 'wallboard' ? 'ON' : 'OFF',
                icon: 'display',
                keywords: 'kiosk tv projector big zoom density',
                run: onDensityToggle,
            },
            {
                id: 'session-logout',
                group: 'Session',
                title: 'Sign out',
                sub: 'Clear operator token',
                icon: 'logout',
                keywords: 'logout exit lock',
                run: onSignOut,
            },
        )
        return items
    }, [
        activeIncidentCount,
        admin,
        density,
        hasCritUnacked,
        navigate,
        onDensityToggle,
        onSignOut,
        onThemeChange,
        resources,
        theme,
    ])

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase()
        if (!q) {
            let shownServers = 0
            return allItems.filter(item => {
                if (item.group !== 'Servers') return true
                shownServers += 1
                return shownServers <= 6
            })
        }
        return allItems.filter(item =>
            `${item.title} ${item.sub ?? ''} ${item.group} ${item.keywords}`.toLowerCase().includes(q),
        )
    }, [allItems, query])

    useEffect(() => {
        if (!open) return
        setQuery('')
        setSelected(0)
        const id = window.setTimeout(() => inputRef.current?.focus(), 0)
        return () => window.clearTimeout(id)
    }, [open])

    useEffect(() => {
        setSelected(0)
    }, [query])

    useEffect(() => {
        if (!open) return
        listRef.current?.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' })
    }, [open, selected])

    if (!open) return null

    function execute(item: PaletteItem) {
        item.run()
        onClose()
    }

    function handleKeyDown(e: ReactKeyboardEvent) {
        if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
        } else if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (filtered.length > 0) setSelected(i => (i + 1) % filtered.length)
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            if (filtered.length > 0) setSelected(i => (i - 1 + filtered.length) % filtered.length)
        } else if (e.key === 'Enter') {
            e.preventDefault()
            const current = filtered[selected]
            if (current) execute(current)
        }
    }

    const groups: PaletteItem['group'][] = ['Navigate', 'Servers', 'Theme', 'Display', 'Session']

    return (
        <div className="palette-backdrop" onMouseDown={onClose}>
            <div
                className="palette-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Command palette"
                onMouseDown={e => e.stopPropagation()}
                onKeyDown={handleKeyDown}
            >
                <div className="palette-search-wrap">
                    <NavIcon name="search" />
                    <input
                        ref={inputRef}
                        type="text"
                        className="palette-input"
                        placeholder="Jump to view, server name, IP, theme, or command..."
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                    />
                    <span className="palette-esc">ESC</span>
                </div>

                <div ref={listRef} className="palette-list">
                    {filtered.length === 0 ? (
                        <div className="palette-empty">No matching commands for &ldquo;{query}&rdquo;</div>
                    ) : (
                        groups.map(groupName => {
                            const items = filtered.filter(item => item.group === groupName)
                            if (items.length === 0) return null
                            return (
                                <div key={groupName}>
                                    <div className="palette-group-label">{groupName}</div>
                                    {items.map(item => {
                                        const flatIdx = filtered.indexOf(item)
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                className={flatIdx === selected ? 'palette-item is-selected' : 'palette-item'}
                                                onMouseEnter={() => setSelected(flatIdx)}
                                                onClick={() => execute(item)}
                                            >
                        <span className="palette-item-left">
                          <NavIcon name={item.icon} />
                          <span>
                            <span className="palette-item-title">{item.title}</span>
                              {item.sub && <span className="palette-item-sub">{item.sub}</span>}
                          </span>
                        </span>
                                                <span className="palette-item-right">
                          {item.badge && (
                              <span
                                  className={
                                      item.badgeTone
                                          ? `palette-item-badge is-${item.badgeTone}`
                                          : 'palette-item-badge'
                                  }
                              >
                              {item.badge}
                            </span>
                          )}
                                                    {item.shortcut && (
                                                        <span className="palette-shortcut">{item.shortcut}</span>
                                                    )}
                        </span>
                                            </button>
                                        )
                                    })}
                                </div>
                            )
                        })
                    )}
                </div>

                <div className="palette-footer">
                    <span className="palette-hint">↑↓ Navigate · ↵ Run</span>
                    <span className="palette-hint">G + key jumps · Ctrl+K toggles</span>
                </div>
            </div>
        </div>
    )
}

function AppShell({
                      me,
                      theme,
                      density,
                      onThemeChange,
                      onDensityToggle,
                      onSignOut,
                  }: {
    me: Me
    theme: ThemeId
    density: Density
    onThemeChange: (t: ThemeId) => void
    onDensityToggle: () => void
    onSignOut: () => void
}) {
    const location = useLocation()
    const navigate = useNavigate()
    const [paletteOpen, setPaletteOpen] = useState(false)
    const [resources, setResources] = useState<ResourceSummary[]>([])
    const [activeCount, setActiveCount] = useState(0)
    const [unackedCount, setUnackedCount] = useState(0)
    const [hasCritUnacked, setHasCritUnacked] = useState(false)
    const [linkState, setLinkState] = useState<LinkState>(() =>
        typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'active',
    )
    const [lastSync, setLastSync] = useState('')
    const [toasts, setToasts] = useState<AlertToast[]>([])
    const [chordPending, setChordPending] = useState(false)

    const seenIdsRef = useRef<NumberSet | null>(null)
    const pathnameRef = useRef(location.pathname)
    const toastTimersRef = useRef<TimerMap>(new Map())
    const chordTimerRef = useRef<number | null>(null)

    const admin = me.role === 'ROLE_ADMIN'
    const routeMeta = getRouteMeta(location.pathname)
    const roleLabel = admin ? 'ADMIN' : (me.role ?? 'USER').replace(/^ROLE_/, '')
    const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.userAgent)

    useEffect(() => {
        pathnameRef.current = location.pathname
    }, [location.pathname])

    useEffect(() => {
        const prefix = unackedCount > 0 ? `(${unackedCount}) ` : ''
        document.title = `${prefix}${routeMeta.title} — SENTINEL`
    }, [routeMeta.title, unackedCount])

    const dismissToast = useCallback((id: number) => {
        const timer = toastTimersRef.current.get(id)
        if (timer !== undefined) {
            window.clearTimeout(timer)
            toastTimersRef.current.delete(id)
        }
        setToasts(prev => prev.filter(t => t.id !== id))
    }, [])

    const fetchResources = useCallback(() => {
        api<ResourceSummary[]>('/resources')
            .then(data => {
                if (!Array.isArray(data)) return
                setResources(data.filter((r): r is ResourceSummary => Boolean(r && typeof r.id === 'number')))
            })
            .catch(() => {
                // Non-fatal: palette keeps last known resource list
            })
    }, [])

    const pollIncidents = useCallback(() => {
        api<IncidentSummary[]>('/incidents')
            .then(data => {
                if (!Array.isArray(data)) return
                const valid = data.filter((i): i is IncidentSummary => Boolean(i && typeof i.id === 'number'))
                const active = valid.filter(i => (i.status ?? '').toUpperCase() !== 'CLOSED')
                const unacked = valid.filter(i => (i.status ?? '').toUpperCase() === 'OPEN')
                const critUnacked = unacked.some(i => (i.severity ?? '').toUpperCase() === 'CRITICAL')

                setActiveCount(active.length)
                setUnackedCount(unacked.length)
                setHasCritUnacked(critUnacked)
                setLinkState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'active')
                setLastSync(formatUtcTime())

                if (seenIdsRef.current === null) {
                    seenIdsRef.current = new Set(valid.map(i => i.id))
                    return
                }

                const known = seenIdsRef.current
                const fresh = active.filter(i => !known.has(i.id))
                for (const inc of valid) {
                    known.add(inc.id)
                }

                if (fresh.length > 0 && !pathnameRef.current.startsWith('/incidents')) {
                    setToasts(prev => {
                        const added = fresh.map(inc => ({
                            id: inc.id,
                            title: inc.title || `Incident #${inc.id}`,
                            severity: (inc.severity ?? 'WARNING').toUpperCase(),
                        }))
                        return [...added, ...prev].slice(0, 3)
                    })
                    for (const inc of fresh) {
                        const existing = toastTimersRef.current.get(inc.id)
                        if (existing !== undefined) window.clearTimeout(existing)
                        const timer = window.setTimeout(() => dismissToast(inc.id), 9000)
                        toastTimersRef.current.set(inc.id, timer)
                    }
                }
            })
            .catch(() => {
                setLinkState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'degraded')
            })
    }, [dismissToast])

    useEffect(() => {
        pollIncidents()
        fetchResources()

        const intervalId = window.setInterval(() => {
            if (!document.hidden) pollIncidents()
        }, 10000)

        const onVisibility = () => {
            if (!document.hidden) pollIncidents()
        }
        const onOnline = () => {
            setLinkState('active')
            pollIncidents()
        }
        const onOffline = () => setLinkState('offline')

        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('online', onOnline)
        window.addEventListener('offline', onOffline)

        const timers = toastTimersRef.current
        return () => {
            window.clearInterval(intervalId)
            document.removeEventListener('visibilitychange', onVisibility)
            window.removeEventListener('online', onOnline)
            window.removeEventListener('offline', onOffline)
            timers.forEach((t: number) => window.clearTimeout(t))
            timers.clear()
        }
    }, [fetchResources, pollIncidents])

    useEffect(() => {
        if (paletteOpen) fetchResources()
    }, [fetchResources, paletteOpen])

    useEffect(() => {
        function clearChord() {
            if (chordTimerRef.current !== null) {
                window.clearTimeout(chordTimerRef.current)
                chordTimerRef.current = null
            }
            setChordPending(false)
        }

        function onKey(e: KeyboardEvent) {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault()
                clearChord()
                setPaletteOpen(v => !v)
                return
            }

            if (paletteOpen || e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(e.target)) {
                return
            }

            const key = e.key.toLowerCase()
            if (chordTimerRef.current !== null) {
                clearChord()
                if (key === 'o') navigate('/')
                else if (key === 'i') navigate('/incidents')
                else if (key === 'm') navigate('/map')
                else if (key === 'r') navigate('/reports')
                else if (key === 'g' && admin) navigate('/groups')
                else if (key === 'a' && admin) navigate('/manage')
                else if (key === 'c' && admin) navigate('/chaos')
                return
            }

            if (key === 'g') {
                setChordPending(true)
                chordTimerRef.current = window.setTimeout(clearChord, 1000)
            }
        }

        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('keydown', onKey)
            clearChord()
        }
    }, [admin, navigate, paletteOpen])

    const statusDotClass =
        linkState === 'offline' ? 'DOWN' : linkState === 'degraded' ? 'WARNING' : 'UP'
    const linkLabel =
        linkState === 'offline' ? 'OFFLINE' : linkState === 'degraded' ? 'DEGRADED' : 'ACTIVE'

    return (
        <>
            <header className="topbar">
                <NavLink to="/" end className="brand">
                    <SentinelCrest />
                    <span className="brand-text">Sentinel</span>
                    <span className="brand-tag">NOC</span>
                </NavLink>

                <span className="topbar-divider" aria-hidden="true" />

                <nav className="topbar-nav" aria-label="Main navigation">
                    <NavLink to="/" end>
                        <NavIcon name="overview" />
                        Overview
                    </NavLink>
                    <NavLink to="/incidents">
                        <NavIcon name="incidents" />
                        Incidents
                        {activeCount > 0 && (
                            <span
                                className={hasCritUnacked ? 'nav-badge is-crit' : 'nav-badge is-warn'}
                                aria-label={`${activeCount} active incidents`}
                            >
                {activeCount}
              </span>
                        )}
                    </NavLink>
                    <NavLink to="/map">
                        <NavIcon name="map" />
                        Map
                    </NavLink>
                    <NavLink to="/reports">
                        <NavIcon name="reports" />
                        Reports
                    </NavLink>
                    {admin && (
                        <NavLink to="/groups">
                            <NavIcon name="groups" />
                            Groups
                        </NavLink>
                    )}
                    {admin && (
                        <NavLink to="/manage">
                            <NavIcon name="manage" />
                            Manage
                        </NavLink>
                    )}
                    {admin && (
                        <NavLink
                            to="/chaos"
                            className={({ isActive }) => (isActive ? 'nav-chaos active' : 'nav-chaos')}
                        >
                            <NavIcon name="chaos" />
                            Chaos
                        </NavLink>
                    )}
                </nav>

                <div className="topbar-user">
                    <button
                        type="button"
                        className="cmd-trigger"
                        onClick={() => setPaletteOpen(true)}
                        title="Open command palette (search servers & commands)"
                        aria-label="Open command palette"
                    >
                        <span className="cmd-kbd">{isMac ? '⌘K' : 'Ctrl K'}</span>
                    </button>

                    <button
                        type="button"
                        className={density === 'wallboard' ? 'btn-icon-toggle is-active' : 'btn-icon-toggle'}
                        onClick={onDensityToggle}
                        title={density === 'wallboard' ? 'Exit wallboard mode' : 'Enable wallboard mode'}
                        aria-label={density === 'wallboard' ? 'Exit wallboard mode' : 'Enable wallboard mode'}
                        aria-pressed={density === 'wallboard'}
                    >
                        <NavIcon name="display" />
                    </button>

                    <div className="theme-switch" role="group" aria-label="Switch visual theme">
                        {THEMES.map(t => (
                            <button
                                key={t.id}
                                type="button"
                                className={theme === t.id ? 'theme-dot-btn is-active' : 'theme-dot-btn'}
                                onClick={() => onThemeChange(t.id)}
                                title={`${t.label} theme — ${t.desc}`}
                                aria-label={`${t.label} theme`}
                                aria-pressed={theme === t.id}
                            >
                                <span className={`theme-dot swatch-${t.id}`} aria-hidden="true" />
                            </button>
                        ))}
                    </div>

                    <TopbarClock />

                    <span className="user-pill" title={`Authenticated role: ${me.role}`}>
            <span className="brand-dot" aria-hidden="true" />
            <span className="user-name">{me.username}</span>
            <span className={admin ? 'user-role-tag is-admin' : 'user-role-tag'}>{roleLabel}</span>
          </span>

                    <button className="btn-signout" onClick={onSignOut} title="Sign out">
                        <NavIcon name="logout" />
                        Exit
                    </button>
                </div>
            </header>

            <main>
                <div key={location.pathname} className="route-stage">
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
                </div>
            </main>

            <footer className="statusbar">
                <div className="statusbar-group">
          <span className={`statusbar-item statusbar-link is-${linkState}`}>
            <span className={`status-dot ${statusDotClass}`} aria-hidden="true" />
            LINK: {linkLabel}
          </span>
                    {lastSync && (
                        <>
                            <span className="statusbar-sep" aria-hidden="true">/</span>
                            <span className="statusbar-item">SYNC: {lastSync}</span>
                        </>
                    )}
                    <span className="statusbar-sep" aria-hidden="true">/</span>
                    <span className="statusbar-item statusbar-accent">{routeMeta.section}</span>
                    <span className="statusbar-sep" aria-hidden="true">/</span>
                    <span className="statusbar-item">THEME: {theme.toUpperCase()}</span>
                    {chordPending && <span className="chord-pill">JUMP: G + …</span>}
                </div>
                <div className="statusbar-group">
                    <span className="statusbar-item">{me.username} ({roleLabel})</span>
                    <span className="statusbar-sep" aria-hidden="true">/</span>
                    <span className="statusbar-item">{density === 'wallboard' ? 'WALLBOARD' : 'STANDARD'} VIEW</span>
                </div>
            </footer>

            {toasts.length > 0 && (
                <aside className="toast-stack" aria-live="assertive" aria-label="New incident alerts">
                    {toasts.map(toast => {
                        const isCrit = toast.severity === 'CRITICAL'
                        return (
                            <div
                                key={toast.id}
                                className={isCrit ? 'toast-card is-critical' : 'toast-card is-warning'}
                                role="alert"
                            >
                                <div className="toast-head">
                  <span className={isCrit ? 'badge CRITICAL' : 'badge WARNING'}>
                    {toast.severity}
                  </span>
                                    <span className="toast-id mono">#{toast.id}</span>
                                    <button
                                        type="button"
                                        className="toast-close"
                                        onClick={() => dismissToast(toast.id)}
                                        aria-label="Dismiss alert"
                                    >
                                        ×
                                    </button>
                                </div>
                                <p className="toast-title">{toast.title}</p>
                                <div className="toast-actions">
                                    <button
                                        type="button"
                                        className="primary"
                                        onClick={() => {
                                            dismissToast(toast.id)
                                            navigate('/incidents')
                                        }}
                                    >
                                        Inspect →
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </aside>
            )}

            <CommandPalette
                open={paletteOpen}
                onClose={() => setPaletteOpen(false)}
                admin={admin}
                theme={theme}
                density={density}
                resources={resources}
                activeIncidentCount={activeCount}
                hasCritUnacked={hasCritUnacked}
                onThemeChange={onThemeChange}
                onDensityToggle={onDensityToggle}
                onSignOut={onSignOut}
            />
        </>
    )
}

export default function App() {
    const [me, setMe] = useState<Me>()
    const [checking, setChecking] = useState(() => hasToken())
    const [theme, setTheme] = useState<ThemeId>(readStoredTheme)
    const [density, setDensity] = useState<Density>(readStoredDensity)

    useEffect(() => {
        document.documentElement.dataset.theme = theme
        try {
            window.localStorage.setItem('sentinel:theme', theme)
        } catch {
            // Ignore storage errors
        }
    }, [theme])

    useEffect(() => {
        document.documentElement.dataset.density = density
        try {
            window.localStorage.setItem('sentinel:density', density)
        } catch {
            // Ignore storage errors
        }
    }, [density])

    useEffect(() => {
        if (!hasToken()) return
        let active = true
        api<Me>('/me')
            .then(data => {
                if (active) setMe(data)
            })
            .catch(() => {
                if (active) clearToken()
            })
            .finally(() => {
                if (active) setChecking(false)
            })
        return () => {
            active = false
        }
    }, [])

    function handleSignOut() {
        clearToken()
        setMe(undefined)
        window.history.replaceState(null, '', '/')
    }

    function toggleDensity() {
        setDensity(prev => (prev === 'standard' ? 'wallboard' : 'standard'))
    }

    if (checking) return <BootScreen />
    if (!me) return <Login onLogin={setMe} theme={theme} onThemeChange={setTheme} />

    return (
        <BrowserRouter>
            <AppShell
                me={me}
                theme={theme}
                density={density}
                onThemeChange={setTheme}
                onDensityToggle={toggleDensity}
                onSignOut={handleSignOut}
            />
        </BrowserRouter>
    )
}
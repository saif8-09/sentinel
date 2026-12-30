import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { api, clearToken, setToken, type Me } from '../api/client'
import type { ThemeId } from '../App'

const LOGIN_THEMES: { id: ThemeId; label: string }[] = [
    { id: 'carbon', label: 'Carbon' },
    { id: 'orbital', label: 'Orbital' },
    { id: 'foundry', label: 'Foundry' },
]

function formatUtcClock(): string {
    const now = new Date()
    const hh = String(now.getUTCHours()).padStart(2, '0')
    const mm = String(now.getUTCMinutes()).padStart(2, '0')
    const ss = String(now.getUTCSeconds()).padStart(2, '0')
    return `${hh}:${mm}:${ss}`
}

function HudClock() {
    const [time, setTime] = useState(formatUtcClock)

    useEffect(() => {
        const id = window.setInterval(() => setTime(formatUtcClock()), 1000)
        return () => window.clearInterval(id)
    }, [])

    return <span className="login-hud-corner hud-tr">UTC // {time}</span>
}

export default function Login({
                                  onLogin,
                                  theme = 'carbon',
                                  onThemeChange,
                              }: {
    onLogin: (me: Me) => void
    theme?: ThemeId
    onThemeChange?: (t: ThemeId) => void
}) {
    const [user, setUser] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [capsLock, setCapsLock] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        document.title = 'Sign in — SENTINEL'
    }, [])

    function handlePasswordKey(e: KeyboardEvent<HTMLInputElement>) {
        setCapsLock(e.getModifierState('CapsLock'))
    }

    async function submit(e: FormEvent) {
        e.preventDefault()
        if (loading) return

        if (!user.trim() || !password) {
            setError('Enter username and password')
            return
        }

        setError('')
        setLoading(true)
        setToken(user, password)

        try {
            const me = await api<Me>('/me')
            onLogin(me)
        } catch (err) {
            clearToken()
            setError((err as Error).message === '401' ? 'Wrong username or password' : 'Server unreachable')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="login-page">
            <div className="login-hud" aria-hidden="true">
                <span className="login-hud-corner hud-tl">SYS // SENTINEL AUTH GATEWAY</span>
                <HudClock />
                <span className="login-hud-corner hud-bl">ACCESS // ROLE-SCOPED CONSOLE</span>
                <span className="login-hud-corner hud-br">
          STATUS // {loading ? 'AUTHENTICATING' : 'STANDBY'}
        </span>
            </div>

            <form className="login" onSubmit={submit} noValidate>
                <div className="login-status-pill">
                    <span className={loading ? 'pulse-dot WARNING' : 'pulse-dot'} aria-hidden="true" />
                    {loading ? 'Verifying credentials' : 'Access Control Ready'}
                </div>

                <div className="login-header">
                    <svg className="login-crest" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M12 2.5L20 6.5V12.5C20 17.2 16.5 20.6 12 22C7.5 20.6 4 17.2 4 12.5V6.5L12 2.5Z"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinejoin="round"
                        />
                        <circle cx="12" cy="12" r="3.2" fill="currentColor" />
                        <path
                            d="M7.5 12H9.2M14.8 12H16.5M12 7.5V9.2M12 14.8V16.5"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                        />
                    </svg>
                    <h1>Sentinel</h1>
                </div>
                <p className="login-subtitle">Infrastructure &amp; service monitoring</p>

                <div className="login-divider" aria-hidden="true" />

                <div className="login-field">
                    <label htmlFor="login-username">Username</label>
                    <div className="login-input-wrap">
                        <svg className="login-input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.9" />
                            <path d="M5 20C5 16.7 8.1 14 12 14C15.9 14 19 16.7 19 20" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                        </svg>
                        <input
                            id="login-username"
                            placeholder="Operator username"
                            autoComplete="username"
                            autoFocus
                            value={user}
                            onChange={e => setUser(e.target.value)}
                            disabled={loading}
                        />
                    </div>
                </div>

                <div className="login-field">
                    <label htmlFor="login-password">Password</label>
                    <div className="login-input-wrap">
                        <svg className="login-input-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <rect x="4" y="10.5" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="1.9" />
                            <path d="M8 10.5V7.5C8 5.3 9.8 3.5 12 3.5C14.2 3.5 16 5.3 16 7.5V10.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                        </svg>
                        <input
                            id="login-password"
                            placeholder="Enter password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            onKeyDown={handlePasswordKey}
                            onKeyUp={handlePasswordKey}
                            onBlur={() => setCapsLock(false)}
                            disabled={loading}
                            className="has-toggle"
                        />
                        <button
                            type="button"
                            className="login-eye-btn"
                            onClick={() => setShowPassword(v => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            tabIndex={-1}
                        >
                            {showPassword ? (
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path d="M3 3L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                    <path d="M10.6 10.6A2 2 0 0 0 13.4 13.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                    <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5C17 5 21 12 21 12A15.4 15.4 0 0 1 18.2 15.8M6.6 6.6C4.4 8.2 3 12 3 12S7 19 12 19A10.2 10.2 0 0 0 14.8 18.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path d="M3 12S7 5 12 5S21 12 21 12S17 19 12 19S3 12 3 12Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
                                    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
                                </svg>
                            )}
                        </button>
                    </div>
                    {capsLock && (
                        <span className="login-caps" role="status">
              Caps Lock is ON
            </span>
                    )}
                </div>

                <button className="primary login-submit" type="submit" disabled={loading}>
                    {loading ? (
                        <>
                            <span className="login-submit-spinner" aria-hidden="true" />
                            Authenticating...
                        </>
                    ) : (
                        <>
                            Sign in
                            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M5 12H19M13 6L19 12L13 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </>
                    )}
                </button>

                {error && (
                    <p className="error login-error" role="alert">
                        <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M12 3L21 19H3L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                            <path d="M12 10V14M12 16.8V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                        {error}
                    </p>
                )}

                <p className="login-meta">RBAC Access · Live Polling · Telemetry Console</p>
            </form>

            {onThemeChange && (
                <div className="login-theme-dock" role="group" aria-label="Choose theme">
                    <span className="login-theme-label">Theme</span>
                    <div className="theme-switch">
                        {LOGIN_THEMES.map(t => (
                            <button
                                key={t.id}
                                type="button"
                                className={theme === t.id ? 'theme-dot-btn is-active' : 'theme-dot-btn'}
                                onClick={() => onThemeChange(t.id)}
                                title={`${t.label} theme`}
                                aria-label={`${t.label} theme`}
                                aria-pressed={theme === t.id}
                            >
                                <span className={`theme-dot swatch-${t.id}`} aria-hidden="true" />
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
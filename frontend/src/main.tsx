import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const VALID_THEMES = new Set(['carbon', 'orbital', 'foundry'])
const VALID_DENSITIES = new Set(['standard', 'wallboard'])

// Hydrate theme and density before first React paint to prevent flashing
try {
    const savedTheme = window.localStorage.getItem('sentinel:theme')
    document.documentElement.dataset.theme = savedTheme && VALID_THEMES.has(savedTheme) ? savedTheme : 'carbon'
    const savedDensity = window.localStorage.getItem('sentinel:density')
    document.documentElement.dataset.density = savedDensity && VALID_DENSITIES.has(savedDensity) ? savedDensity : 'standard'
} catch {
    document.documentElement.dataset.theme = 'carbon'
    document.documentElement.dataset.density = 'standard'
}

interface ErrorBoundaryState {
    hasError: boolean
    message: string
}

class SentinelErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false, message: '' }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return {
            hasError: true,
            message: error.message || 'Unexpected rendering fault detected.',
        }
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Sentinel UI fault:', error, info)
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="fault-page">
                    <div className="fault-card" role="alert">
                        <div className="live-indicator is-crit">
                            <span className="pulse-dot CRITICAL" aria-hidden="true" />
                            Console Fault
                        </div>
                        <h1>Signal Interrupted</h1>
                        <p>The Sentinel interface encountered an unexpected error and halted this view to keep telemetry safe.</p>
                        <pre>{this.state.message}</pre>
                        <div className="fault-actions">
                            <button className="primary" onClick={() => window.location.reload()}>
                                Reload Console
                            </button>
                        </div>
                    </div>
                </div>
            )
        }

        return this.props.children
    }
}

document.title = 'SENTINEL // Infrastructure Command'

const rootEl = document.getElementById('root')
if (!rootEl) {
    throw new Error('Sentinel failed to boot: missing #root mount node.')
}

createRoot(rootEl).render(
    <StrictMode>
        <SentinelErrorBoundary>
            <App />
        </SentinelErrorBoundary>
    </StrictMode>,
)
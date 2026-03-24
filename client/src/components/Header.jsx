import { format } from 'date-fns'

export default function Header({ lastRefresh, countdownDisplay, onRefresh, loading, score }) {
  const alertColor = score === null ? '#4a5f8a'
    : score >= 80 ? '#22c55e'
    : score >= 60 ? '#eab308'
    : score >= 40 ? '#f97316'
    : '#ef4444'

  return (
    <header style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border-dim)' }}
      className="px-4 py-3 flex items-center justify-between sticky top-0 z-50">

      {/* Left: Logo + Title */}
      <div className="flex items-center gap-3">
        {/* Emirates-inspired logo mark */}
        <div style={{ background: 'linear-gradient(135deg, #C8102E 0%, #8B0D20 100%)', width: 36, height: 36, borderRadius: 6 }}
          className="flex items-center justify-center flex-shrink-0">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
            <path d="M21 16l-9-4.58V6.5c0-.83-.67-1.5-1.5-1.5S9 5.67 9 6.5v4.92L3 16v2l9-2.5 9 2.5v-2z"/>
          </svg>
        </div>

        <div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-primary)' }}>
            EK AIRSPACE SAFETY MONITOR
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', letterSpacing: '0.08em' }}>
            DXB → USA  ·  Mid-April 2026
          </div>
        </div>
      </div>

      {/* Center: Safety Score Badge */}
      {score !== null && (
        <div className="hidden md:flex items-center gap-2 px-4 py-1.5 rounded-full"
          style={{ background: `${alertColor}18`, border: `1px solid ${alertColor}40` }}>
          <span style={{ color: alertColor, fontSize: 20, fontWeight: 800, fontFamily: 'JetBrains Mono, monospace' }}>
            {score}
          </span>
          <span style={{ fontSize: 10, color: alertColor, letterSpacing: '0.1em', fontWeight: 600 }}>
            / 100
          </span>
        </div>
      )}

      {/* Right: Status + Controls */}
      <div className="flex items-center gap-3">
        {/* Live indicator */}
        <div className="hidden sm:flex items-center gap-1.5">
          <span className="live-dot" />
          <span style={{ fontSize: 9, color: 'var(--text-dim)', letterSpacing: '0.1em', fontWeight: 600 }}>LIVE</span>
        </div>

        {/* Last refresh */}
        {lastRefresh && (
          <div className="hidden lg:block" style={{ fontSize: 10, color: 'var(--text-dim)' }}>
            Updated {format(new Date(lastRefresh), 'HH:mm:ss')} UTC
          </div>
        )}

        {/* Countdown */}
        <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: 'JetBrains Mono, monospace',
          background: 'var(--bg-elevated)', padding: '3px 8px', borderRadius: 4 }}>
          ↺ {countdownDisplay}
        </div>

        {/* Manual refresh */}
        <button
          onClick={onRefresh}
          disabled={loading}
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)',
            color: 'var(--text-secondary)', borderRadius: 5, padding: '4px 10px',
            fontSize: 11, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1,
            display: 'flex', alignItems: 'center', gap: 4 }}
        >
          {loading ? (
            <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>↺</span>
          ) : '↺'}
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>
    </header>
  )
}

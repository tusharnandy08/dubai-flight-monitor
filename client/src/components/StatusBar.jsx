import { format } from 'date-fns'

function SourceStatus({ label, cacheEntry, loading }) {
  if (loading && !cacheEntry) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9 }}>
        <span style={{ color: 'var(--text-dim)' }}>◌</span>
        <span style={{ color: 'var(--text-dim)' }}>{label}: Loading...</span>
      </div>
    )
  }

  const hasError = !!cacheEntry?.error
  const isStale = cacheEntry?.stale
  const fetchedAt = cacheEntry?.fetchedAt

  let statusColor = '#22c55e'
  let statusIcon = '●'
  let statusText = 'Live'

  if (hasError) {
    statusColor = '#ef4444'
    statusIcon = '✗'
    statusText = 'Error'
  } else if (isStale) {
    statusColor = '#eab308'
    statusIcon = '◐'
    statusText = 'Stale'
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9 }}>
      <span style={{ color: statusColor, fontSize: 8 }}>{statusIcon}</span>
      <span style={{ color: 'var(--text-dim)' }}>{label}:</span>
      <span style={{ color: statusColor }}>{statusText}</span>
      {fetchedAt && (
        <span style={{ color: 'var(--text-dim)', fontSize: 8 }}>
          {format(new Date(fetchedAt), 'HH:mm')}
        </span>
      )}
    </div>
  )
}

export default function StatusBar({ statusData, loading }) {
  const sources = statusData?.sources ?? {}

  return (
    <div style={{ background: 'var(--bg-secondary)', borderTop: '1px solid var(--border-dim)',
      padding: '6px 16px', display: 'flex', alignItems: 'center',
      gap: 16, flexWrap: 'wrap', fontSize: 9 }}>

      {/* Server status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ color: '#22c55e', fontSize: 8 }}>●</span>
        <span style={{ color: 'var(--text-dim)' }}>Server: OK</span>
      </div>

      <span style={{ color: 'var(--border-mid)' }}>|</span>

      <SourceStatus label="Flights" cacheEntry={sources.flights} loading={loading} />
      <SourceStatus label="NOTAMs" cacheEntry={sources.notams} loading={loading} />
      <SourceStatus label="News" cacheEntry={sources.news} loading={loading} />
      <SourceStatus label="Advisories" cacheEntry={sources.advisories} loading={loading} />

      <span style={{ marginLeft: 'auto', color: 'var(--text-dim)', fontSize: 8.5 }}>
        EK Airspace Safety Monitor · Data refreshes every 5 min · Not a substitute for official sources
      </span>
    </div>
  )
}

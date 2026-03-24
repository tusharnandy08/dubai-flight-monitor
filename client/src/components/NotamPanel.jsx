export default function NotamPanel({ notamsData, loading }) {
  const notams = notamsData?.notams ?? []
  const source = notamsData?.source ?? 'unknown'
  const criticalCount = notamsData?.critical_count ?? 0
  const warningCount = notamsData?.warning_count ?? 0

  const getSeverityStyle = (severity) => {
    switch (severity) {
      case 'CRITICAL': return { border: '#ef4444', bg: 'rgba(239,68,68,0.08)', text: '#fca5a5', badge: 'rgba(239,68,68,0.2)' }
      case 'WARNING': return { border: '#f97316', bg: 'rgba(249,115,22,0.06)', text: '#fdba74', badge: 'rgba(249,115,22,0.2)' }
      case 'ADVISORY': return { border: '#eab308', bg: 'rgba(234,179,8,0.05)', text: '#fde047', badge: 'rgba(234,179,8,0.2)' }
      default: return { border: 'var(--border-dim)', bg: 'var(--bg-elevated)', text: 'var(--text-secondary)', badge: 'var(--bg-elevated)' }
    }
  }

  const severityOrder = { CRITICAL: 0, WARNING: 1, ADVISORY: 2, INFO: 3 }
  const sorted = [...notams].sort((a, b) =>
    (severityOrder[a.severity] ?? 3) - (severityOrder[b.severity] ?? 3)
  )

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-title">
        <span>⚠</span> NOTAM ALERTS
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          {criticalCount > 0 && (
            <span style={{ fontSize: 9, color: '#fca5a5', background: 'rgba(239,68,68,0.15)',
              padding: '1px 6px', borderRadius: 3, fontWeight: 700 }}>
              {criticalCount} CRIT
            </span>
          )}
          {warningCount > 0 && (
            <span style={{ fontSize: 9, color: '#fdba74', background: 'rgba(249,115,22,0.15)',
              padding: '1px 6px', borderRadius: 3, fontWeight: 700 }}>
              {warningCount} WARN
            </span>
          )}
        </div>
      </div>

      {/* Static data banner */}
      {source === 'static' && (
        <div style={{ background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.2)',
          borderRadius: 5, padding: '6px 8px', marginBottom: 8, fontSize: 9,
          color: '#fde047', lineHeight: 1.5 }}>
          ⚠ Live NOTAM feed unavailable. Showing standing regional advisories.
          Verify at <a href="https://aim.gcaa.gov.ae" target="_blank" rel="noreferrer"
            style={{ color: '#60a5fa' }}>aim.gcaa.gov.ae</a>
        </div>
      )}

      {loading && !notamsData ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 56 }} />)}
        </div>
      ) : (
        <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {sorted.map((notam) => {
            const s = getSeverityStyle(notam.severity)
            return (
              <div key={notam.id} style={{
                background: s.bg,
                border: `1px solid ${s.border}30`,
                borderLeft: `3px solid ${s.border}`,
                borderRadius: 5, padding: '7px 9px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9,
                    fontWeight: 700, color: 'var(--text-dim)' }}>
                    {notam.location}
                  </span>
                  <span style={{ fontSize: 8, fontWeight: 700, color: s.text,
                    background: s.badge, padding: '1px 5px', borderRadius: 3, letterSpacing: '0.08em' }}>
                    {notam.severity}
                  </span>
                  {notam.is_static && (
                    <span style={{ fontSize: 8, color: 'var(--text-dim)',
                      marginLeft: 'auto' }}>
                      STANDING
                    </span>
                  )}
                  {notam.id && !notam.is_static && (
                    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 8,
                      color: 'var(--text-dim)', marginLeft: 'auto' }}>
                      {notam.id}
                    </span>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: 10.5, color: 'var(--text-primary)',
                  lineHeight: 1.5, wordBreak: 'break-word' }}>
                  {notam.summary}
                </p>
                {notam.source_note && (
                  <p style={{ margin: '4px 0 0', fontSize: 9, color: 'var(--text-dim)' }}>
                    {notam.source_note}
                  </p>
                )}
              </div>
            )
          })}

          {sorted.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)', fontSize: 12, padding: 20 }}>
              No NOTAMs found
            </div>
          )}
        </div>
      )}

      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-dim)',
        fontSize: 8.5, color: 'var(--text-dim)' }}>
        Source: FAA PilotWeb · UAE GCAA AIM · ICAO
      </div>
    </div>
  )
}

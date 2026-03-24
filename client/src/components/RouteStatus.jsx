export default function RouteStatus({ flightsData, loading }) {
  const westbound = flightsData?.emirates_westbound ?? []
  const emirates = flightsData?.emirates ?? []
  const allEmirates = emirates.filter(f => !f.on_ground)

  const getPhaseColor = (phase) => {
    switch (phase) {
      case 'cruise': return '#22c55e'
      case 'climb_descent': return '#eab308'
      default: return 'var(--text-dim)'
    }
  }

  const getPhaseLabel = (phase) => {
    switch (phase) {
      case 'cruise': return 'CRUISE'
      case 'climb_descent': return 'CLB/DSC'
      case 'low': return 'LOW ALT'
      default: return 'GRD'
    }
  }

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-title">
        <span>✈</span> EMIRATES ACTIVE FLIGHTS
        {westbound.length > 0 && (
          <span style={{ marginLeft: 'auto', color: '#22c55e', fontFamily: 'JetBrains Mono, monospace',
            fontSize: 9, fontWeight: 600, background: 'rgba(34,197,94,0.1)',
            padding: '1px 6px', borderRadius: 3 }}>
            {westbound.length} WESTBOUND
          </span>
        )}
      </div>

      {loading && !flightsData ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 36 }} />)}
        </div>
      ) : allEmirates.length === 0 ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', gap: 6, padding: 16 }}>
          <div style={{ fontSize: 24, opacity: 0.3 }}>✈</div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', textAlign: 'center' }}>
            No active Emirates flights detected<br/>
            <span style={{ fontSize: 9 }}>May be time-of-day or data gap</span>
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, overflow: 'auto' }}>
          {/* Westbound flights (DXB→USA candidates) */}
          {westbound.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 8, color: '#22c55e', letterSpacing: '0.12em',
                fontWeight: 700, marginBottom: 6 }}>
                WESTBOUND — DXB → USA ROUTE
              </div>
              {westbound.map(f => (
                <FlightRow key={f.icao24} f={f} highlight />
              ))}
            </div>
          )}

          {/* Other Emirates flights */}
          {allEmirates.filter(f => !westbound.find(w => w.icao24 === f.icao24)).length > 0 && (
            <div>
              {westbound.length > 0 && (
                <div style={{ fontSize: 8, color: 'var(--text-dim)', letterSpacing: '0.12em',
                  fontWeight: 700, marginBottom: 6 }}>
                  OTHER EMIRATES FLIGHTS IN REGION
                </div>
              )}
              {allEmirates
                .filter(f => !westbound.find(w => w.icao24 === f.icao24))
                .slice(0, 8)
                .map(f => <FlightRow key={f.icao24} f={f} highlight={false} />)
              }
            </div>
          )}
        </div>
      )}

      {/* Footer note */}
      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-dim)',
        fontSize: 8.5, color: 'var(--text-dim)', lineHeight: 1.5 }}>
        ICAO callsigns shown (UAE### = EK###). Source: OpenSky ADS-B
      </div>
    </div>
  )
}

function FlightRow({ f, highlight }) {
  const altFt = f.altitude_ft
  const speed = f.velocity_kts
  const hdg = f.heading !== null ? Math.round(f.heading) : null
  const phase = f.phase

  const phaseColor = phase === 'cruise' ? '#22c55e' : phase === 'climb_descent' ? '#eab308' : 'var(--text-dim)'

  return (
    <div style={{
      background: highlight ? 'rgba(34,197,94,0.05)' : 'var(--bg-elevated)',
      border: `1px solid ${highlight ? 'rgba(34,197,94,0.15)' : 'var(--border-dim)'}`,
      borderRadius: 5, padding: '6px 8px', marginBottom: 4,
      display: 'flex', alignItems: 'center', gap: 8
    }}>
      {/* Callsign */}
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, fontWeight: 700,
        color: highlight ? '#60a5fa' : 'var(--text-primary)', minWidth: 60 }}>
        {f.callsign || '—'}
      </div>

      {/* Stats */}
      <div style={{ flex: 1, display: 'flex', gap: 10, fontSize: 10, color: 'var(--text-secondary)' }}>
        {altFt && (
          <span title="Altitude">
            <span style={{ color: 'var(--text-dim)', fontSize: 9 }}>ALT </span>
            {altFt.toLocaleString()}ft
          </span>
        )}
        {speed && (
          <span title="Speed">
            <span style={{ color: 'var(--text-dim)', fontSize: 9 }}>SPD </span>
            {speed}kt
          </span>
        )}
        {hdg !== null && (
          <span title="Heading">
            <span style={{ color: 'var(--text-dim)', fontSize: 9 }}>HDG </span>
            {hdg}°
          </span>
        )}
      </div>

      {/* Phase badge */}
      <div style={{ fontSize: 8, fontWeight: 700, color: phaseColor,
        background: `${phaseColor}15`, padding: '2px 5px', borderRadius: 3,
        letterSpacing: '0.08em' }}>
        {phase === 'cruise' ? 'CRUISE' : phase === 'climb_descent' ? 'CLB/DSC' : 'LOW'}
      </div>
    </div>
  )
}

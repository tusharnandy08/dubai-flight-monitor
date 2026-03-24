// Repurposed from US State Dept advisory panel to DXB Airport/Layover Risk panel
// Travel advisories removed from scoring — they measure danger-to-visit, not danger-to-overfly

function RiskBadge({ level }) {
  const configs = {
    LOW:      { color: '#22c55e', bg: 'rgba(34,197,94,0.1)',  label: 'LOW RISK' },
    MODERATE: { color: '#eab308', bg: 'rgba(234,179,8,0.1)',  label: 'MODERATE' },
    HIGH:     { color: '#f97316', bg: 'rgba(249,115,22,0.1)', label: 'HIGH RISK' },
    CRITICAL: { color: '#ef4444', bg: 'rgba(239,68,68,0.1)',  label: 'CRITICAL' }
  }
  const c = configs[level] ?? configs.LOW
  return (
    <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.08em',
      color: c.color, background: c.bg, padding: '2px 6px', borderRadius: 3 }}>
      {c.label}
    </span>
  )
}

function StatRow({ label, value, valueColor, sub }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
      padding: '7px 0', borderBottom: '1px solid var(--border-dim)' }}>
      <div>
        <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>{label}</div>
        {sub && <div style={{ fontSize: 8.5, color: 'var(--text-dim)', marginTop: 1 }}>{sub}</div>}
      </div>
      <div style={{ fontSize: 11, fontWeight: 700, color: valueColor ?? 'var(--text-primary)',
        fontFamily: 'JetBrains Mono, monospace', textAlign: 'right', maxWidth: 130 }}>
        {value}
      </div>
    </div>
  )
}

export default function AdvisoryPanel({ airportRiskData, loading }) {
  const risk = airportRiskData ?? null
  const score = risk?.score ?? null
  const threatLevel = risk?.threat_level ?? null

  const scoreColor = score === null ? 'var(--text-dim)'
    : score >= 75 ? '#22c55e'
    : score >= 55 ? '#eab308'
    : score >= 35 ? '#f97316'
    : '#ef4444'

  const attackText = risk?.recent_attack_days === null || risk?.recent_attack_days === undefined
    ? 'No recent incidents found'
    : `${risk.recent_attack_days} days ago`

  const attackColor = risk?.recent_attack_days === null || risk?.recent_attack_days === undefined
    ? '#22c55e'
    : risk.recent_attack_days <= 30 ? '#ef4444'
    : risk.recent_attack_days <= 90 ? '#f97316'
    : '#eab308'

  const fcdoColor = risk?.fcdo_threat === 'HIGH' ? '#ef4444'
    : risk?.fcdo_threat === 'SOME' ? '#f97316'
    : risk?.fcdo_threat === 'LOW' ? '#22c55e'
    : 'var(--text-dim)'

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-title" style={{ marginBottom: 8 }}>
        <span>🏛️</span> DXB LAYOVER SAFETY
        {threatLevel && (
          <span style={{ marginLeft: 'auto' }}>
            <RiskBadge level={threatLevel} />
          </span>
        )}
      </div>

      {loading && !airportRiskData ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 36 }} />)}
        </div>
      ) : (
        <>
          {/* Score dial */}
          <div style={{ textAlign: 'center', padding: '10px 0 6px',
            borderBottom: '1px solid var(--border-dim)', marginBottom: 4 }}>
            <div style={{ fontSize: 38, fontWeight: 900, color: scoreColor,
              fontFamily: 'JetBrains Mono, monospace', lineHeight: 1 }}>
              {score ?? '—'}
            </div>
            <div style={{ fontSize: 9, color: 'var(--text-dim)', marginTop: 3 }}>
              LAYOVER SAFETY SCORE / 100
            </div>
          </div>

          {/* Stat rows */}
          <div style={{ flex: 1 }}>
            <StatRow
              label="Last known UAE airport incident"
              value={attackText}
              valueColor={attackColor}
              sub="Near DXB/OMAA or Abu Dhabi infrastructure"
            />
            <StatRow
              label="Houthi / IRGC-proxy threat rhetoric"
              value={risk?.houthi_rhetoric ? 'Active threats found' : 'None detected'}
              valueColor={risk?.houthi_rhetoric ? '#f97316' : '#22c55e'}
              sub="Based on current news scan"
            />
            <StatRow
              label="Drone/missile intercept near UAE"
              value={risk?.intercept_reported ? 'Reported recently' : 'None reported'}
              valueColor={risk?.intercept_reported ? '#f97316' : '#22c55e'}
            />
            <StatRow
              label="UK FCDO threat assessment"
              value={risk?.fcdo_threat ?? '—'}
              valueColor={fcdoColor}
              sub="More granular than US State Dept"
            />
          </div>

          {/* Airside note */}
          <div style={{ marginTop: 8, padding: '7px 9px', borderRadius: 5,
            background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}>
            <div style={{ fontSize: 8.5, color: 'var(--text-dim)', lineHeight: 1.5 }}>
              <span style={{ color: '#60a5fa', fontWeight: 600 }}>AIRSIDE NOTE</span>
              {' '}Score reflects 3-hr airside layover at DXB terminal.
              City-level risk is higher — you are not leaving the secure zone.
              Historic attacks targeted Abu Dhabi infrastructure (Jan 2022), not passenger terminals.
            </div>
          </div>
        </>
      )}
    </div>
  )
}

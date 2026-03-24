import { useMemo } from 'react'

function getScoreColor(score) {
  if (score >= 80) return '#22c55e'
  if (score >= 60) return '#eab308'
  if (score >= 40) return '#f97316'
  return '#ef4444'
}

function getAlertClass(alert) {
  if (alert === 'CRITICAL') return 'alert-critical'
  if (alert === 'MONITOR') return 'alert-monitor'
  return ''
}

// SVG arc path builder for a semicircle gauge
function describeArc(cx, cy, r, startAngle, endAngle) {
  const toRad = (deg) => (deg - 90) * (Math.PI / 180)
  const x1 = cx + r * Math.cos(toRad(startAngle))
  const y1 = cy + r * Math.sin(toRad(startAngle))
  const x2 = cx + r * Math.cos(toRad(endAngle))
  const y2 = cy + r * Math.sin(toRad(endAngle))
  const largeArc = endAngle - startAngle > 180 ? 1 : 0
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`
}

export default function SafetyGauge({ safety, loading }) {
  const score = safety?.score ?? null
  const alert = safety?.alert ?? null
  const alertLabel = safety?.alert_label ?? '—'
  const alertDesc = safety?.alert_description ?? ''
  const subScores = safety?.sub_scores ?? {}

  const color = score !== null ? getScoreColor(score) : '#4a5f8a'
  const alertClass = alert ? getAlertClass(alert) : ''

  // Arc angles: 220° total sweep, from 160° to 380° (start at lower-left, end at lower-right)
  const START = -220
  const END = 40
  const SWEEP = END - START // 260°
  const scoreAngle = score !== null ? START + (score / 100) * SWEEP : START

  const cx = 100, cy = 90, r = 72

  const trackPath = describeArc(cx, cy, r, START + 90, END + 90)
  const scorePath = score !== null && score > 0 ? describeArc(cx, cy, r, START + 90, scoreAngle + 90) : null

  // Color band segments on track
  const bands = [
    { from: 0, to: 40, color: '#ef444440' },
    { from: 40, to: 60, color: '#f9731640' },
    { from: 60, to: 80, color: '#eab30840' },
    { from: 80, to: 100, color: '#22c55e40' }
  ]

  return (
    <div className={`panel h-full flex flex-col ${alertClass}`} style={{ minHeight: 280 }}>
      <div className="panel-title">
        <span className="live-dot" />
        SAFETY SCORE
      </div>

      {loading && !safety ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="skeleton" style={{ width: 160, height: 120, borderRadius: 80 }} />
        </div>
      ) : (
        <>
          {/* SVG Gauge */}
          <div className="flex justify-center" style={{ margin: '-8px 0 4px' }}>
            <svg viewBox="0 0 200 130" width="200" height="130">
              {/* Color band track */}
              {bands.map((band, i) => {
                const bandStart = START + 90 + (band.from / 100) * SWEEP
                const bandEnd = START + 90 + (band.to / 100) * SWEEP
                return (
                  <path key={i}
                    d={describeArc(cx, cy, r, bandStart, bandEnd)}
                    fill="none" stroke={band.color} strokeWidth="14" strokeLinecap="butt" />
                )
              })}

              {/* Background track */}
              <path d={trackPath} fill="none"
                stroke="var(--bg-elevated)" strokeWidth="10" strokeLinecap="round" />

              {/* Score arc */}
              {scorePath && (
                <path d={scorePath} fill="none"
                  stroke={color} strokeWidth="10" strokeLinecap="round"
                  style={{ filter: `drop-shadow(0 0 6px ${color}80)`, transition: 'all 1.5s ease' }} />
              )}

              {/* Center score */}
              <text x={cx} y={cy - 4} textAnchor="middle"
                fill={color} fontSize="38" fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
                style={{ transition: 'fill 0.5s' }}>
                {score !== null ? score : '—'}
              </text>
              <text x={cx} y={cy + 14} textAnchor="middle"
                fill="var(--text-dim)" fontSize="9" letterSpacing="0.1em">
                / 100
              </text>

              {/* Alert label */}
              <text x={cx} y={cy + 32} textAnchor="middle"
                fill={color} fontSize="8.5" fontWeight="700" letterSpacing="0.12em">
                {alertLabel.toUpperCase()}
              </text>

              {/* Scale labels */}
              <text x="22" y="122" fill="var(--text-dim)" fontSize="7">0</text>
              <text x="178" y="122" fill="var(--text-dim)" fontSize="7" textAnchor="end">100</text>
            </svg>
          </div>

          {/* Alert description */}
          {alertDesc && (
            <p style={{ fontSize: 10, color: 'var(--text-secondary)', textAlign: 'center',
              margin: '0 0 10px', lineHeight: 1.5, padding: '0 8px' }}>
              {alertDesc}
            </p>
          )}

          {/* Sub-score mini bars */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto' }}>
            {Object.values(subScores).map(sub => {
              const subColor = getScoreColor(sub.score)
              return (
                <div key={sub.label}>
                  <div className="flex justify-between items-center" style={{ marginBottom: 2 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-dim)', letterSpacing: '0.08em' }}>
                      {sub.icon} {sub.label.toUpperCase()}
                    </span>
                    <span style={{ fontSize: 9, fontFamily: 'JetBrains Mono, monospace', color: subColor }}>
                      {sub.score} <span style={{ color: 'var(--text-dim)' }}>{sub.weight_pct}</span>
                    </span>
                  </div>
                  <div style={{ height: 3, background: 'var(--bg-elevated)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${sub.score}%`, background: subColor,
                      borderRadius: 2, transition: 'width 1.2s ease', opacity: 0.85 }} />
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

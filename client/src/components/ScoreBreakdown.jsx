import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer } from 'recharts'

function getColor(score) {
  if (score >= 80) return '#22c55e'
  if (score >= 60) return '#eab308'
  if (score >= 40) return '#f97316'
  return '#ef4444'
}

function TrendArrow({ direction }) {
  if (!direction || direction === 'stable') return <span style={{ color: '#8fa3c8', fontSize: 10 }}>→</span>
  if (direction === 'improving') return <span style={{ color: '#22c55e', fontSize: 10 }}>↑</span>
  return <span style={{ color: '#f97316', fontSize: 10 }}>↓</span>
}

export default function ScoreBreakdown({ safetyData, loading }) {
  const subScores = safetyData?.sub_scores ?? {}
  const score = safetyData?.score ?? null

  const radarData = Object.values(subScores).map(s => ({
    subject: s.label.split(' ')[0],
    A: s.score,
    fullMark: 100
  }))

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-title">
        <span>📊</span> SCORE BREAKDOWN
      </div>

      {loading && !safetyData ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 38 }} />)}
        </div>
      ) : (
        <>
          {/* Radar chart */}
          {radarData.length > 0 && (
            <div style={{ height: 140, marginBottom: 6 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} margin={{ top: 8, right: 20, bottom: 8, left: 20 }}>
                  <PolarGrid stroke="#1e2d4d" />
                  <PolarAngleAxis dataKey="subject"
                    tick={{ fill: 'var(--text-dim)', fontSize: 8 }} />
                  <Radar name="Score" dataKey="A" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.15}
                    strokeWidth={1.5} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Factor rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
            {Object.values(subScores).map(sub => {
              const color = getColor(sub.score)
              const contribution = Math.round(sub.score * sub.weight)

              return (
                <div key={sub.label}
                  style={{ background: 'var(--bg-elevated)', borderRadius: 5, padding: '7px 9px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-primary)',
                        display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span>{sub.icon}</span>
                        {sub.label}
                        {sub.uncertain && (
                          <span style={{ fontSize: 8, color: '#fde047', background: 'rgba(234,179,8,0.12)',
                            padding: '1px 4px', borderRadius: 2 }}>
                            EST
                          </span>
                        )}
                        {sub.direction && <TrendArrow direction={sub.direction} />}
                      </div>
                      <div style={{ fontSize: 8.5, color: 'var(--text-dim)', marginTop: 1,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {sub.details}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                      <div style={{ fontSize: 17, fontWeight: 800, color,
                        fontFamily: 'JetBrains Mono, monospace', lineHeight: 1 }}>
                        {sub.score}
                      </div>
                      <div style={{ fontSize: 7.5, color: 'var(--text-dim)' }}>
                        ×{sub.weight_pct} = <span style={{ color }}>{contribution}pts</span>
                      </div>
                    </div>
                  </div>

                  {/* Score bar */}
                  <div style={{ height: 3, background: 'var(--bg-card)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${sub.score}%`, background: color,
                      borderRadius: 2, transition: 'width 1.2s ease' }} />
                  </div>
                </div>
              )
            })}
          </div>

          {/* Formula */}
          <div style={{ marginTop: 8, paddingTop: 7, borderTop: '1px solid var(--border-dim)',
            fontSize: 8, color: 'var(--text-dim)', fontFamily: 'JetBrains Mono, monospace' }}>
            Score = (NOTAM×30%) + (Route×30%) + (Airport×20%) + (News×15%) + (Trend×5%)
            {score !== null && (
              <span style={{ color: getColor(score), marginLeft: 6, fontWeight: 700 }}>
                = {score}/100
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}

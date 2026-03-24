import { formatDistanceToNow } from 'date-fns'

function RiskBadge({ tag }) {
  const classes = {
    HIGH: 'risk-high',
    MODERATE: 'risk-moderate',
    POSITIVE: 'risk-positive',
    NEUTRAL: 'risk-neutral'
  }
  const labels = { HIGH: '⚠ HIGH RISK', MODERATE: '◉ MODERATE', POSITIVE: '✓ POSITIVE', NEUTRAL: '– NEUTRAL' }
  return (
    <span className={classes[tag] ?? 'risk-neutral'}
      style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 3,
        letterSpacing: '0.08em', flexShrink: 0 }}>
      {labels[tag] ?? tag}
    </span>
  )
}

export default function NewsFeed({ newsData, loading }) {
  const items = newsData?.items ?? []
  const agg = newsData?.aggregate ?? {}

  const formatTime = (pub) => {
    try {
      return formatDistanceToNow(new Date(pub), { addSuffix: true })
    } catch {
      return pub ?? '—'
    }
  }

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-title">
        <span>📰</span> NEWS FEED — MIDDLE EAST
        {agg.high_risk > 0 && (
          <span style={{ marginLeft: 'auto', fontSize: 9, color: '#fca5a5',
            background: 'rgba(239,68,68,0.12)', padding: '1px 6px',
            borderRadius: 3, fontWeight: 700 }}>
            {agg.high_risk} HIGH RISK
          </span>
        )}
      </div>

      {/* Aggregate stats */}
      {agg.total > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
          <Stat label="Articles" value={agg.total} color="var(--text-secondary)" />
          <Stat label="High Risk" value={agg.high_risk} color="#fca5a5" />
          <Stat label="Moderate" value={agg.moderate_risk} color="#fdba74" />
          <Stat label="Positive" value={agg.positive ?? 0} color="#86efac" />
          <div style={{ marginLeft: 'auto', fontSize: 9, color: 'var(--text-dim)', display: 'flex', alignItems: 'center' }}>
            Sentiment: <SentimentBar score={agg.avg_sentiment} />
          </div>
        </div>
      )}

      {loading && !newsData ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 64 }} />)}
        </div>
      ) : (
        <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)', fontSize: 12, padding: 20 }}>
              No news data available
            </div>
          ) : items.map((item) => (
            <NewsCard key={item.id} item={item} formatTime={formatTime} />
          ))}
        </div>
      )}

      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-dim)',
        fontSize: 8.5, color: 'var(--text-dim)' }}>
        Sources: Al Jazeera · BBC Middle East · NYT · The Guardian
      </div>
    </div>
  )
}

function NewsCard({ item, formatTime }) {
  const borderColor = item.risk_tag === 'HIGH' ? '#ef4444'
    : item.risk_tag === 'MODERATE' ? '#f97316'
    : item.risk_tag === 'POSITIVE' ? '#22c55e'
    : 'var(--border-dim)'

  return (
    <a href={item.link} target="_blank" rel="noreferrer"
      style={{ textDecoration: 'none', display: 'block' }}>
      <div style={{
        background: 'var(--bg-elevated)',
        border: `1px solid var(--border-dim)`,
        borderLeft: `3px solid ${borderColor}`,
        borderRadius: 5, padding: '7px 9px',
        transition: 'background 0.15s',
        cursor: 'pointer'
      }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
        onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
      >
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginBottom: 4 }}>
          <RiskBadge tag={item.risk_tag} />
          <span style={{ fontSize: 8.5, color: 'var(--text-dim)', marginLeft: 'auto', flexShrink: 0 }}>
            {item.source}
          </span>
        </div>

        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)',
          lineHeight: 1.4, marginBottom: 3 }}>
          {item.title}
        </div>

        {item.summary && (
          <div style={{ fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.4,
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {item.summary}
          </div>
        )}

        <div style={{ marginTop: 4, fontSize: 9, color: 'var(--text-dim)', display: 'flex',
          justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{formatTime(item.published)}</span>
          {item.is_aviation_related && (
            <span style={{ color: '#60a5fa', fontSize: 8 }}>✈ AVIATION</span>
          )}
        </div>
      </div>
    </a>
  )
}

function Stat({ label, value, color }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <span style={{ fontSize: 14, fontWeight: 700, fontFamily: 'JetBrains Mono, monospace', color }}>
        {value}
      </span>
      <span style={{ fontSize: 8, color: 'var(--text-dim)', letterSpacing: '0.08em' }}>
        {label.toUpperCase()}
      </span>
    </div>
  )
}

function SentimentBar({ score }) {
  // score is typically -0.5 to +0.5, normalize to -1 to +1
  const clamped = Math.max(-1, Math.min(1, score ?? 0))
  const pct = (clamped + 1) / 2 * 100 // 0=negative, 50=neutral, 100=positive
  const color = pct > 55 ? '#22c55e' : pct < 45 ? '#ef4444' : '#eab308'

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
      <div style={{ width: 48, height: 4, background: 'var(--bg-elevated)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 2 }} />
      </div>
      <span style={{ color }}>{clamped >= 0 ? '↑' : '↓'}</span>
    </div>
  )
}

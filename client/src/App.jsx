import { useAutoRefresh } from './hooks/useAutoRefresh'
import Header from './components/Header'
import SafetyGauge from './components/SafetyGauge'
import ScoreBreakdown from './components/ScoreBreakdown'
import FlightMap from './components/FlightMap'
import RouteStatus from './components/RouteStatus'
import NotamPanel from './components/NotamPanel'
import NewsFeed from './components/NewsFeed'
import AdvisoryPanel from './components/AdvisoryPanel'
import StatusBar from './components/StatusBar'

export default function App() {
  const { data, loading, lastRefresh, countdownDisplay, refresh } = useAutoRefresh()

  const { safety, flights, notams, news, advisories, airportRisk, routeTrack, status } = data

  const score = safety?.data?.score ?? null
  const safetyData = safety?.data ?? null
  const flightsData = flights?.data ?? null
  const notamsData = notams?.data ?? null
  const newsData = news?.data ?? null
  const advisoriesData = advisories?.data ?? null
  const airportRiskData = airportRisk?.data ?? null
  const routeTrackData = routeTrack?.data ?? null
  const statusData = status ?? null

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column',
      background: 'var(--bg-primary)' }}>
      <Header
        lastRefresh={lastRefresh}
        countdownDisplay={countdownDisplay}
        onRefresh={refresh}
        loading={loading}
        score={score}
      />

      <main style={{ flex: 1, padding: '12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* Row 1: Safety Score + Map */}
        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 10, minHeight: 420 }}>
          <SafetyGauge safety={safetyData} loading={loading} />
          <FlightMap flightsData={flightsData} routeTrackData={routeTrackData} loading={loading} />
        </div>

        {/* Row 2: Score Breakdown + Route Status + Advisory */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, minHeight: 340 }}>
          <ScoreBreakdown safetyData={safetyData} loading={loading} />
          <RouteStatus flightsData={flightsData} loading={loading} />
          <AdvisoryPanel airportRiskData={airportRiskData} loading={loading} />
        </div>

        {/* Row 3: NOTAMs + News */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10, minHeight: 420 }}>
          <NotamPanel notamsData={notamsData} loading={loading} />
          <NewsFeed newsData={newsData} loading={loading} />
        </div>
      </main>

      <StatusBar statusData={statusData} loading={loading} />
    </div>
  )
}

import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'

const OSM_TILE = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

// Center between Delhi and Dubai — shows both legs clearly
const CENTER = [26, 62]
const ZOOM = 4

// Full itinerary: DEL → DXB (layover) → SFO
const DEL = { coords: [28.5562, 77.1000], icao: 'VIDP', city: 'New Delhi (DEL)' }
const DXB = { coords: [25.252777, 55.364444], icao: 'OMDB', city: 'Dubai (DXB)' }
const SFO = { coords: [37.61889, -122.37528], icao: 'KSFO', city: 'San Francisco (SFO)' }

// Conflict/risk zones to highlight
const RISK_ZONES = [
  { center: [15.5, 44.5], radius: 400000, label: 'Yemen Conflict Zone', color: '#ef4444' },
  { center: [32.4, 44.4], radius: 500000, label: 'Iraq Risk Zone', color: '#f97316' },
  { center: [32.0, 53.7], radius: 300000, label: 'Iran Airspace', color: '#f97316' }
]

function createPlaneIcon(heading, isEmirates) {
  const color = isEmirates ? '#60a5fa' : '#4a5f8a'
  const size = isEmirates ? 18 : 13
  const rotation = heading ?? 0

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" style="transform:rotate(${rotation}deg);display:block;filter:drop-shadow(0 0 3px ${color}80)">
    <path fill="${color}" d="M21 16l-9-4.58V6.5c0-.83-.67-1.5-1.5-1.5S9 5.67 9 6.5v4.92L3 16v2l9-2.5 9 2.5v-2z"/>
  </svg>`

  return L.divIcon({
    html: svg,
    className: 'plane-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  })
}

// type: 'departure' (green) | 'hub' (red) | 'destination' (steel blue)
function createAirportIcon(type) {
  const colors = { departure: '#22c55e', hub: '#C8102E', destination: '#4a88c8' }
  const color = colors[type] ?? '#4a5f8a'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14">
    <circle cx="12" cy="12" r="8" fill="${color}" opacity="0.85" stroke="${color}" stroke-width="2"/>
    <circle cx="12" cy="12" r="3" fill="white"/>
  </svg>`
  return L.divIcon({ html: svg, className: 'plane-marker', iconSize: [14, 14], iconAnchor: [7, 7] })
}

// Great circle approximation with configurable arc direction.
// arcAmount > 0 = northward bow (realistic for westbound polar routes: DXB→SFO)
// arcAmount = 0 = straight line (realistic for DEL→DXB — goes over Pakistan, avoids Iran)
function greatCirclePoints(from, to, numPoints = 60, arcAmount = 0) {
  const points = []
  for (let i = 0; i <= numPoints; i++) {
    const t = i / numPoints
    const lat = from[0] + (to[0] - from[0]) * t
    const lng = from[1] + (to[1] - from[1]) * t
    const arc = Math.sin(t * Math.PI) * arcAmount
    points.push([lat + arc, lng])
  }
  return points
}

function MapBoundsController() {
  const map = useMap()
  useEffect(() => {
    map.setView(CENTER, ZOOM)
  }, [])
  return null
}

export default function FlightMap({ flightsData, routeTrackData, loading }) {
  const flights = flightsData?.regional ?? []
  const emirates = flightsData?.emirates ?? []
  const total = flightsData?.total_count ?? 0
  const ekCount = flightsData?.emirates_count ?? 0

  // Use real published routing waypoints from server when available.
  // Fallback: straight line for DEL→DXB (still correct — avoids Iran), arc for DXB→SFO.
  const delToDxbPath = useMemo(() =>
    routeTrackData?.del_dxb ?? greatCirclePoints(DEL.coords, DXB.coords, 60, 0),
    [routeTrackData?.del_dxb]
  )
  const dxbToSfoPath = useMemo(() =>
    routeTrackData?.dxb_sfo ?? greatCirclePoints(DXB.coords, SFO.coords, 60, 7),
    [routeTrackData?.dxb_sfo]
  )

  const routeSource = routeTrackData?.del_dxb_source ?? 'loading...'
  const isLive = routeTrackData?.live_captured ?? false

  return (
    <div className="panel h-full flex flex-col" style={{ minHeight: 380, padding: 0, overflow: 'hidden' }}>
      {/* Map header */}
      <div style={{ padding: '10px 14px 8px', borderBottom: '1px solid var(--border-dim)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
        <div className="panel-title" style={{ margin: 0 }}>
          <span className="live-dot" />
          LIVE FLIGHT RADAR — DEL → DXB → SFO
        </div>
        <div style={{ display: 'flex', gap: 12, fontSize: 10, color: 'var(--text-dim)' }}>
          <span style={{ color: '#60a5fa' }}>
            ✈ {ekCount} Emirates
          </span>
          <span>{total} total flights</span>
        </div>
      </div>

      {/* Map */}
      <div style={{ flex: 1, position: 'relative' }}>
        <MapContainer
          center={CENTER}
          zoom={ZOOM}
          style={{ height: '100%', width: '100%', minHeight: 320 }}
          zoomControl={true}
          attributionControl={false}
        >
          <MapBoundsController />

          <TileLayer url={OSM_TILE} attribution={ATTRIBUTION} />

          {/* Leg 1: DEL → DXB (green dashed) */}
          <Polyline
            positions={delToDxbPath}
            pathOptions={{ color: '#22c55e', weight: 1.5, dashArray: '4 6', opacity: 0.5 }}
          />

          {/* Leg 2: DXB → SFO (blue dashed) */}
          <Polyline
            positions={dxbToSfoPath}
            pathOptions={{ color: '#3b82f6', weight: 1.5, dashArray: '4 6', opacity: 0.4 }}
          />

          {/* DEL — departure */}
          <Marker position={DEL.coords} icon={createAirportIcon('departure')}>
            <Popup>
              <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 160 }}>
                <div style={{ fontWeight: 700, color: '#22c55e', marginBottom: 4 }}>
                  ✈ Indira Gandhi Intl (VIDP)
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>
                  Departure · New Delhi, India
                </div>
              </div>
            </Popup>
          </Marker>

          {/* DXB — layover hub */}
          <Marker position={DXB.coords} icon={createAirportIcon('hub')}>
            <Popup>
              <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 160 }}>
                <div style={{ fontWeight: 700, color: '#C8102E', marginBottom: 4 }}>
                  ✈ Dubai International (OMDB)
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>
                  Layover Hub · {ekCount} active Emirates flights in region
                </div>
              </div>
            </Popup>
          </Marker>

          {/* SFO — final destination */}
          <Marker position={SFO.coords} icon={createAirportIcon('destination')}>
            <Popup>
              <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 160 }}>
                <div style={{ fontWeight: 700, color: '#4a88c8', marginBottom: 4 }}>
                  ✈ San Francisco Intl (KSFO)
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>
                  Final Destination · San Francisco, CA
                </div>
              </div>
            </Popup>
          </Marker>

          {/* Live flight markers - non-Emirates (dimmer) */}
          {flights.filter(f => !f.is_emirates && !f.on_ground).slice(0, 80).map(f => (
            <Marker
              key={f.icao24}
              position={[f.latitude, f.longitude]}
              icon={createPlaneIcon(f.heading, false)}
            >
              <Popup>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, minWidth: 140 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{f.callsign || 'Unknown'}</div>
                  <div style={{ color: 'var(--text-secondary)' }}>{f.country}</div>
                  {f.altitude_ft && <div>Alt: {f.altitude_ft.toLocaleString()} ft</div>}
                  {f.velocity_kts && <div>Speed: {f.velocity_kts} kts</div>}
                  {f.heading !== null && <div>HDG: {Math.round(f.heading)}°</div>}
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Emirates flights (highlighted) */}
          {emirates.filter(f => !f.on_ground).map(f => (
            <Marker
              key={f.icao24 + '-ek'}
              position={[f.latitude, f.longitude]}
              icon={createPlaneIcon(f.heading, true)}
              zIndexOffset={1000}
            >
              <Popup>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, minWidth: 180 }}>
                  <div style={{ fontWeight: 700, color: '#60a5fa', marginBottom: 4 }}>
                    ✈ {f.callsign}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: 11 }}>
                    Emirates Airlines · UAE
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 8px', fontSize: 11 }}>
                    {f.altitude_ft && <><span style={{ color: 'var(--text-dim)' }}>Altitude</span><span>{f.altitude_ft.toLocaleString()} ft</span></>}
                    {f.velocity_kts && <><span style={{ color: 'var(--text-dim)' }}>Speed</span><span>{f.velocity_kts} kts</span></>}
                    {f.heading !== null && <><span style={{ color: 'var(--text-dim)' }}>Heading</span><span>{Math.round(f.heading)}°</span></>}
                    <span style={{ color: 'var(--text-dim)' }}>Phase</span><span style={{ textTransform: 'capitalize' }}>{f.phase}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Loading overlay */}
        {loading && !flightsData && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(7,11,20,0.7)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 500 }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Loading flight data...</div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div style={{ padding: '6px 14px', borderTop: '1px solid var(--border-dim)',
        display: 'flex', gap: 14, fontSize: 9, color: 'var(--text-dim)', flexShrink: 0, flexWrap: 'wrap' }}>
        <span><span style={{ color: '#22c55e' }}>●</span> DEL departure</span>
        <span><span style={{ color: '#C8102E' }}>●</span> DXB layover</span>
        <span><span style={{ color: '#4a88c8' }}>●</span> SFO destination</span>
        <span><span style={{ color: '#22c55e' }}>- -</span> DEL→DXB leg</span>
        <span><span style={{ color: '#3b82f6' }}>- -</span> DXB→SFO leg</span>
        <span><span style={{ color: '#60a5fa' }}>▶</span> Emirates flight</span>
        <span style={{ marginLeft: 'auto', color: isLive ? '#22c55e' : 'var(--text-dim)',
          fontWeight: isLive ? 600 : 400 }}>
          Route: {isLive ? '● Live ADS-B' : 'EK511 published routing'} · Flights: OpenSky ADS-B
        </span>
      </div>
    </div>
  )
}

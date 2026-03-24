# Emirates Airspace Safety Monitor

A live dashboard tracking the safety of the **DEL → DXB → SFO** flight corridor. Built to cut through geopolitical noise and give an honest, aviation-specific risk read — not a travel advisory, not media panic. Real data, weighted properly.

![Safety Score](https://img.shields.io/badge/score-dynamic-blue) ![Stack](https://img.shields.io/badge/stack-React%20%2B%20Node-61dafb) ![Data](https://img.shields.io/badge/data-OpenSky%20%7C%20FAA%20%7C%20RSS-green)

---

## What it does

- **Live safety score (0–100)** across 5 weighted factors built on a rubric that separates airspace risk from ground risk
- **Interactive flight map** — real ADS-B positions from OpenSky, actual EK511/EK513 routing via Pakistan FIR (not over Iran), risk zone overlays
- **NOTAM alerts** for the corridors that matter: Saudi, Jordan, Turkey, India, Pakistan FIRs
- **DXB layover risk panel** — distinct from "danger to visit UAE" — focused on airport vicinity incidents, Houthi activity, FCDO threat level
- **Aviation-specific news feed** — filtered from 5 RSS sources, strips out diplomatic noise, surfaces actual airspace events
- **7-day escalation trend** — direction of travel matters as much as the current reading
- **Auto-refresh** every 1–5 minutes depending on data type

---

## Safety Score Rubric

> The core design principle: **danger to visit ≠ danger to overfly ≠ danger during layover.** These are three different questions and should be scored separately.

| Factor | Weight | What it measures |
|---|---|---|
| **NOTAM Corridor Risk** | 30% | Active NOTAMs on the actual flight corridors (Saudi/Jordan/Turkey/Pakistan FIRs), not just the broader region |
| **Airline Route Activity** | 30% | Are Emirates and peer carriers actually flying? Airlines pull routes within hours of genuine threats — revealed preference from people with billions on the line |
| **Airport Layover Safety** | 20% | DXB-specific: recent attacks near the airport, Houthi drone activity targeting UAE, FCDO threat classification. Airside dampener applied (terminal exposure < city exposure) |
| **Aviation-Specific News** | 15% | Tightly filtered: airspace closures, route suspensions, aircraft incidents — not general conflict reporting |
| **Escalation Trend** | 5% | 7-day rolling score trajectory. Stable elevated tension ≠ rapidly deteriorating situation |

**Score bands:**
- `80–100` — NORMAL (green)
- `60–79` — MONITOR (yellow)
- `40–59` — ELEVATED (orange)
- `0–39` — CRITICAL (red)

> US State Dept travel advisories are intentionally **excluded** from the score. They answer "should I visit this country" — irrelevant for a 3-hour airside layover or an overflight.

---

## Data Sources

| Source | What's used | Auth required |
|---|---|---|
| [OpenSky Network](https://opensky-network.org) | Live ADS-B flight positions, Emirates flight count, route tracking | None |
| [FAA NOTAM API](https://notams.faa.gov) | NOTAMs for UAE, Saudi, Jordan, Turkey, India, Pakistan, Iraq FIRs | None |
| [Al Jazeera RSS](https://www.aljazeera.com/xml/rss/all.xml) | Middle East news feed | None |
| [BBC Middle East RSS](https://feeds.bbci.co.uk) | News feed | None |
| [NYT Middle East RSS](https://rss.nytimes.com) | News feed | None |
| [The Guardian RSS](https://www.theguardian.com/world/middleeast/rss) | News feed | None |
| [UK FCDO](https://www.gov.uk/foreign-travel-advice/united-arab-emirates) | UAE-specific threat classification for DXB layover scoring | None |

**No API keys required.** Everything runs on public endpoints.

---

## Stack

**Backend** — Node.js + Express (port `3001`)
- `express` — REST API
- `axios` — external API calls
- `node-cron` — scheduled data refreshes (flights: 1min, NOTAMs/news: 5min)
- `rss-parser` — news ingestion
- `cheerio` — NOTAM HTML parsing
- `sentiment` — news risk classification

**Frontend** — React + Vite (port `5173` dev / `4173` preview)
- `react-leaflet` + `leaflet` — interactive flight map
- `recharts` — score charts
- `tailwindcss` — dark theme UI
- `date-fns` — timestamps

---

## Running locally

**1. Install dependencies**
```bash
npm run install:all
```

**2. Start both servers**
```bash
npm run dev
```

That's it. Opens on `http://localhost:5173`.

The client proxies all `/api/*` requests to the server at `3001` — no CORS issues, no env config needed.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start both server + client with hot reload |
| `npm run dev:server` | Server only (port 3001) |
| `npm run dev:client` | Client only (port 5173) |
| `npm run start` | Production mode (built client + server) |
| `npm run install:all` | Install root + server + client dependencies |

---

## Project structure

```
emirati/
├── server/
│   ├── index.js              # Express app + API routes
│   ├── scheduler.js          # Cron jobs for data refresh
│   ├── cache.js              # In-memory cache layer
│   └── services/
│       ├── safetyScore.js    # Core scoring engine
│       ├── opensky.js        # Live flight data
│       ├── notam.js          # NOTAM fetching + parsing
│       ├── news.js           # RSS aggregation + sentiment
│       ├── airportRisk.js    # DXB layover risk scoring
│       ├── routeTrack.js     # DEL→DXB→SFO route waypoints
│       ├── advisories.js     # UK FCDO advisory scraper
│       └── trend.js          # 7-day escalation trend
└── client/
    └── src/
        ├── App.jsx
        ├── components/
        │   ├── SafetyGauge.jsx     # Main score arc
        │   ├── ScoreBreakdown.jsx  # Per-factor detail
        │   ├── FlightMap.jsx       # Live Leaflet map
        │   ├── RouteStatus.jsx     # Westbound flight count
        │   ├── NotamPanel.jsx      # NOTAM alerts
        │   ├── AdvisoryPanel.jsx   # DXB layover panel
        │   ├── NewsFeed.jsx        # Filtered news feed
        │   └── Header.jsx          # Refresh + status
        └── hooks/
            └── useAutoRefresh.js   # Polling logic
```

---

## Context

Built for a personal trip: **DEL → DXB (3hr layover) → SFO**, mid-April 2026, during a period of elevated Iran-US tensions. The goal was an honest instrument, not a reassuring one — something that would actually move when things get worse and stay calm when media noise isn't matched by operational reality.

The rubric was designed around one key insight: **if Emirates is flying, that tells you more than any news article.** Airlines have risk departments. They pulled Iran overflights in 2020 within hours. Route activity being 100% during peak tension is a strong signal.

---

## Caveats

- NOTAM data falls back to static known-state if the FAA API is unavailable — shown as `ESTIMATED` in the UI
- Route track for DEL→DXB uses actual ICAO routing waypoints (via Pakistan FIR/Arabian Sea) when live ADS-B capture misses the flight window
- News sentiment is imperfect — it filters aggressively for aviation-specific events but can still be noisy during high-volume news cycles
- Score history resets on server restart (stored in `server/data/scoreHistory.json`)

import * as cache from '../cache.js';
import { recordScore, getEscalationTrend } from './trend.js';

/*
  EMIRATES AIRSPACE SAFETY SCORE RUBRIC  (v2)
  ═══════════════════════════════════════════════════════════════════
  Route: DEL → DXB (3-hr layover) → SFO
  Scale: 0-100 (100 = completely safe, 0 = extremely dangerous)
  Updated: every 5 minutes via scheduler

  Design principles:
  1. Corridor-specific: only FIRs on the actual flight path matter
  2. Airspace risk ≠ ground visit risk (travel advisories removed)
  3. Revealed preference: what airlines are actually doing > stated risk
  4. Aviation events only for news: geopolitical noise filtered out
  5. Trend: stable elevated tension ≠ rapidly deteriorating situation

  ┌──────────────────────────────────────────────────────────────────┐
  │  FACTOR 1: CORRIDOR NOTAMs              Weight: 30%             │
  │  FIRs on route: VIDP, OPKR, OMDB, OEDF/OEJN (Saudi), ORBI     │
  │  Iran (OIIX) & Yemen (OYYI) are nearby but NOT on route        │
  │                                                                  │
  │  Base: 100 pts                                                   │
  │  CRITICAL NOTAM on corridor:  -30 pts each                      │
  │  WARNING NOTAM on corridor:   -12 pts each                      │
  │  ADVISORY NOTAM:               -3 pts each                      │
  │  NOTAMs on off-corridor FIRs (Iran/Yemen): half penalty        │
  │  Static fallback: max 70 pts (uncertainty cap)                  │
  ├──────────────────────────────────────────────────────────────────┤
  │  FACTOR 2: AIRLINE ROUTE ACTIVITY       Weight: 30%             │
  │  Source: OpenSky Network real-time ADS-B                        │
  │                                                                  │
  │  3+ westbound Emirates at cruise:  100 pts                      │
  │  1-2 westbound Emirates:            80 pts                      │
  │  Emirates airborne, not westbound:  65 pts                      │
  │  No Emirates detected:              35 pts                      │
  │                                                                  │
  │  Revealed preference: airlines pull routes within hours         │
  │  of genuine airspace threats (as seen Ukraine Feb 2022)         │
  ├──────────────────────────────────────────────────────────────────┤
  │  FACTOR 3: AIRPORT / LAYOVER SAFETY     Weight: 20%             │
  │  Source: news filtered for DXB/UAE airport attacks + UK FCDO   │
  │                                                                  │
  │  Answers: "How safe is a 3-hr airside layover at DXB?"         │
  │  Airside dampener applied (inside terminal = lower exposure)    │
  │  See airportRisk.js for full scoring logic                      │
  ├──────────────────────────────────────────────────────────────────┤
  │  FACTOR 4: AVIATION-SPECIFIC NEWS       Weight: 15%             │
  │  Only actual airspace events — NOT general geopolitical news    │
  │                                                                  │
  │  Triggers: airspace closed, airline suspends route, airport     │
  │  attacked, aircraft shot down, FIR closed, reroute announced   │
  │                                                                  │
  │  Base: 100 pts                                                   │
  │  Aviation-specific risk event: -20 pts each (max 5)            │
  ├──────────────────────────────────────────────────────────────────┤
  │  FACTOR 5: ESCALATION TREND             Weight: 5%              │
  │  Source: 7-day rolling safety score history                     │
  │                                                                  │
  │  Improving  (score rising >5 pts):  85–100 pts                 │
  │  Stable     (score ±5 pts):          70 pts                    │
  │  Deteriorating (score falling >5):   35 pts                    │
  │  Rapid deterioration (>15 pts drop): 10 pts                    │
  └──────────────────────────────────────────────────────────────────┘

  ALERT LEVELS:
  ■ 80-100  GREEN   "Normal Operations — Safe to fly"
  ■ 60-79   YELLOW  "Monitor Closely — Minor concerns"
  ■ 40-59   ORANGE  "Elevated Risk — Review before booking"
  ■  0-39   RED     "Critical Advisory — Strongly reconsider"

  NOTE: Travel advisories deliberately excluded — they measure
  "danger to visit a country" not "danger to overfly/transit it".
*/

// ICAO FIR codes that are ON the DEL→DXB→SFO flight corridors
const CORRIDOR_FIRS = new Set(['VIDP', 'OPKR', 'OMDB', 'OMAA', 'OOMS', 'OEDF', 'OEJN', 'ORBI'])

export async function computeSafetyScore() {
  const newsData    = cache.get('news').data;
  const notamsData  = cache.get('notams').data;
  const flightsData = cache.get('flights').data;
  const riskData    = cache.get('airport_risk').data;

  // ── FACTOR 1: CORRIDOR NOTAM SUB-SCORE ───────────────────────────
  let notamScore = 65;
  let notamDetails = 'Using standing regional advisories';
  let notamUncertain = true;

  if (notamsData?.notams?.length > 0) {
    const notams = notamsData.notams;
    notamUncertain = notamsData.source === 'static';

    let deduction = 0;
    for (const n of notams) {
      const onCorridor = CORRIDOR_FIRS.has(n.location);
      const multiplier = onCorridor ? 1.0 : 0.4; // off-corridor = reduced impact
      if (n.severity === 'CRITICAL')   deduction += 30 * multiplier;
      else if (n.severity === 'WARNING')  deduction += 12 * multiplier;
      else if (n.severity === 'ADVISORY') deduction += 3 * multiplier;
    }

    notamScore = 100 - deduction;
    notamScore = Math.max(0, Math.min(100, notamScore));

    if (notamUncertain) notamScore = Math.min(notamScore, 70);

    const critCorridor = notams.filter(n => n.severity === 'CRITICAL' && CORRIDOR_FIRS.has(n.location)).length;
    const critOther = notams.filter(n => n.severity === 'CRITICAL' && !CORRIDOR_FIRS.has(n.location)).length;
    notamDetails = notamUncertain
      ? `${critCorridor} corridor-critical, ${critOther} nearby-critical (estimated)`
      : `${critCorridor} corridor-critical NOTAMs`;
  }

  // ── FACTOR 2: AIRLINE ROUTE ACTIVITY ─────────────────────────────
  let routeScore = 50;
  let routeDetails = 'Awaiting flight data';

  if (flightsData) {
    const emiratesFlights = flightsData.emirates ?? [];
    const westbound = flightsData.emirates_westbound ?? [];

    if (westbound.length >= 3) {
      routeScore = 100;
      routeDetails = `${westbound.length} Emirates flights westbound at cruise — routes fully active`;
    } else if (westbound.length >= 1) {
      routeScore = 80;
      routeDetails = `${westbound.length} Emirates westbound flight(s) confirmed`;
    } else if (emiratesFlights.filter(f => !f.on_ground).length > 0) {
      routeScore = 65;
      routeDetails = `Emirates airborne in region, no westbound detected`;
    } else {
      routeScore = 35;
      routeDetails = `No active Emirates flights detected (may reflect time of day)`;
    }
  }

  // ── FACTOR 3: AIRPORT / LAYOVER SAFETY ───────────────────────────
  let airportScore = 75; // fallback if service hasn't run yet
  let airportDetails = 'DXB layover risk (3-hr airside)';

  if (riskData) {
    airportScore = riskData.score ?? 75;
    const parts = [];
    if (riskData.recent_attack_days !== null) parts.push(`last incident ${riskData.recent_attack_days}d ago`);
    if (riskData.houthi_rhetoric) parts.push('Houthi rhetoric active');
    if (riskData.fcdo_threat !== 'UNKNOWN') parts.push(`FCDO: ${riskData.fcdo_threat}`);
    airportDetails = parts.length > 0 ? parts.join(' · ') : 'DXB airside — standard operations';
  }

  // ── FACTOR 4: AVIATION-SPECIFIC NEWS ─────────────────────────────
  let newsScore = 85; // optimistic default — general tension ≠ aviation risk
  let newsDetails = 'No aviation-specific events detected';

  if (newsData?.aggregate) {
    const aviSpecific = Math.min(newsData.aggregate.aviation_specific_risk ?? 0, 5);
    newsScore = 100 - (aviSpecific * 20);
    newsScore = Math.max(0, Math.min(100, newsScore));
    newsDetails = aviSpecific > 0
      ? `${aviSpecific} aviation-specific risk event(s) in news`
      : 'No airspace closures / route suspensions in news';
  }

  // ── FACTOR 5: ESCALATION TREND ───────────────────────────────────
  const trendResult = getEscalationTrend();
  const trendScore = trendResult.trendScore;
  const trendDetails = trendResult.readings < 3
    ? `Building history (${trendResult.readings} readings)`
    : `${trendResult.direction === 'improving' ? '↑' : trendResult.direction === 'deteriorating' ? '↓' : '→'} ${trendResult.direction} (Δ${trendResult.delta > 0 ? '+' : ''}${trendResult.delta} pts over last readings)`;

  // ── COMPOSITE SCORE ───────────────────────────────────────────────
  const composite =
    (notamScore   * 0.30) +
    (routeScore   * 0.30) +
    (airportScore * 0.20) +
    (newsScore    * 0.15) +
    (trendScore   * 0.05);

  const score = Math.round(composite);

  // Record to history for future trend computation
  recordScore(score);

  // ── ALERT LEVEL ───────────────────────────────────────────────────
  let alert, alertLabel, alertDescription;
  if (score >= 80) {
    alert = 'NORMAL';
    alertLabel = 'Normal Operations';
    alertDescription = 'Emirates flights operating normally. Standard travel precautions apply.';
  } else if (score >= 60) {
    alert = 'MONITOR';
    alertLabel = 'Monitor Closely';
    alertDescription = 'Minor regional concerns detected. Stay updated on advisories before departure.';
  } else if (score >= 40) {
    alert = 'ELEVATED';
    alertLabel = 'Elevated Risk';
    alertDescription = 'Notable risk factors present. Review advisories carefully and monitor news.';
  } else {
    alert = 'CRITICAL';
    alertLabel = 'Critical Advisory';
    alertDescription = 'Significant safety concerns in the region. Strongly consider delaying travel.';
  }

  cache.set('safety', {
    score,
    alert,
    alert_label: alertLabel,
    alert_description: alertDescription,
    sub_scores: {
      notam: {
        score: Math.round(notamScore),
        weight: 0.30,
        weight_pct: '30%',
        label: 'Corridor NOTAMs',
        details: notamDetails,
        uncertain: notamUncertain,
        icon: '⚠️'
      },
      route: {
        score: Math.round(routeScore),
        weight: 0.30,
        weight_pct: '30%',
        label: 'Route Activity',
        details: routeDetails,
        icon: '✈️'
      },
      airport: {
        score: Math.round(airportScore),
        weight: 0.20,
        weight_pct: '20%',
        label: 'Airport Layover (DXB)',
        details: airportDetails,
        icon: '🏛️'
      },
      news: {
        score: Math.round(newsScore),
        weight: 0.15,
        weight_pct: '15%',
        label: 'Aviation News',
        details: newsDetails,
        icon: '📡'
      },
      trend: {
        score: Math.round(trendScore),
        weight: 0.05,
        weight_pct: '5%',
        label: 'Escalation Trend',
        details: trendDetails,
        direction: trendResult.direction,
        icon: '📈'
      }
    },
    computed_at: Date.now()
  });

  console.log(`[Safety v2] Score: ${score}/100 (${alertLabel}) | NOTAM:${Math.round(notamScore)} Route:${Math.round(routeScore)} Airport:${Math.round(airportScore)} News:${Math.round(newsScore)} Trend:${Math.round(trendScore)}`);
}

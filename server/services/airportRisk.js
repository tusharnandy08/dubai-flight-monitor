import axios from 'axios';
import * as cache from '../cache.js';

/*
  AIRPORT / LAYOVER RISK — DXB SPECIFIC
  ════════════════════════════════════════════════════════════════
  Answers: "How safe is a 3-hour airside layover at Dubai (DXB)?"

  This is deliberately separate from travel advisory data (which
  answers "should I visit UAE?") — that is a different question.

  The user is airside (inside the terminal). Key risk factors:
  ─ Has Dubai airport or a UAE airport been physically struck recently?
  ─ Are Iran-proxy / Houthi groups actively threatening UAE?
  ─ Does UK FCDO (more granular than US State Dept) flag a
    "high threat from terrorism" specific to UAE airports?

  Scoring (0–100):
    Base: 85  (DXB is hardened critical infrastructure, heavily secured)
    Airside dampener applied at end: × 0.75
    (inside terminal = significantly less exposed than city infrastructure)

  Deductions:
    -25  Known attack within 30 days near UAE airport or Abu Dhabi
    -15  Attack within 31–90 days
    -12  Active Houthi/IRGC-proxy threat rhetoric specifically targeting UAE
    -10  UK FCDO "high threat from terrorism" language for UAE
    -8   News mentions of Houthi drone/missile intercepted over UAE recently
*/

// Airport-specific threat keywords — much narrower than general news
const AIRPORT_THREAT_KEYWORDS = [
  'dubai airport', 'dxb airport', 'abu dhabi airport', 'omdb', 'omaa',
  'uae airport attack', 'dubai struck', 'abu dhabi struck',
  'houthi uae', 'houthi dubai', 'houthi abu dhabi',
  'missile uae', 'drone uae', 'drone dubai', 'missile dubai',
  'iran attack uae', 'attack emirates airport'
]

const HOUTHI_UAE_RHETORIC = [
  'houthi warn uae', 'houthi threat uae', 'houthi target uae',
  'yemen missile uae', 'houthi uae target', 'houthi threatens emirates'
]

const RECENT_ATTACK_KEYWORDS = [
  'abu dhabi oil', 'musaffah', 'ruwais', 'al dhafra', 'airport explosion',
  'airport attacked', 'terminal fire', 'airport closed emergency'
]

async function fetchFCDOThreatLevel() {
  try {
    const { data: html } = await axios.get(
      'https://www.gov.uk/foreign-travel-advice/united-arab-emirates',
      { timeout: 10000, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SafetyMonitor/1.0)' } }
    )
    const lower = html.toLowerCase()
    if (lower.includes('high threat from terrorism')) return 'HIGH'
    if (lower.includes('some threat from terrorism')) return 'SOME'
    if (lower.includes('low threat from terrorism')) return 'LOW'
    return 'UNKNOWN'
  } catch {
    return 'UNKNOWN'
  }
}

export async function fetchAirportRisk() {
  // Use already-cached news rather than making redundant HTTP requests
  const newsCache = cache.get('news')
  const newsItems = newsCache?.data?.items ?? []

  const lower = (s) => (s ?? '').toLowerCase()

  // Check cached news for DXB-specific threats
  let recentAttackDays = null
  let houthiRhetoricFound = false
  let interceptFound = false

  for (const item of newsItems) {
    const text = lower(item.title) + ' ' + lower(item.summary)
    const pubDate = item.published ? new Date(item.published) : null
    const daysAgo = pubDate ? Math.floor((Date.now() - pubDate.getTime()) / 86400000) : 999

    const isAttackNews = RECENT_ATTACK_KEYWORDS.some(k => text.includes(k)) ||
      AIRPORT_THREAT_KEYWORDS.some(k => text.includes(k))

    if (isAttackNews && (recentAttackDays === null || daysAgo < recentAttackDays)) {
      recentAttackDays = daysAgo
    }

    if (HOUTHI_UAE_RHETORIC.some(k => text.includes(k))) {
      houthiRhetoricFound = true
    }

    if ((text.includes('intercept') || text.includes('drone shot')) &&
        (text.includes('uae') || text.includes('dubai') || text.includes('abu dhabi'))) {
      interceptFound = true
    }
  }

  // Fetch UK FCDO threat level (more specific than US State Dept)
  const fcdoThreat = await fetchFCDOThreatLevel()

  // ── Scoring ────────────────────────────────────────────────────
  let score = 85 // base: DXB is a hardened, heavily secured airport

  if (recentAttackDays !== null) {
    if (recentAttackDays <= 30) score -= 25
    else if (recentAttackDays <= 90) score -= 15
  }

  if (houthiRhetoricFound) score -= 12
  if (interceptFound) score -= 8
  if (fcdoThreat === 'HIGH') score -= 10
  else if (fcdoThreat === 'SOME') score -= 4

  // Airside dampener: inside terminal is significantly less exposed than city/infrastructure
  score = Math.round(score * 0.75 + 25) // dampens risk, floors it at 25 for catastrophic events
  score = Math.max(0, Math.min(100, score))

  const threatLevel = score >= 75 ? 'LOW' : score >= 55 ? 'MODERATE' : score >= 35 ? 'HIGH' : 'CRITICAL'

  cache.set('airport_risk', {
    score,
    threat_level: threatLevel,
    fcdo_threat: fcdoThreat,
    recent_attack_days: recentAttackDays,
    houthi_rhetoric: houthiRhetoricFound,
    intercept_reported: interceptFound,
    airside_note: 'Score applies to airside layover only. City/infrastructure risk is higher.',
    timestamp: Date.now()
  })

  console.log(`[AirportRisk] DXB layover score: ${score}/100 (${threatLevel}) | FCDO:${fcdoThreat} | Attack:${recentAttackDays ?? 'none'}d ago`)
}

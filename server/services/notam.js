import axios from 'axios';
import * as cache from '../cache.js';

// UAE + Gulf region + DEL→DXB corridor ICAO airport/FIR codes
// VIDP = Delhi/India North FIR, OPKR = Karachi/Pakistan FIR (on DEL→DXB flight path)
const LOCATIONS = ['OMDB', 'OMAA', 'OOMS', 'OEDF', 'OEJN', 'ORBI', 'VIDP', 'OPKR'];

// Known active static NOTAMs / permanent warnings for the region (as of early 2026)
const STATIC_NOTAMS = [
  {
    id: 'STATIC-IRAN-001',
    location: 'OIIX',
    type: 'AIRSPACE',
    severity: 'CRITICAL',
    summary: 'Iranian airspace: Multiple TFRs active due to military activity. Verify current NOTAMs before flight.',
    raw: 'STATIC ADVISORY - Iran FIR active restrictions. Check ICAO for current status.',
    issued: '2025-01-01T00:00:00Z',
    expires: null,
    is_static: true,
    source_note: 'Standing advisory based on ongoing regional situation'
  },
  {
    id: 'STATIC-IRAQ-001',
    location: 'ORBB',
    type: 'AIRSPACE',
    severity: 'WARNING',
    summary: 'Iraq FIR (Baghdad): Temporary airspace restrictions may be active. Monitor NOTAM service.',
    raw: 'STATIC ADVISORY - Iraq FIR periodic TFRs. Verify with ICAO NOTAMs.',
    issued: '2025-01-01T00:00:00Z',
    expires: null,
    is_static: true,
    source_note: 'Standing advisory'
  },
  {
    id: 'STATIC-YEMEN-001',
    location: 'OYYI',
    type: 'AIRSPACE',
    severity: 'CRITICAL',
    summary: 'Yemen FIR: Airspace closed / high risk. Most airlines avoid Yemeni airspace entirely.',
    raw: 'STATIC ADVISORY - Yemen FIR closed/high risk.',
    issued: '2021-01-01T00:00:00Z',
    expires: null,
    is_static: true,
    source_note: 'Ongoing conflict - airspace closed to commercial traffic'
  },
  {
    id: 'STATIC-UAE-001',
    location: 'OMDB',
    type: 'INFO',
    severity: 'INFO',
    summary: 'Dubai (OMDB): Normal operations. UAE airspace managed by GCAA. DXB operating normally.',
    raw: 'STATIC INFO - UAE airspace normal operations.',
    issued: new Date().toISOString(),
    expires: null,
    is_static: true,
    source_note: 'Base state - verify current at aim.gcaa.gov.ae'
  },
  {
    id: 'STATIC-INDIA-001',
    location: 'VIDP',
    type: 'INFO',
    severity: 'INFO',
    summary: 'India FIR (Delhi): Normal commercial operations. No active restrictions on DEL→DXB corridor.',
    raw: 'STATIC INFO - India North FIR normal operations. Verify at AAI AIS India.',
    issued: '2025-01-01T00:00:00Z',
    expires: null,
    is_static: true,
    source_note: 'DEL→DXB corridor — generally low risk'
  },
  {
    id: 'STATIC-PAKISTAN-001',
    location: 'OPKR',
    type: 'INFO',
    severity: 'INFO',
    summary: 'Pakistan FIR (Karachi): Open to commercial traffic. DEL→DXB routes transit Karachi FIR.',
    raw: 'STATIC INFO - Pakistan FIR open. Verify at CAA Pakistan.',
    issued: '2025-01-01T00:00:00Z',
    expires: null,
    is_static: true,
    source_note: 'DEL→DXB corridor'
  },
  {
    id: 'STATIC-GCAA-NOTE',
    location: 'ALL',
    type: 'ADVISORY',
    severity: 'ADVISORY',
    summary: 'Live NOTAM data: Check GCAA AIM (aim.gcaa.gov.ae) and ICAO NOTAMweb for current UAE NOTAMs.',
    raw: 'For authoritative NOTAMs, use official sources.',
    issued: new Date().toISOString(),
    expires: null,
    is_static: true,
    source_note: 'System advisory'
  }
];

export async function fetchNotams() {
  // Try fetching from multiple sources
  const liveNotams = await tryFetchLiveNotams();

  const finalNotams = liveNotams.length > 0
    ? [...liveNotams, ...STATIC_NOTAMS.slice(0, 2)] // mix live with key static advisories
    : STATIC_NOTAMS;

  const source = liveNotams.length > 0 ? 'mixed' : 'static';

  const critical = finalNotams.filter(n => n.severity === 'CRITICAL').length;
  const warning = finalNotams.filter(n => n.severity === 'WARNING').length;

  cache.set('notams', {
    notams: finalNotams,
    source,
    count: finalNotams.length,
    critical_count: critical,
    warning_count: warning,
    locations: LOCATIONS,
    timestamp: Date.now()
  });

  console.log(`[NOTAMs] Loaded ${finalNotams.length} NOTAMs (source: ${source})`);
}

async function tryFetchLiveNotams() {
  const results = [];

  // Try FAA's public NOTAM search (may or may not work)
  for (const icao of ['OMDB', 'OMAA']) {
    try {
      const url = 'https://www.notams.faa.gov/PilotWeb/notamRetrievalByICAOAction.do';
      const params = {
        method: 'displayByICAOs',
        reportType: 'RAW',
        formatType: 'ICAO',
        retrieveLocId: icao,
        actionType: 'notamRetrievalByICAOs'
      };
      const { data: html } = await axios.get(url, {
        params,
        timeout: 12000,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SafetyMonitor/1.0)' }
      });

      // Parse NOTAM text blocks from HTML
      const notamPattern = /([A-Z]\d{4}\/\d{2}\s+NOTAM[NRC][^\r\n]*(?:\r?\n(?![A-Z]\d{4}\/\d{2})[^\r\n]*)*)/g;
      const matches = html.match(notamPattern) || [];

      for (const match of matches.slice(0, 10)) {
        results.push(parseNotamText(match.trim(), icao));
      }
    } catch {
      // Silent fail - we have static fallback
    }
  }

  return results.filter(n => n.summary.length > 10);
}

function parseNotamText(text, location) {
  const idMatch = text.match(/([A-Z]\d{4}\/\d{2})/);
  const eMatch = text.match(/E\)\s*([^\nF)G)]+)/s);
  const bMatch = text.match(/B\)\s*(\d{10})/);
  const cMatch = text.match(/C\)\s*(\d{10}|PERM)/);

  const rawUpper = text.toUpperCase();
  let severity = 'INFO';
  if (/PROHIBITED|DANGER|CLOSED|SHOOT|WEAPON|MISSILE|NO[ -]FLY/.test(rawUpper)) severity = 'CRITICAL';
  else if (/RESTRICTED|TFR|TEMPORARY|LIMITED|CAUTION/.test(rawUpper)) severity = 'WARNING';
  else if (/ADVISORY|NOTICE|MONITOR/.test(rawUpper)) severity = 'ADVISORY';

  return {
    id: idMatch?.[1] ?? `LIVE-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    location,
    type: 'NOTAM',
    severity,
    summary: (eMatch?.[1]?.trim() ?? text.slice(0, 200)).replace(/\s+/g, ' '),
    raw: text,
    issued: bMatch?.[1] ? parseNotamDate(bMatch[1]) : new Date().toISOString(),
    expires: cMatch?.[1] && cMatch[1] !== 'PERM' ? parseNotamDate(cMatch[1]) : null,
    is_static: false
  };
}

function parseNotamDate(str) {
  if (!str || str.length !== 10) return null;
  const yr = '20' + str.slice(0, 2);
  const mo = str.slice(2, 4);
  const dy = str.slice(4, 6);
  const hr = str.slice(6, 8);
  const mn = str.slice(8, 10);
  return `${yr}-${mo}-${dy}T${hr}:${mn}:00Z`;
}

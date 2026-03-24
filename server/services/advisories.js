import axios from 'axios';
import * as cheerio from 'cheerio';
import * as cache from '../cache.js';

// Countries along DXB→USA routes, ordered by importance to safety score
const ADVISORY_TARGETS = [
  {
    country: 'United Arab Emirates',
    flag: '🇦🇪',
    slug: 'united-arab-emirates-travel-advisory',
    weight: 1.0,
    region: 'departure'
  },
  {
    country: 'Iran',
    flag: '🇮🇷',
    slug: 'iran-travel-advisory',
    weight: 0.9,
    region: 'nearby'
  },
  {
    country: 'Saudi Arabia',
    flag: '🇸🇦',
    slug: 'saudi-arabia-travel-advisory',
    weight: 0.8,
    region: 'overfly'
  },
  {
    country: 'Iraq',
    flag: '🇮🇶',
    slug: 'iraq-travel-advisory',
    weight: 0.7,
    region: 'nearby'
  },
  {
    country: 'Oman',
    flag: '🇴🇲',
    slug: 'oman-travel-advisory',
    weight: 0.6,
    region: 'overfly'
  },
  {
    country: 'Jordan',
    flag: '🇯🇴',
    slug: 'jordan-travel-advisory',
    weight: 0.5,
    region: 'overfly'
  },
  {
    country: 'Israel',
    flag: '🇮🇱',
    slug: 'israel-west-bank-and-gaza-travel-advisory',
    weight: 0.6,
    region: 'nearby'
  },
  {
    country: 'Yemen',
    flag: '🇾🇪',
    slug: 'yemen-travel-advisory',
    weight: 0.7,
    region: 'nearby'
  }
];

const BASE_URL = 'https://travel.state.gov/content/travel/en/traveladvisories/traveladvisories';

const LEVEL_TEXT_MAP = {
  1: 'Exercise Normal Precautions',
  2: 'Exercise Increased Caution',
  3: 'Reconsider Travel',
  4: 'Do Not Travel'
};

// Known levels as fallback (based on publicly known advisories, March 2026)
const KNOWN_FALLBACK_LEVELS = {
  'United Arab Emirates': 1,
  'Iran': 4,
  'Saudi Arabia': 2,
  'Iraq': 4,
  'Oman': 1,
  'Jordan': 2,
  'Israel': 3,
  'Yemen': 4
};

export async function fetchAdvisories() {
  const results = [];

  for (const target of ADVISORY_TARGETS) {
    let level = KNOWN_FALLBACK_LEVELS[target.country] ?? 2;
    let levelText = LEVEL_TEXT_MAP[level];
    let lastUpdated = 'See travel.state.gov';
    let scraped = false;

    try {
      const url = `${BASE_URL}/${target.slug}.html`;
      const { data: html } = await axios.get(url, {
        timeout: 12000,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SafetyDashboard/1.0)' },
        maxRedirects: 5
      });

      const $ = cheerio.load(html);
      const bodyText = $.text();

      // Try multiple patterns to find level
      const patterns = [
        /Level\s+(\d)\s*[:\s—–-]\s*([^\n.]{5,60})/i,
        /Do Not Travel/i,
        /Reconsider Travel/i,
        /Exercise Increased Caution/i,
        /Exercise Normal Precautions/i
      ];

      const levelMatch = bodyText.match(/Level\s+(\d)/i);
      if (levelMatch) {
        level = parseInt(levelMatch[1]);
        levelText = LEVEL_TEXT_MAP[level] ?? levelText;
        scraped = true;
      }

      // Try to find last updated date
      const updatedMatch = bodyText.match(/(?:Last Updated|Updated)[:\s]+([A-Za-z]+ \d+,?\s*\d{4})/i);
      if (updatedMatch) lastUpdated = updatedMatch[1].trim();

    } catch (err) {
      console.warn(`[Advisories] Scrape failed for ${target.country}: ${err.message}`);
    }

    results.push({
      country: target.country,
      flag: target.flag,
      region: target.region,
      weight: target.weight,
      level,
      level_text: levelText,
      last_updated: lastUpdated,
      scraped,
      url: `${BASE_URL}/${target.slug}.html`
    });
  }

  // Weighted advisory risk score (0-100, higher = more dangerous)
  // Level 1=0 risk, 2=25 risk, 3=60 risk, 4=100 risk
  const LEVEL_RISK = { 1: 0, 2: 25, 3: 60, 4: 100 };
  const totalWeight = results.reduce((s, r) => s + r.weight, 0);
  const weightedRiskScore = results.reduce((s, r) => {
    return s + ((LEVEL_RISK[r.level] ?? 25) * r.weight);
  }, 0) / totalWeight;

  // Convert risk score to safety score (inverted)
  const advisorySafetyScore = Math.round(100 - weightedRiskScore);

  cache.set('advisories', {
    advisories: results,
    weighted_risk_score: Math.round(weightedRiskScore),
    advisory_safety_score: advisorySafetyScore,
    timestamp: Date.now()
  });

  console.log(`[Advisories] Loaded ${results.length} advisories. Risk score: ${Math.round(weightedRiskScore)}`);
}

import RSSParser from 'rss-parser';
import Sentiment from 'sentiment';
import * as cache from '../cache.js';

const parser = new RSSParser({
  timeout: 12000,
  customFields: { item: ['media:content', 'media:thumbnail'] }
});

const sentiment = new Sentiment();

const FEEDS = [
  { url: 'https://www.aljazeera.com/xml/rss/all.xml', source: 'Al Jazeera' },
  { url: 'https://rss.nytimes.com/services/xml/rss/nyt/MiddleEast.xml', source: 'NYT Middle East' },
  { url: 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml', source: 'BBC Middle East' },
  { url: 'https://www.theguardian.com/world/middleeast/rss', source: 'The Guardian' },
  { url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', source: 'NYT World' }
];

// Words that signal aviation/safety risk
const HIGH_RISK_KEYWORDS = [
  'airspace', 'no-fly', 'no fly', 'closure', 'closed airspace',
  'missile', 'attack', 'war', 'bomb', 'drone strike', 'intercept',
  'shoot down', 'air strike', 'airstrike', 'explosion near airport',
  'flight ban', 'aviation ban', 'airlines suspend', 'route suspend',
  'conflict zone', 'emergency declaration'
];

const MODERATE_RISK_KEYWORDS = [
  'tension', 'military', 'escalat', 'threat', 'restrict',
  'sanction', 'blockade', 'protest', 'unrest', 'confrontation',
  'deploy', 'warning issued', 'embassy evacuate', 'cease', 'ceasefire violated',
  'strike', 'shelling', 'combat'
];

const SAFE_KEYWORDS = [
  'peace deal', 'ceasefire', 'agreement', 'diplomatic solution',
  'resume flight', 'open airspace', 'normal operation', 'de-escalat'
];

const AVIATION_KEYWORDS = [
  'flight', 'airline', 'airport', 'aircraft', 'aviation',
  'emirates', 'etihad', 'airspace', 'pilot', 'runway', 'faa', 'icao'
];

// Aviation-SPECIFIC events only — used for the tighter news safety score
// General geopolitical tension (e.g. "Iran nuclear talks") does NOT count here
const AVIATION_SPECIFIC_RISK_KEYWORDS = [
  'airspace closed', 'airspace closure', 'flight ban', 'no-fly zone',
  'airlines suspend', 'airline suspend', 'route suspend', 'reroute',
  'airport attack', 'airport struck', 'airport closed emergency',
  'missile intercept airport', 'runway closed', 'fir closed',
  'aircraft shot', 'shoot down', 'aviation ban', 'air corridor closed'
];

export async function fetchNews() {
  const allItems = [];

  for (const feed of FEEDS) {
    try {
      const result = await parser.parseURL(feed.url);
      const items = (result.items || []).slice(0, 20);

      for (const item of items) {
        const titleText = item.title ?? '';
        const bodyText = item.contentSnippet ?? item.summary ?? '';
        const fullText = `${titleText} ${bodyText}`.toLowerCase();

        // Sentiment analysis
        const sentimentResult = sentiment.analyze(`${titleText} ${bodyText}`);

        // Risk classification
        const isHighRisk = HIGH_RISK_KEYWORDS.some(k => fullText.includes(k));
        const isModRisk = MODERATE_RISK_KEYWORDS.some(k => fullText.includes(k));
        const isPositive = SAFE_KEYWORDS.some(k => fullText.includes(k));
        const isAviationRelated = AVIATION_KEYWORDS.some(k => fullText.includes(k));

        // Skip completely irrelevant items
        const isRelevant = isHighRisk || isModRisk || isAviationRelated ||
          fullText.includes('iran') || fullText.includes('dubai') ||
          fullText.includes('uae') || fullText.includes('gulf') ||
          fullText.includes('yemen') || fullText.includes('israel') ||
          fullText.includes('iraq');

        if (!isRelevant) continue;

        let riskTag = 'NEUTRAL';
        if (isHighRisk) riskTag = 'HIGH';
        else if (isModRisk) riskTag = 'MODERATE';
        else if (isPositive) riskTag = 'POSITIVE';

        // Aviation-specific flag: only true if it's an actual airspace/route event
        const isAviationSpecificRisk = AVIATION_SPECIFIC_RISK_KEYWORDS.some(k => fullText.includes(k));

        allItems.push({
          id: item.guid ?? item.link ?? `${feed.source}-${Date.now()}-${Math.random()}`,
          title: titleText,
          summary: bodyText.slice(0, 350),
          link: item.link,
          source: feed.source,
          published: item.pubDate ?? item.isoDate,
          sentiment_score: sentimentResult.score,
          sentiment_comparative: sentimentResult.comparative,
          risk_tag: riskTag,
          is_aviation_related: isAviationRelated,
          is_aviation_specific_risk: isAviationSpecificRisk
        });
      }
    } catch (err) {
      console.warn(`[News] Feed failed for ${feed.source}:`, err.message);
    }
  }

  // De-duplicate by title similarity
  const seen = new Set();
  const deduped = allItems.filter(item => {
    const key = item.title.toLowerCase().slice(0, 40);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort: HIGH risk first, then MODERATE, then by date
  const riskOrder = { HIGH: 0, MODERATE: 1, NEUTRAL: 2, POSITIVE: 3 };
  deduped.sort((a, b) => {
    const riskDiff = (riskOrder[a.risk_tag] ?? 2) - (riskOrder[b.risk_tag] ?? 2);
    if (riskDiff !== 0) return riskDiff;
    return new Date(b.published ?? 0) - new Date(a.published ?? 0);
  });

  const highRiskCount = deduped.filter(i => i.risk_tag === 'HIGH').length;
  const moderateRiskCount = deduped.filter(i => i.risk_tag === 'MODERATE').length;
  const positiveCount = deduped.filter(i => i.risk_tag === 'POSITIVE').length;
  const aviationSpecificRiskCount = deduped.filter(i => i.is_aviation_specific_risk).length;

  const avgSentiment = deduped.length > 0
    ? deduped.reduce((s, i) => s + i.sentiment_comparative, 0) / deduped.length
    : 0;

  // News risk score: 0-100 (higher = more dangerous in the news)
  const newsRiskScore = Math.min(100, Math.max(0,
    (highRiskCount * 15) +
    (moderateRiskCount * 5) +
    Math.max(0, -avgSentiment * 20) -
    (positiveCount * 5)
  ));

  cache.set('news', {
    items: deduped.slice(0, 40),
    aggregate: {
      total: deduped.length,
      high_risk: highRiskCount,
      moderate_risk: moderateRiskCount,
      positive: positiveCount,
      avg_sentiment: parseFloat(avgSentiment.toFixed(3)),
      news_risk_score: Math.round(newsRiskScore),
      aviation_specific_risk: aviationSpecificRiskCount
    },
    timestamp: Date.now()
  });

  console.log(`[News] Loaded ${deduped.length} articles. HIGH:${highRiskCount} MOD:${moderateRiskCount} POS:${positiveCount} AVI-SPECIFIC:${aviationSpecificRiskCount}`);
}

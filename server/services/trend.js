import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const HISTORY_PATH = join(__dirname, '../data/scoreHistory.json');
const MAX_ENTRIES = 14;

function readHistory() {
  try {
    return JSON.parse(readFileSync(HISTORY_PATH, 'utf8'));
  } catch {
    return [];
  }
}

function writeHistory(history) {
  try {
    writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2));
  } catch (err) {
    console.warn('[Trend] Could not write score history:', err.message);
  }
}

export function recordScore(score) {
  const history = readHistory();
  history.push({ timestamp: Date.now(), score });

  // Keep only the most recent MAX_ENTRIES
  const pruned = history.slice(-MAX_ENTRIES);
  writeHistory(pruned);
}

export function getEscalationTrend() {
  const history = readHistory();

  if (history.length < 2) {
    return { trendScore: 70, direction: 'stable', delta: 0, readings: history.length }
  }

  // Compare average of latest 3 vs. previous 3–6
  const recent = history.slice(-3).map(h => h.score)
  const older = history.slice(-6, -3).map(h => h.score)

  const recentAvg = recent.reduce((s, v) => s + v, 0) / recent.length
  const olderAvg = older.length > 0
    ? older.reduce((s, v) => s + v, 0) / older.length
    : recentAvg // no comparison data yet

  const delta = Math.round(recentAvg - olderAvg)

  let trendScore, direction
  if (delta > 15) {
    trendScore = 100; direction = 'improving'
  } else if (delta > 5) {
    trendScore = 85; direction = 'improving'
  } else if (delta >= -5) {
    trendScore = 70; direction = 'stable'
  } else if (delta >= -15) {
    trendScore = 35; direction = 'deteriorating'
  } else {
    trendScore = 10; direction = 'deteriorating'
  }

  return { trendScore, direction, delta, readings: history.length }
}

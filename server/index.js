import express from 'express';
import cors from 'cors';
import { initScheduler } from './scheduler.js';
import * as cache from './cache.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:4173'] }));
app.use(express.json());

// Generic route handler factory
function cacheRoute(key) {
  return (req, res) => {
    const entry = cache.get(key);
    res.json({
      ...entry,
      key,
      served_at: Date.now()
    });
  };
}

app.get('/api/flights', cacheRoute('flights'));
app.get('/api/notams', cacheRoute('notams'));
app.get('/api/news', cacheRoute('news'));
app.get('/api/advisories', cacheRoute('advisories')); // kept for backwards compat
app.get('/api/airport-risk', cacheRoute('airport_risk'));
app.get('/api/route-track', cacheRoute('route_track'));
app.get('/api/safety', cacheRoute('safety'));

app.get('/api/status', (req, res) => {
  const status = cache.getAll();
  res.json({
    server: 'ok',
    uptime: process.uptime(),
    sources: status,
    timestamp: Date.now()
  });
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', ts: Date.now() }));

app.listen(PORT, () => {
  console.log(`\n🛩️  Emirates Safety Server running on port ${PORT}`);
  console.log(`   API: http://localhost:${PORT}/api/safety\n`);
});

initScheduler();

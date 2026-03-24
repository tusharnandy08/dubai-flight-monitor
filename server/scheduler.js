import cron from 'node-cron';
import { fetchFlights } from './services/opensky.js';
import { fetchNotams } from './services/notam.js';
import { fetchNews } from './services/news.js';
import { fetchAirportRisk } from './services/airportRisk.js';
import { fetchRouteTrack } from './services/routeTrack.js';
import { computeSafetyScore } from './services/safetyScore.js';

export async function initScheduler() {
  console.log('[Scheduler] Starting initial data fetch...');

  // Initial load: fetch all data sources in parallel, then compute score
  await Promise.allSettled([
    fetchFlights(),
    fetchNotams(),
    fetchNews()
  ]);

  // Airport risk depends on news cache; route track depends on flights cache
  await fetchAirportRisk();
  await fetchRouteTrack();
  await computeSafetyScore();
  console.log('[Scheduler] Initial data fetch complete.');

  // Refresh flights every minute — also attempt live route track capture
  cron.schedule('*/1 * * * *', async () => {
    await fetchFlights();
    await fetchRouteTrack(); // captures live EK511 positions if flight is up
    await computeSafetyScore();
  });

  // Refresh news, NOTAMs, airport risk every 5 minutes
  cron.schedule('*/5 * * * *', async () => {
    await Promise.allSettled([fetchNotams(), fetchNews()]);
    await fetchAirportRisk(); // depends on fresh news
    await computeSafetyScore();
    console.log('[Scheduler] Full refresh complete.');
  });
}

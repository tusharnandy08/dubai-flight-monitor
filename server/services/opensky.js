import axios from 'axios';
import * as cache from '../cache.js';

// Gulf + Arabian Peninsula + Indian subcontinent bounding box (covers DEL→DXB corridor)
// Extended lomax to 80 to properly include Delhi (VIDP at 77.1°E)
const BOUNDS = { lamin: 12, lomin: 38, lamax: 42, lomax: 80 };

const FIELDS = [
  'icao24', 'callsign', 'origin_country', 'time_position', 'last_contact',
  'longitude', 'latitude', 'baro_altitude', 'on_ground', 'velocity',
  'true_track', 'vertical_rate', 'sensors', 'geo_altitude', 'squawk', 'spi', 'position_source'
];

// Emirates ICAO prefix is UAE (e.g., UAE201 = EK201)
const EMIRATES_PREFIXES = ['UAE'];
const GULF_AIRLINES = ['UAE', 'ETD', 'QTR', 'SVA', 'GFA', 'OMA', 'FDB', 'RXA'];

export async function fetchFlights() {
  try {
    const url = 'https://opensky-network.org/api/states/all';
    const { data } = await axios.get(url, {
      params: BOUNDS,
      timeout: 15000,
      headers: { 'Accept': 'application/json' }
    });

    const flights = (data.states || [])
      .filter(s => s[5] !== null && s[6] !== null && s[1] !== null)
      .map(s => {
        const obj = {};
        FIELDS.forEach((f, i) => { obj[f] = s[i]; });
        const callsign = obj.callsign?.trim() ?? '';
        const isEmirates = EMIRATES_PREFIXES.some(p => callsign.startsWith(p));
        const isGulfAirline = GULF_AIRLINES.some(p => callsign.startsWith(p));

        return {
          icao24: obj.icao24,
          callsign,
          country: obj.origin_country,
          longitude: obj.longitude,
          latitude: obj.latitude,
          altitude_m: obj.baro_altitude,
          altitude_ft: obj.baro_altitude ? Math.round(obj.baro_altitude * 3.28084) : null,
          velocity_kts: obj.velocity ? Math.round(obj.velocity * 1.944) : null,
          heading: obj.true_track,
          vertical_rate: obj.vertical_rate,
          on_ground: obj.on_ground,
          squawk: obj.squawk,
          is_emirates: isEmirates,
          is_gulf: isGulfAirline,
          last_contact: obj.last_contact,
          // Classify flight phase
          phase: obj.on_ground ? 'ground' : obj.baro_altitude > 25000 ? 'cruise' : obj.baro_altitude > 5000 ? 'climb_descent' : 'low'
        };
      });

    // Westbound Emirates flights (likely DXB → USA/Europe)
    const emiratesWestbound = flights.filter(f =>
      f.is_emirates &&
      !f.on_ground &&
      f.heading !== null &&
      f.heading > 240 &&
      f.heading < 360 &&
      f.altitude_ft > 25000
    );

    cache.set('flights', {
      regional: flights,
      emirates: flights.filter(f => f.is_emirates),
      emirates_westbound: emiratesWestbound,
      gulf_airlines: flights.filter(f => f.is_gulf),
      total_count: flights.length,
      emirates_count: flights.filter(f => f.is_emirates).length,
      timestamp: data.time,
      bounds: BOUNDS
    });

    console.log(`[OpenSky] Fetched ${flights.length} flights, ${flights.filter(f => f.is_emirates).length} Emirates`);
  } catch (err) {
    console.error('[OpenSky] Fetch failed:', err.message);
    const existing = cache.get('flights');
    cache.set('flights', existing.data, err.message);
  }
}

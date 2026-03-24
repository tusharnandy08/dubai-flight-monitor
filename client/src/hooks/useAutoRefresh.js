import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'

const REFRESH_INTERVAL = 5 * 60 * 1000 // 5 minutes

export function useAutoRefresh() {
  const [data, setData] = useState({
    safety: null,
    flights: null,
    notams: null,
    news: null,
    advisories: null,
    airportRisk: null,
    routeTrack: null,
    status: null
  })
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState({})
  const [lastRefresh, setLastRefresh] = useState(null)
  const [countdown, setCountdown] = useState(REFRESH_INTERVAL)
  const lastRefreshRef = useRef(null)

  const fetchAll = useCallback(async () => {
    const results = await Promise.allSettled([
      axios.get('/api/safety'),
      axios.get('/api/flights'),
      axios.get('/api/notams'),
      axios.get('/api/news'),
      axios.get('/api/advisories'),
      axios.get('/api/airport-risk'),
      axios.get('/api/route-track'),
      axios.get('/api/status')
    ])

    const keys = ['safety', 'flights', 'notams', 'news', 'advisories', 'airportRisk', 'routeTrack', 'status']
    const newData = {}
    const newErrors = {}

    results.forEach((result, i) => {
      if (result.status === 'fulfilled') {
        newData[keys[i]] = result.value.data
      } else {
        newErrors[keys[i]] = result.reason?.message ?? 'Unknown error'
      }
    })

    setData(prev => ({ ...prev, ...newData }))
    setErrors(newErrors)
    setLoading(false)

    const now = Date.now()
    setLastRefresh(now)
    lastRefreshRef.current = now
    setCountdown(REFRESH_INTERVAL)
  }, [])

  // Initial load + interval
  useEffect(() => {
    fetchAll()
    const interval = setInterval(fetchAll, REFRESH_INTERVAL)
    return () => clearInterval(interval)
  }, [fetchAll])

  // Countdown tick
  useEffect(() => {
    const tick = setInterval(() => {
      if (lastRefreshRef.current) {
        const elapsed = Date.now() - lastRefreshRef.current
        setCountdown(Math.max(0, REFRESH_INTERVAL - elapsed))
      }
    }, 1000)
    return () => clearInterval(tick)
  }, [])

  const countdownSec = Math.ceil(countdown / 1000)
  const countdownMin = Math.floor(countdownSec / 60)
  const countdownSecRem = countdownSec % 60

  return {
    data,
    loading,
    errors,
    lastRefresh,
    countdown,
    countdownDisplay: `${countdownMin}:${String(countdownSecRem).padStart(2, '0')}`,
    refresh: fetchAll
  }
}

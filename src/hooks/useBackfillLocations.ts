import { useState, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { reverseGeocodeCoords } from '@/lib/geocode'

interface BackfillProgress {
  total: number
  done: number
  updated: number
  failed: number
}

interface BackfillStats {
  withGps: number
  withCountry: number
  needsBackfill: number
}

export function useBackfillLocations() {
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<BackfillProgress | null>(null)
  const [stats, setStats] = useState<BackfillStats | null>(null)
  const cancelRef = useRef(false)

  const checkStats = useCallback(async () => {
    // Count assets with GPS
    const { count: withGps } = await supabase
      .from('assets')
      .select('id', { count: 'exact', head: true })
      .not('latitude', 'is', null)
      .eq('is_trashed', false)

    // Count assets with GPS AND country filled
    const { count: withCountry } = await supabase
      .from('assets')
      .select('id', { count: 'exact', head: true })
      .not('latitude', 'is', null)
      .not('country', 'is', null)
      .neq('country', '')
      .eq('is_trashed', false)

    const gps = withGps ?? 0
    const country = withCountry ?? 0
    setStats({ withGps: gps, withCountry: country, needsBackfill: gps - country })
  }, [])

  const start = useCallback(async () => {
    setRunning(true)
    cancelRef.current = false

    try {
      // Fetch assets with GPS but no country (handle both null AND empty string)
      const PAGE = 1000
      const assets: { id: string; latitude: number; longitude: number }[] = []
      let from = 0

      while (true) {
        // country IS NULL
        const { data: nullData, error: e1 } = await supabase
          .from('assets')
          .select('id, latitude, longitude')
          .not('latitude', 'is', null)
          .not('longitude', 'is', null)
          .is('country', null)
          .eq('is_trashed', false)
          .range(from, from + PAGE - 1)

        if (e1) throw e1
        if (nullData) assets.push(...(nullData as typeof assets))
        if (!nullData || nullData.length < PAGE) break
        from += PAGE
      }

      // Also fetch where country = '' (empty string)
      from = 0
      while (true) {
        const { data: emptyData, error: e2 } = await supabase
          .from('assets')
          .select('id, latitude, longitude')
          .not('latitude', 'is', null)
          .not('longitude', 'is', null)
          .eq('country', '')
          .eq('is_trashed', false)
          .range(from, from + PAGE - 1)

        if (e2) throw e2
        if (emptyData) assets.push(...(emptyData as typeof assets))
        if (!emptyData || emptyData.length < PAGE) break
        from += PAGE
      }

      // Deduplicate asset IDs
      const seen = new Set<string>()
      const unique = assets.filter(a => {
        if (seen.has(a.id)) return false
        seen.add(a.id)
        return true
      })

      // Group assets by rounded coord key (~111m) so we call Nominatim
      // once per cluster and bulk-update all assets sharing that location.
      const groups = new Map<string, { lat: number; lon: number; ids: string[] }>()
      for (const a of unique) {
        const key = `${a.latitude.toFixed(3)}|${a.longitude.toFixed(3)}`
        const existing = groups.get(key)
        if (existing) existing.ids.push(a.id)
        else groups.set(key, { lat: a.latitude, lon: a.longitude, ids: [a.id] })
      }

      setProgress({ total: unique.length, done: 0, updated: 0, failed: 0 })
      let done = 0
      let updated = 0
      let failed = 0

      const UPDATE_BATCH = 500

      for (const group of groups.values()) {
        if (cancelRef.current) break

        try {
          const geo = await reverseGeocodeCoords(group.lat, group.lon)
          if (geo && (geo.city || geo.country)) {
            for (let j = 0; j < group.ids.length; j += UPDATE_BATCH) {
              const batch = group.ids.slice(j, j + UPDATE_BATCH)
              const { error } = await supabase
                .from('assets')
                .update({ city: geo.city, country: geo.country })
                .in('id', batch)
              if (error) failed += batch.length
              else updated += batch.length
            }
          } else {
            failed += group.ids.length
          }
        } catch {
          failed += group.ids.length
        }

        done += group.ids.length
        setProgress({ total: unique.length, done, updated, failed })
      }

      // Refresh stats after completion
      await checkStats()
    } finally {
      setRunning(false)
    }
  }, [checkStats])

  const cancel = useCallback(() => {
    cancelRef.current = true
  }, [])

  return { running, progress, stats, start, cancel, checkStats }
}

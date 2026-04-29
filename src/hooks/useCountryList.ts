import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export function useCountryList(): string[] {
  const { data } = useQuery({
    queryKey: ['country-list'],
    queryFn: async () => {
      const { data, error } = await (supabase as unknown as {
        rpc: (fn: string) => Promise<{ data: { country: string }[] | null; error: unknown }>
      }).rpc('get_distinct_asset_countries')
      if (error) throw error
      return (data ?? []).map((row) => row.country)
    },
    staleTime: 5 * 60 * 1000,
  })
  return data ?? []
}

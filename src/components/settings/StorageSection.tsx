import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { HardDrive } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { t } from '@/lib/i18n'

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

interface StorageStats {
  totalBytes: number
  photoCount: number
  videoCount: number
}

export function StorageSection() {
  const [stats, setStats] = useState<StorageStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchStats() {
      const PAGE_SIZE = 1000
      const allData: { file_size_bytes: number | null; mime_type: string | null }[] = []
      let from = 0

      while (true) {
        const { data, error } = await supabase
          .from('assets')
          .select('file_size_bytes, mime_type')
          .eq('is_trashed', false)
          .range(from, from + PAGE_SIZE - 1)

        if (error) {
          console.error('Failed to fetch storage stats:', error)
          setIsLoading(false)
          return
        }
        if (!data || data.length === 0) break

        allData.push(...data)
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      const totalBytes = allData.reduce((sum, a) => sum + (a.file_size_bytes || 0), 0)
      const photoCount = allData.filter(a => a.mime_type?.startsWith('image/')).length
      const videoCount = allData.filter(a => a.mime_type?.startsWith('video/')).length

      setStats({ totalBytes, photoCount, videoCount })
      setIsLoading(false)
    }

    fetchStats()
  }, [])

  // Visual cap at 10GB for the progress bar
  const maxBytes = 10 * 1024 * 1024 * 1024
  const percentage = stats ? Math.min((stats.totalBytes / maxBytes) * 100, 100) : 0

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <HardDrive className="h-4 w-4" />
          {t.settings.storage.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t.settings.storage.calculating}</p>
        ) : stats ? (
          <>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold">{formatBytes(stats.totalBytes)}</span>
              <span className="text-sm text-muted-foreground">{t.settings.storage.used}</span>
            </div>

            <div className="h-2 w-full rounded-full bg-muted">
              <div
                className="h-2 rounded-full bg-primary transition-[width] duration-300 ease-out"
                style={{ width: `${Math.max(percentage, 1)}%` }}
              />
            </div>

            <div className="flex gap-2">
              <Badge variant="secondary">{stats.photoCount} {t.settings.storage.photos}</Badge>
              {stats.videoCount > 0 && (
                <Badge variant="secondary">{stats.videoCount} {t.settings.storage.videos}</Badge>
              )}
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}

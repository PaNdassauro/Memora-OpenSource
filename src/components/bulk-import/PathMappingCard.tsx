import { useMemo } from 'react'
import { FolderTree } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useBulkImportStore } from '@/stores/bulkImportStore'
import type { PathMapping } from '@/stores/bulkImportStore'
import { t } from '@/lib/i18n'

function LevelSelect({
  label,
  value,
  folderLevels,
  onChange,
}: {
  label: string
  value: number | null
  folderLevels: string[][]
  onChange: (v: number | null) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm font-medium shrink-0">{label}</span>
      <Select
        value={value === null ? '__none__' : String(value)}
        onValueChange={(v) => onChange(v === '__none__' ? null : Number(v))}
      >
        <SelectTrigger className="w-[220px] h-8 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">{t.bulkImport.noneLevel}</SelectItem>
          {folderLevels.map((samples, i) => (
            <SelectItem key={i} value={String(i)}>
              {t.bulkImport.level} {i + 1} — {samples.slice(0, 3).join(', ')}
              {samples.length > 3 ? ', …' : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function PathMappingCard() {
  const { pathMapping, folderLevels, maxDepth, zipStructure, setPathMapping } =
    useBulkImportStore()

  if (maxDepth === 0) return null

  const sampleEntry = useMemo(() =>
    zipStructure?.entries.reduce((best, e) =>
      e.folderParts.length > best.folderParts.length ? e : best
    ), [zipStructure])

  const update = (patch: Partial<PathMapping>) =>
    setPathMapping({ ...pathMapping, ...patch })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <FolderTree className="h-4 w-4" />
          {t.bulkImport.pathMapping}
        </CardTitle>
        <p className="text-xs text-muted-foreground mt-1">{t.bulkImport.pathMappingHint}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Example path visualization */}
        {sampleEntry && (
          <div>
            <p className="text-[11px] text-muted-foreground mb-1.5">{t.bulkImport.detectedExample}</p>
            <div className="flex items-center gap-1.5 overflow-x-auto rounded-lg bg-white/5 p-3 font-mono text-xs">
              {sampleEntry.folderParts.map((part, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <span className="rounded bg-white/10 px-2 py-0.5 shrink-0">
                    <span className="text-muted-foreground text-[10px] mr-1">{i + 1}.</span>
                    {part}
                  </span>
                  <span className="text-muted-foreground">/</span>
                </span>
              ))}
              <span className="text-muted-foreground truncate">{sampleEntry.filename}</span>
            </div>
          </div>
        )}

        {/* Level selectors */}
        <div className="space-y-3">
          <LevelSelect
            label={t.bulkImport.countryLabel}
            value={pathMapping.countryLevel}
            folderLevels={folderLevels}
            onChange={(v) => update({ countryLevel: v })}
          />
          <LevelSelect
            label={t.bulkImport.cityLabel}
            value={pathMapping.cityLevel}
            folderLevels={folderLevels}
            onChange={(v) => update({ cityLevel: v })}
          />
          <div>
            <LevelSelect
              label={t.bulkImport.albumName}
              value={pathMapping.albumLevel}
              folderLevels={folderLevels}
              onChange={(v) => update({ albumLevel: v })}
            />
            <p className="text-[11px] text-muted-foreground mt-1 text-right">
              {t.bulkImport.albumLevelHint}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

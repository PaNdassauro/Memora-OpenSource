import { CheckCircle, XCircle, Copy, Pause, Play, AlertTriangle, Sparkles, FileImage } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useBulkImportStore } from '@/stores/bulkImportStore'
import type { FileStep } from '@/stores/bulkImportStore'
import { t } from '@/lib/i18n'

const STEP_LABELS: Record<FileStep, string> = {
  reading: t.bulkImport.stepReading,
  hashing: t.bulkImport.stepHashing,
  decoding: t.bulkImport.stepDecoding,
  metadata: t.bulkImport.stepMetadata,
  thumbnail: t.bulkImport.stepThumbnail,
  uploading: t.bulkImport.stepUploading,
  saving: t.bulkImport.stepSaving,
}

interface BulkImportProgressProps {
  onPause: () => void
  onResume: () => void
}

function formatEta(ms: number): string {
  const totalSec = Math.round(ms / 1000)
  if (totalSec < 60) return `${totalSec}s`
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  if (min < 60) return `${min}m ${sec}s`
  const hr = Math.floor(min / 60)
  const rem = min % 60
  return `${hr}h ${rem}m`
}

export function BulkImportProgress({ onPause, onResume }: BulkImportProgressProps) {
  const {
    status,
    totalCount,
    processedCount,
    successCount,
    duplicateCount,
    errorCount,
    startedAt,
    errors,
    aiEnabled,
    setAiEnabled,
    activeFiles,
  } = useBulkImportStore()

  const percent = totalCount > 0 ? Math.floor((processedCount / totalCount) * 100) : 0
  const isRunning = status === 'importing'
  const isPaused = status === 'paused'
  const isDone = status === 'complete'

  // ETA calculation
  let etaLabel = ''
  if (startedAt && processedCount > 0 && !isDone) {
    const elapsed = Date.now() - startedAt
    const rate = processedCount / elapsed // files per ms
    const remaining = totalCount - processedCount
    etaLabel = formatEta(remaining / rate)
  }

  return (
    <div className="space-y-6">
      {/* Stats row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={<CheckCircle className="h-4 w-4 text-green-400" />}
          label={t.bulkImport.success}
          value={successCount}
        />
        <StatCard
          icon={<Copy className="h-4 w-4 text-yellow-400" />}
          label={t.bulkImport.duplicates}
          value={duplicateCount}
        />
        <StatCard
          icon={<XCircle className="h-4 w-4 text-red-400" />}
          label={t.bulkImport.errors}
          value={errorCount}
        />
        <StatCard
          icon={<span className="text-muted-foreground text-xs font-mono">{percent}%</span>}
          label={t.bulkImport.processed}
          value={`${processedCount} / ${totalCount}`}
        />
      </div>

      {/* Total progress bar */}
      <div className="space-y-2">
        <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{isDone ? t.bulkImport.complete : isPaused ? t.bulkImport.paused : t.bulkImport.importing}</span>
          {etaLabel && <span>{t.bulkImport.eta}: {etaLabel}</span>}
        </div>
      </div>

      {/* Per-file progress (RAR-style) */}
      {!isDone && activeFiles.some((f) => f !== null) && (
        <div className="space-y-2">
          <div className="text-xs text-muted-foreground">{t.bulkImport.activeFiles}</div>
          <div className="space-y-2">
            {activeFiles.map((file, i) => (
              <ActiveFileRow key={i} file={file} />
            ))}
          </div>
        </div>
      )}

      {/* Controls */}
      {!isDone && (
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            {isRunning && (
              <Button variant="outline" size="sm" onClick={onPause}>
                <Pause className="mr-2 h-4 w-4" />
                {t.bulkImport.pause}
              </Button>
            )}
            {isPaused && (
              <Button variant="outline" size="sm" onClick={onResume}>
                <Play className="mr-2 h-4 w-4" />
                {t.bulkImport.resume}
              </Button>
            )}
          </div>

          {/* AI toggle — affects files not yet processed */}
          <button
            onClick={() => setAiEnabled(!aiEnabled)}
            className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs transition-colors ${
              aiEnabled
                ? 'bg-primary/20 text-primary border border-primary/30'
                : 'bg-white/5 text-muted-foreground border border-white/10'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {t.bulkImport.aiAnalysis}
            <span className={`h-1.5 w-1.5 rounded-full ${aiEnabled ? 'bg-primary' : 'bg-muted-foreground'}`} />
          </button>
        </div>
      )}

      {/* Error log */}
      {errors.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-red-400">
            <AlertTriangle className="h-4 w-4" />
            <span>{t.bulkImport.errorLog} ({errors.length})</span>
          </div>
          <div className="max-h-40 overflow-y-auto rounded-md bg-white/5 p-3 text-xs font-mono space-y-1">
            {errors.map((e, i) => (
              <div key={i} className="text-red-300">
                <span className="text-muted-foreground">{e.filename}: </span>
                {e.message}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function ActiveFileRow({ file }: { file: { filename: string; step: FileStep; percent: number } | null }) {
  if (!file) {
    return (
      <div className="rounded-md bg-white/[0.02] px-3 py-2 text-xs text-muted-foreground/50">
        —
      </div>
    )
  }
  return (
    <div className="rounded-md bg-white/5 px-3 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <FileImage className="h-3 w-3 shrink-0 text-muted-foreground" />
          <span className="truncate font-mono" title={file.filename}>{file.filename}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-muted-foreground">
          <span>{STEP_LABELS[file.step]}</span>
          <span className="font-mono tabular-nums">{file.percent}%</span>
        </div>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-primary/70 transition-all duration-200"
          style={{ width: `${file.percent}%` }}
        />
      </div>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string | number
}) {
  return (
    <div className="rounded-lg bg-white/5 p-3">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="text-lg font-semibold">{value}</p>
    </div>
  )
}

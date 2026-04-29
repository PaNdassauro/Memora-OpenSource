import { useCallback, useRef, useState } from 'react'
import {
  FileArchive, Upload, Globe, MapPin, FolderOpen, Image,
  AlertTriangle, ChevronDown, ChevronUp, Pencil, Check, X, Eye, EyeOff,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Header } from '@/components/layout/Header'
import { BulkImportProgress } from '@/components/bulk-import/BulkImportProgress'
import { PathMappingCard } from '@/components/bulk-import/PathMappingCard'
import { useBulkImport } from '@/hooks/useBulkImport'
import { useBulkImportStore } from '@/stores/bulkImportStore'
import type { AlbumPreview } from '@/lib/zip'
import { t } from '@/lib/i18n'

function InfoChip({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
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

function EditableAlbumRow({ album, excluded, onSave, onToggleExclude }: {
  album: AlbumPreview
  excluded: boolean
  onSave: (patch: Partial<Pick<AlbumPreview, 'albumName' | 'parentAlbumName' | 'subAlbumName' | 'city' | 'country'>>) => void
  onToggleExclude: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [parentName, setParentName] = useState(album.parentAlbumName)
  const [subName, setSubName] = useState(album.subAlbumName)
  const [city, setCity] = useState(album.city)
  const [country, setCountry] = useState(album.country)

  const handleSave = () => {
    const albumName = subName ? `${parentName} > ${subName}` : parentName
    onSave({ albumName, parentAlbumName: parentName, subAlbumName: subName, city, country })
    setEditing(false)
  }

  const handleCancel = () => {
    setParentName(album.parentAlbumName)
    setSubName(album.subAlbumName)
    setCity(album.city)
    setCountry(album.country)
    setEditing(false)
  }

  const displayPath = album.key === '__root__' ? '/' : album.key

  if (editing) {
    return (
      <tr className={`border-t border-white/10 ${excluded ? 'opacity-40' : ''}`}>
        <td className="py-2 pr-1 w-8">
          <button onClick={onToggleExclude} className="text-muted-foreground hover:text-foreground transition-colors">
            {excluded ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </td>
        <td className="py-2 pr-2 text-[11px] text-muted-foreground font-mono max-w-[180px] truncate" title={displayPath}>
          {displayPath}
        </td>
        <td className="py-2 pr-2">
          <div className="flex gap-1">
            <Input value={parentName} onChange={(e) => setParentName(e.target.value)} className="h-7 text-xs" placeholder="Album" />
            {album.subAlbumName && (
              <Input value={subName} onChange={(e) => setSubName(e.target.value)} className="h-7 text-xs" placeholder="Sub" />
            )}
          </div>
        </td>
        <td className="py-2 pr-2">
          <Input value={city} onChange={(e) => setCity(e.target.value)} className="h-7 text-xs" />
        </td>
        <td className="py-2 pr-2">
          <Input value={country} onChange={(e) => setCountry(e.target.value)} className="h-7 text-xs" />
        </td>
        <td className="py-2 text-right text-xs text-muted-foreground">{album.fileCount}</td>
        <td className="py-2 pl-2">
          <div className="flex gap-1">
            <button onClick={handleSave} className="text-green-400 hover:text-green-300">
              <Check className="h-3.5 w-3.5" />
            </button>
            <button onClick={handleCancel} className="text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </td>
      </tr>
    )
  }

  return (
    <tr className={`border-t border-white/10 group ${excluded ? 'opacity-40' : ''}`}>
      <td className="py-2 pr-1 w-8">
        <button onClick={onToggleExclude} className="text-muted-foreground hover:text-foreground transition-colors" title={excluded ? 'Incluir' : 'Excluir'}>
          {excluded ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      </td>
      <td className="py-2 pr-2 text-[11px] text-muted-foreground font-mono max-w-[180px] truncate" title={displayPath}>
        {displayPath}
      </td>
      <td className="py-2 pr-2 text-xs font-medium">{album.albumName}</td>
      <td className="py-2 pr-2 text-xs text-muted-foreground">{album.city || '—'}</td>
      <td className="py-2 pr-2 text-xs text-muted-foreground">{album.country || '—'}</td>
      <td className="py-2 text-right text-xs text-muted-foreground">{album.fileCount}</td>
      <td className="py-2 pl-2">
        <button
          onClick={() => setEditing(true)}
          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition-opacity"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  )
}

export function BulkImportPage() {
  const { loadZip, loadFolder, startImport, pause, resume } = useBulkImport()
  const {
    status, zipStructure, editableAlbums, excludedAlbumKeys,
    aiEnabled, concurrency,
    setAiEnabled, setConcurrency, updateAlbum, toggleAlbumExclusion, reset,
  } = useBulkImportStore()

  const zipInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const [showSkipped, setShowSkipped] = useState(false)

  const handleZipFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.zip')) {
      toast.error(t.bulkImport.onlyZip)
      return
    }
    try {
      await loadZip(file)
    } catch {
      toast.error(t.bulkImport.parseError)
    }
  }, [loadZip])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleZipFile(file)
  }, [handleZipFile])

  const handleZipInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleZipFile(file)
  }, [handleZipFile])

  const handleFolderInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    try {
      loadFolder(files)
    } catch {
      toast.error(t.bulkImport.parseError)
    }
  }, [loadFolder])

  const handleStartImport = useCallback(async () => {
    try {
      await startImport()
    } catch {
      toast.error(t.bulkImport.importError)
    }
  }, [startImport])

  const albums = Array.from(editableAlbums.values())
  const totalCountries = new Set(albums.map((a) => a.country).filter(Boolean)).size
  const totalCities = new Set(albums.map((a) => a.city).filter(Boolean)).size

  return (
    <div className="flex flex-col h-full">
      <Header title={t.bulkImport.title} showSearch={false} showFilters={false} />

      <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-6">
        <div className="max-w-2xl mx-auto space-y-6">

          {/* Phase 1: Idle */}
          {(status === 'idle' || status === 'parsing') && (
            <Card>
              <CardContent className="pt-6">
                <div
                  onDrop={handleDrop}
                  onDragOver={(e) => e.preventDefault()}
                  className="flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-white/20 p-12 transition-all hover:border-primary/50 hover:bg-white/5"
                >
                  <Upload className="h-12 w-12 text-muted-foreground" />
                  <div className="text-center">
                    <p className="text-sm font-medium">{t.bulkImport.dropZip}</p>
                    <p className="text-xs text-muted-foreground mt-1">{t.bulkImport.structureHint}</p>
                  </div>
                  <div className="flex gap-3">
                    <Button variant="outline" size="sm" disabled={status === 'parsing'} onClick={() => folderInputRef.current?.click()}>
                      <FolderOpen className="mr-2 h-4 w-4" />
                      {status === 'parsing' ? t.bulkImport.parsing : t.bulkImport.chooseFolder}
                    </Button>
                    <Button variant="ghost" size="sm" disabled={status === 'parsing'} onClick={() => zipInputRef.current?.click()}>
                      <FileArchive className="mr-2 h-4 w-4" />
                      ZIP
                    </Button>
                  </div>
                  <input ref={zipInputRef} type="file" accept=".zip" className="hidden" onChange={handleZipInput} />
                  <input ref={folderInputRef} type="file" className="hidden" onChange={handleFolderInput} {...{ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>} />
                </div>
                <div className="mt-4 rounded-lg bg-white/5 p-3 text-xs text-muted-foreground font-mono">
                  Pasta 1 / Pasta 2 / ... / foto.jpg
                </div>
              </CardContent>
            </Card>
          )}

          {/* Phase 2: Preview */}
          {status === 'previewing' && zipStructure && (
            <>
              {/* Stats */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t.bulkImport.summary}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <InfoChip icon={<Image className="h-4 w-4" />} label={t.bulkImport.photos} value={zipStructure.totalFiles} />
                    <InfoChip icon={<Globe className="h-4 w-4" />} label={t.bulkImport.countries} value={totalCountries} />
                    <InfoChip icon={<MapPin className="h-4 w-4" />} label={t.bulkImport.cities} value={totalCities} />
                    <InfoChip icon={<FolderOpen className="h-4 w-4" />} label={t.bulkImport.albums} value={albums.length} />
                  </div>

                  {/* Skipped files */}
                  {zipStructure.skippedFiles.length > 0 && (
                    <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-3">
                      <button
                        onClick={() => setShowSkipped((v) => !v)}
                        className="flex w-full items-center justify-between text-xs text-yellow-400"
                      >
                        <span className="flex items-center gap-2">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {zipStructure.skippedFiles.length} {t.bulkImport.skipped}
                        </span>
                        {showSkipped ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                      {showSkipped && (
                        <div className="mt-2 max-h-32 overflow-y-auto space-y-0.5">
                          {zipStructure.skippedFiles.map((f, i) => (
                            <div key={i} className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                              <span className="shrink-0 rounded bg-white/10 px-1 text-yellow-400/70">
                                {f.reason === 'system' ? 'sistema' : 'extensão'}
                              </span>
                              <span className="truncate">{f.path}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Path mapping */}
              <PathMappingCard />

              {/* Album structure — editable */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t.bulkImport.albumStructure}</CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">{t.bulkImport.albumStructureHint}</p>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-xs text-muted-foreground">
                          <th className="pb-2 w-8" />
                          <th className="pb-2 text-left font-normal">{t.bulkImport.originalPath}</th>
                          <th className="pb-2 text-left font-normal">{t.bulkImport.albumName}</th>
                          <th className="pb-2 text-left font-normal">{t.bulkImport.cityLabel}</th>
                          <th className="pb-2 text-left font-normal">{t.bulkImport.countryLabel}</th>
                          <th className="pb-2 text-right font-normal">{t.bulkImport.photos}</th>
                          <th className="pb-2 w-8" />
                        </tr>
                      </thead>
                      <tbody>
                        {albums.map((album) => (
                          <EditableAlbumRow
                            key={album.key}
                            album={album}
                            excluded={excludedAlbumKeys.has(album.key)}
                            onSave={(patch) => updateAlbum(album.key, patch)}
                            onToggleExclude={() => toggleAlbumExclusion(album.key)}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* Config */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t.bulkImport.config}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{t.bulkImport.aiAnalysis}</p>
                      <p className="text-xs text-muted-foreground">{t.bulkImport.aiHint}</p>
                    </div>
                    <button
                      onClick={() => setAiEnabled(!aiEnabled)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${aiEnabled ? 'bg-primary' : 'bg-white/20'}`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${aiEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{t.bulkImport.concurrency}</p>
                      <p className="text-xs text-muted-foreground">{t.bulkImport.concurrencyHint}</p>
                    </div>
                    <select
                      value={concurrency}
                      onChange={(e) => setConcurrency(Number(e.target.value))}
                      className="rounded-md border border-white/20 bg-background px-2 py-1 text-sm"
                    >
                      {[2, 3, 5, 8, 10].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>

              <div className="flex gap-3">
                <Button onClick={handleStartImport} className="flex-1">
                  <Upload className="mr-2 h-4 w-4" />
                  {t.bulkImport.startImport}
                </Button>
                <Button variant="outline" onClick={reset}>{t.actions.cancel}</Button>
              </div>
            </>
          )}

          {/* Phase 3: Importing / complete */}
          {(status === 'importing' || status === 'paused' || status === 'complete') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {status === 'complete' ? t.bulkImport.complete : t.bulkImport.importing}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BulkImportProgress onPause={pause} onResume={resume} />
                {status === 'complete' && (
                  <Button className="mt-6 w-full" variant="outline" onClick={reset}>
                    {t.bulkImport.importAnother}
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

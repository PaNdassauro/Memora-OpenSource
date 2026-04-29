import { useState, useEffect, useMemo } from 'react'
import { toast } from 'sonner'
import { Loader2, ChevronLeft } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { DynamicSheetForm } from '@/components/albums/DynamicSheetForm'
import { useTechnicalSheet, useUpsertTechnicalSheet } from '@/hooks/useTechnicalSheet'
import { useSheetTemplates } from '@/hooks/useSheetTemplates'
import type { Vendor } from '@/types/database.types'
import { WEDDING_FIELD_KEYS, type TemplateDefinition } from '@/lib/sheetTemplates'
import { t } from '@/lib/i18n'

interface TechnicalSheetPanelProps {
  albumId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * For legacy sheets (template_id = NULL), find the best matching template
 * by checking which one has the most overlapping field keys with the
 * wedding fixed columns.
 */
function findLegacyTemplate(templates: TemplateDefinition[]): TemplateDefinition | null {
  const weddingKeys = new Set<string>(WEDDING_FIELD_KEYS)

  let best: TemplateDefinition | null = null
  let bestScore = 0

  for (const tmpl of templates) {
    const allKeys = tmpl.sections.flatMap(s => s.fields.map(f => f.key))
    const overlap = allKeys.filter(k => weddingKeys.has(k)).length
    if (overlap > bestScore) {
      bestScore = overlap
      best = tmpl
    }
  }

  // Fall back to first template if none match
  return best ?? templates[0] ?? null
}

export function TechnicalSheetPanel({ albumId, open, onOpenChange }: TechnicalSheetPanelProps) {
  const { data: sheet, isLoading: sheetLoading } = useTechnicalSheet(albumId)
  const { data: templates, isLoading: templatesLoading } = useSheetTemplates()
  const upsert = useUpsertTechnicalSheet()

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [step, setStep] = useState<'select' | 'form'>('select')

  const isLoading = sheetLoading || templatesLoading

  // Resolve the active template
  const activeTemplate = useMemo((): TemplateDefinition | null => {
    if (!templates || !selectedTemplateId) return null
    return templates.find(t => t.id === selectedTemplateId) ?? null
  }, [templates, selectedTemplateId])

  // When sheet data loads, populate the form
  useEffect(() => {
    if (isLoading || !templates) return

    if (sheet) {
      setStep('form')

      if (sheet.template_id) {
        // Sheet has a template — read from custom_data
        setSelectedTemplateId(sheet.template_id)
        const vals: Record<string, string> = {}
        if (sheet.custom_data && typeof sheet.custom_data === 'object') {
          const cd = sheet.custom_data as Record<string, unknown>
          for (const [k, v] of Object.entries(cd)) {
            if (k === 'vendors') continue
            vals[k] = typeof v === 'string' ? v : ''
          }
          if (Array.isArray(cd.vendors)) {
            setVendors(cd.vendors as Vendor[])
          } else {
            setVendors([])
          }
        }
        setValues(vals)
      } else {
        // Legacy sheet (template_id = NULL) — read from fixed columns
        const legacy = findLegacyTemplate(templates)
        setSelectedTemplateId(legacy?.id ?? null)

        const vals: Record<string, string> = {}
        for (const key of WEDDING_FIELD_KEYS) {
          vals[key] = (sheet[key] as string) ?? ''
        }
        setValues(vals)
        setVendors(sheet.vendors.length > 0 ? sheet.vendors : [])
      }
    } else {
      // No sheet yet — show template selector
      setSelectedTemplateId(null)
      setValues({})
      setVendors([])
      setStep('select')
    }
  }, [sheet, isLoading, templates])

  const handleFieldChange = (key: string, value: string) => {
    setValues(prev => ({ ...prev, [key]: value }))
  }

  const handleSelectTemplate = (template: TemplateDefinition) => {
    setSelectedTemplateId(template.id)
    setValues({})
    setVendors([])
    setStep('form')
  }

  const handleBack = () => {
    if (!sheet) {
      setStep('select')
      setSelectedTemplateId(null)
    }
  }

  const handleSave = async () => {
    if (!activeTemplate) return

    try {
      const filteredVendors = vendors.filter(v => v.category.trim() || v.name.trim())

      // All templates now save to custom_data
      const customData: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(values)) {
        if (v.trim()) customData[k] = v.trim()
      }
      if (filteredVendors.length > 0) {
        customData.vendors = filteredVendors
      }

      await upsert.mutateAsync({
        albumId,
        data: {
          template_id: activeTemplate.id,
          // Clear legacy fixed columns
          event_date: null,
          producer_name: null,
          venue: null,
          bride_name: null,
          bride_instagram: null,
          groom_name: null,
          groom_instagram: null,
          coordinators: null,
          schedule: null,
          photographer_name: null,
          photographer_instagram: null,
          videographer_name: null,
          videographer_instagram: null,
          vendors: [],
          notes: null,
          custom_data: customData,
        },
      })

      toast.success(t.technicalSheet.saved)
      onOpenChange(false)
    } catch (error) {
      console.error('Failed to save technical sheet:', error)
      toast.error(t.technicalSheet.saveError)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{t.technicalSheet.title}</SheetTitle>
          <SheetDescription>{t.technicalSheet.description}</SheetDescription>
        </SheetHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : step === 'select' ? (
          <TemplateSelector
            templates={templates ?? []}
            onSelect={handleSelectTemplate}
          />
        ) : activeTemplate ? (
          <div className="py-4">
            {/* Template indicator */}
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border/50">
              {!sheet && (
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleBack}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              )}
              <span className="text-xs text-muted-foreground uppercase tracking-wider">
                {t.sheetTemplates.templateLabel}:
              </span>
              <span className="text-sm font-medium">{activeTemplate.name}</span>
            </div>

            <DynamicSheetForm
              template={activeTemplate}
              values={values}
              onChange={handleFieldChange}
              vendors={vendors}
              onVendorsChange={setVendors}
            />
          </div>
        ) : null}

        {step === 'form' && (
          <SheetFooter className="pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t.actions.cancel}
            </Button>
            <Button onClick={handleSave} disabled={upsert.isPending}>
              {upsert.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t.common.loading}
                </>
              ) : (
                t.actions.save
              )}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}

function TemplateSelector({ templates, onSelect }: {
  templates: TemplateDefinition[]
  onSelect: (template: TemplateDefinition) => void
}) {
  return (
    <div className="py-6 space-y-4">
      <p className="text-sm text-muted-foreground">
        {t.sheetTemplates.selectTemplate}
      </p>
      <div className="space-y-2">
        {templates.map((template) => {
          const fieldCount = template.sections.reduce(
            (sum, s) => sum + s.fields.length, 0
          )
          return (
            <button
              key={template.id}
              onClick={() => onSelect(template)}
              className="w-full text-left rounded-lg border border-border/50 p-4 hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">{template.name}</span>
                <span className="text-xs text-muted-foreground">
                  {fieldCount} {t.sheetTemplates.fieldsCount}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

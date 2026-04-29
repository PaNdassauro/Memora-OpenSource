import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { Plus, Trash2, GripVertical, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCreateSheetTemplate, useUpdateSheetTemplate } from '@/hooks/useSheetTemplates'
import {
  FIELD_TYPES,
  generateFieldKey,
  type TemplateDefinition,
  type TemplateSection,
  type TemplateField,
  type FieldType,
} from '@/lib/sheetTemplates'
import { t } from '@/lib/i18n'

interface TemplateEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  template?: TemplateDefinition | null
}

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: t.sheetTemplates.fieldTypes.text,
  textarea: t.sheetTemplates.fieldTypes.textarea,
  date: t.sheetTemplates.fieldTypes.date,
  instagram: t.sheetTemplates.fieldTypes.instagram,
  'vendor-list': t.sheetTemplates.fieldTypes.vendorList,
}

function createEmptyField(): TemplateField {
  return { key: `field_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, label: '', type: 'text' }
}

function createEmptySection(): TemplateSection {
  return { title: '', fields: [createEmptyField()] }
}

export function TemplateEditorDialog({ open, onOpenChange, template }: TemplateEditorDialogProps) {
  const createMutation = useCreateSheetTemplate()
  const updateMutation = useUpdateSheetTemplate()
  const isEditing = !!template

  const [name, setName] = useState('')
  const [sections, setSections] = useState<TemplateSection[]>([createEmptySection()])

  useEffect(() => {
    if (open) {
      if (template) {
        setName(template.name)
        setSections(template.sections.length > 0 ? template.sections : [createEmptySection()])
      } else {
        setName('')
        setSections([createEmptySection()])
      }
    }
  }, [open, template])

  const handleAddSection = () => {
    setSections(prev => [...prev, createEmptySection()])
  }

  const handleRemoveSection = (sIdx: number) => {
    setSections(prev => prev.filter((_, i) => i !== sIdx))
  }

  const handleSectionTitleChange = (sIdx: number, title: string) => {
    setSections(prev => prev.map((s, i) => i === sIdx ? { ...s, title } : s))
  }

  const handleAddField = (sIdx: number) => {
    setSections(prev => prev.map((s, i) =>
      i === sIdx ? { ...s, fields: [...s.fields, createEmptyField()] } : s
    ))
  }

  const handleRemoveField = (sIdx: number, fIdx: number) => {
    setSections(prev => prev.map((s, i) =>
      i === sIdx ? { ...s, fields: s.fields.filter((_, fi) => fi !== fIdx) } : s
    ))
  }

  const handleFieldChange = (sIdx: number, fIdx: number, updates: Partial<TemplateField>) => {
    setSections(prev => prev.map((s, si) =>
      si === sIdx
        ? {
            ...s,
            fields: s.fields.map((f, fi) => {
              if (fi !== fIdx) return f
              const updated = { ...f, ...updates }
              // Auto-generate key from label if key was auto-generated
              if (updates.label && f.key.startsWith('field_')) {
                const newKey = generateFieldKey(updates.label)
                if (newKey) updated.key = newKey
              }
              return updated
            }),
          }
        : s
    ))
  }

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error(t.sheetTemplates.templateName)
      return
    }

    // Filter out empty sections/fields
    const cleanSections = sections
      .filter(s => s.title.trim() && s.fields.length > 0)
      .map(s => ({
        ...s,
        fields: s.fields.filter(f => f.label.trim()),
      }))
      .filter(s => s.fields.length > 0)

    if (cleanSections.length === 0) {
      toast.error(t.sheetTemplates.addSection)
      return
    }

    try {
      if (isEditing && template) {
        await updateMutation.mutateAsync({
          id: template.id,
          name: name.trim(),
          sections: cleanSections,
        })
      } else {
        await createMutation.mutateAsync({
          name: name.trim(),
          sections: cleanSections,
        })
      }
      toast.success(t.technicalSheet.saved)
      onOpenChange(false)
    } catch (error) {
      console.error('Failed to save template:', error)
      toast.error(t.technicalSheet.saveError)
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? t.sheetTemplates.editTemplate : t.sheetTemplates.newTemplate}
          </DialogTitle>
          <DialogDescription>
            {t.sheetTemplates.description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Template name */}
          <div className="space-y-2">
            <Label>{t.sheetTemplates.templateName}</Label>
            <Input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={t.sheetTemplates.templateNamePlaceholder}
            />
          </div>

          {/* Sections */}
          {sections.map((section, sIdx) => (
            <div key={sIdx} className="rounded-lg border border-border/50 p-3 space-y-3">
              <div className="flex items-center gap-2">
                <GripVertical className="h-4 w-4 text-muted-foreground/50 flex-shrink-0" />
                <Input
                  value={section.title}
                  onChange={e => handleSectionTitleChange(sIdx, e.target.value)}
                  placeholder={t.sheetTemplates.sectionTitle}
                  className="text-sm font-medium"
                />
                {sections.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => handleRemoveSection(sIdx)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>

              {/* Fields */}
              <div className="space-y-2 pl-6">
                {section.fields.map((field, fIdx) => (
                  <div key={field.key} className="flex items-center gap-2">
                    <Input
                      value={field.label}
                      onChange={e => handleFieldChange(sIdx, fIdx, { label: e.target.value })}
                      placeholder={t.sheetTemplates.fieldLabel}
                      className="flex-1 text-sm"
                    />
                    <Select
                      value={field.type}
                      onValueChange={(val) => handleFieldChange(sIdx, fIdx, { type: val as FieldType })}
                    >
                      <SelectTrigger className="w-[130px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FIELD_TYPES.map(ft => (
                          <SelectItem key={ft} value={ft} className="text-xs">
                            {FIELD_TYPE_LABELS[ft]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {section.fields.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => handleRemoveField(sIdx, fIdx)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                  onClick={() => handleAddField(sIdx)}
                >
                  <Plus className="mr-1 h-3 w-3" />
                  {t.sheetTemplates.addField}
                </Button>
              </div>
            </div>
          ))}

          <Button variant="outline" size="sm" onClick={handleAddSection} className="w-full">
            <Plus className="mr-1 h-3.5 w-3.5" />
            {t.sheetTemplates.addSection}
          </Button>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t.actions.cancel}
          </Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t.common.loading}
              </>
            ) : (
              t.actions.save
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

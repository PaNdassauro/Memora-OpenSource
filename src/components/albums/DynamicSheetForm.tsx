import { useState } from 'react'
import { toast } from 'sonner'
import { Plus, Trash2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import type { Vendor } from '@/types/database.types'
import type { TemplateDefinition, TemplateField } from '@/lib/sheetTemplates'
import { parseVendorsFromText } from '@/lib/vendorImport'
import { t } from '@/lib/i18n'

interface DynamicSheetFormProps {
  template: TemplateDefinition
  values: Record<string, string>
  onChange: (key: string, value: string) => void
  vendors: Vendor[]
  onVendorsChange: (vendors: Vendor[]) => void
}

const EMPTY_VENDOR: Vendor = { category: '', name: '', instagram: '' }

function VendorListField({ vendors, onVendorsChange }: {
  vendors: Vendor[]
  onVendorsChange: (vendors: Vendor[]) => void
}) {
  const [importText, setImportText] = useState('')

  const handleAdd = () => onVendorsChange([...vendors, { ...EMPTY_VENDOR }])

  const handleRemove = (index: number) =>
    onVendorsChange(vendors.filter((_, i) => i !== index))

  const handleChange = (index: number, field: keyof Vendor, value: string) =>
    onVendorsChange(vendors.map((v, i) => i === index ? { ...v, [field]: value } : v))

  const handleImport = () => {
    if (!importText.trim()) {
      toast.error(t.technicalSheet.importVendorsEmpty)
      return
    }
    const { vendors: parsed, skippedLines } = parseVendorsFromText({ text: importText })
    if (parsed.length === 0) {
      toast.error(t.technicalSheet.importVendorsEmpty)
      return
    }
    onVendorsChange([...vendors, ...parsed])
    setImportText('')
    const msg = `${parsed.length} ${t.technicalSheet.importVendorsSuccess}`
    if (skippedLines > 0) {
      toast.success(`${msg} (${skippedLines} ${t.technicalSheet.importVendorsSkipped})`)
    } else {
      toast.success(msg)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          {t.technicalSheet.vendors}
        </h3>
        <Button type="button" variant="ghost" size="sm" onClick={handleAdd}>
          <Plus className="mr-1 h-3 w-3" />
          {t.technicalSheet.addVendor}
        </Button>
      </div>
      <div className="space-y-2 rounded-md border border-border/50 p-3">
        <Label>{t.technicalSheet.importVendors}</Label>
        <p className="text-xs text-muted-foreground">{t.technicalSheet.importVendorsHint}</p>
        <Textarea
          value={importText}
          onChange={e => setImportText(e.target.value)}
          rows={4}
          placeholder={t.technicalSheet.importVendorsPlaceholder}
        />
        <div className="flex justify-end">
          <Button type="button" variant="secondary" size="sm" onClick={handleImport}>
            {t.technicalSheet.importVendorsAction}
          </Button>
        </div>
      </div>
      {vendors.map((vendor, index) => (
        <div key={index} className="flex gap-2 items-start">
          <div className="grid grid-cols-3 gap-2 flex-1">
            <Input
              value={vendor.category}
              onChange={e => handleChange(index, 'category', e.target.value)}
              placeholder={t.technicalSheet.vendorCategory}
            />
            <Input
              value={vendor.name}
              onChange={e => handleChange(index, 'name', e.target.value)}
              placeholder={t.technicalSheet.vendorName}
            />
            <Input
              value={vendor.instagram ?? ''}
              onChange={e => handleChange(index, 'instagram', e.target.value)}
              placeholder="@usuario"
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground hover:text-destructive"
            onClick={() => handleRemove(index)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      {vendors.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.technicalSheet.noVendors}</p>
      )}
    </div>
  )
}

function FieldRenderer({ field, value, onChange }: {
  field: TemplateField
  value: string
  onChange: (value: string) => void
}) {
  const id = `ts-${field.key}`

  switch (field.type) {
    case 'textarea':
      return (
        <div className="space-y-2">
          <Label htmlFor={id}>{field.label}</Label>
          <Textarea
            id={id}
            value={value}
            onChange={e => onChange(e.target.value)}
            rows={3}
            placeholder={field.placeholder}
          />
        </div>
      )
    case 'date':
      return (
        <div className="space-y-2">
          <Label htmlFor={id}>{field.label}</Label>
          <Input
            id={id}
            type="date"
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={field.placeholder}
          />
        </div>
      )
    case 'instagram':
      return (
        <div className="space-y-2">
          <Label htmlFor={id}>{field.label}</Label>
          <Input
            id={id}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={field.placeholder ?? '@usuario'}
          />
        </div>
      )
    case 'text':
    default:
      return (
        <div className="space-y-2">
          <Label htmlFor={id}>{field.label}</Label>
          <Input
            id={id}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={field.placeholder}
          />
        </div>
      )
  }
}

export function DynamicSheetForm({
  template,
  values,
  onChange,
  vendors,
  onVendorsChange,
}: DynamicSheetFormProps) {
  return (
    <div className="space-y-6">
      {template.sections.map((section) => {
        // If the section has a single vendor-list field, render the vendor UI
        const vendorField = section.fields.find(f => f.type === 'vendor-list')
        if (vendorField) {
          return (
            <section key={section.title}>
              <VendorListField vendors={vendors} onVendorsChange={onVendorsChange} />
            </section>
          )
        }

        return (
          <section key={section.title} className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              {section.title}
            </h3>
            {section.fields.map((field) => (
              <FieldRenderer
                key={field.key}
                field={field}
                value={values[field.key] ?? ''}
                onChange={(val) => onChange(field.key, val)}
              />
            ))}
          </section>
        )
      })}
    </div>
  )
}

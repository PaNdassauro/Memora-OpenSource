import { useState } from 'react'
import { toast } from 'sonner'
import { ClipboardList, Plus, Pencil, Trash2, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useSheetTemplates, useDeleteSheetTemplate } from '@/hooks/useSheetTemplates'
import { TemplateEditorDialog } from '@/components/settings/TemplateEditorDialog'
import type { TemplateDefinition } from '@/lib/sheetTemplates'
import { t } from '@/lib/i18n'

export function TemplatesSection() {
  const { data: templates, isLoading } = useSheetTemplates()
  const deleteMutation = useDeleteSheetTemplate()
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<TemplateDefinition | null>(null)

  const handleCreate = () => {
    setEditingTemplate(null)
    setEditorOpen(true)
  }

  const handleEdit = (template: TemplateDefinition) => {
    setEditingTemplate(template)
    setEditorOpen(true)
  }

  const handleDelete = async (template: TemplateDefinition) => {
    try {
      await deleteMutation.mutateAsync(template.id)
      toast.success(`"${template.name}" ${t.sheetTemplates.deleted}`)
    } catch (error) {
      console.error('Failed to delete template:', error)
      toast.error(t.technicalSheet.saveError)
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4" />
              {t.sheetTemplates.title}
            </CardTitle>
            <Button variant="outline" size="sm" onClick={handleCreate}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t.sheetTemplates.newTemplate}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {t.sheetTemplates.description}
          </p>

          {isLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-2">
              {(templates ?? []).map((template) => {
                const fieldCount = template.sections.reduce((s, sec) => s + sec.fields.length, 0)
                return (
                  <div
                    key={template.id}
                    className="flex items-center justify-between rounded-lg border border-border/50 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{template.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {fieldCount} {t.sheetTemplates.fieldsCount}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handleEdit(template)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDelete(template)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              })}

              {(templates ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground py-2">
                  {t.sheetTemplates.noCustomTemplates}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <TemplateEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        template={editingTemplate}
      />
    </>
  )
}

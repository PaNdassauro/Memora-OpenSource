import { useState } from 'react'
import { toast } from 'sonner'
import { Calendar } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'
import { useQueryClient } from '@tanstack/react-query'

interface BulkDateEditDialogProps {
  assetIds: string[]
  albumName?: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function BulkDateEditDialog({
  assetIds,
  albumName,
  open,
  onOpenChange,
}: BulkDateEditDialogProps) {
  const [date, setDate] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const queryClient = useQueryClient()

  async function handleSave() {
    if (!date) {
      toast.error('Selecione uma data')
      return
    }

    setIsSaving(true)
    try {
      const isoDate = new Date(date).toISOString()

      const BATCH_SIZE = 200
      for (let i = 0; i < assetIds.length; i += BATCH_SIZE) {
        const chunk = assetIds.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
          .from('assets')
          .update({ taken_at: isoDate })
          .in('id', chunk)

        if (error) throw error
      }

      toast.success(`Data definida para ${assetIds.length} fotos`)
      queryClient.invalidateQueries({ queryKey: ['assets'] })
      onOpenChange(false)
    } catch (err) {
      console.error('Failed to update dates:', err)
      toast.error('Erro ao salvar data')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Definir data
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Definir a mesma data para {assetIds.length} fotos
            {albumName && ` do álbum "${albumName}"`}
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="bulk-date">Data</Label>
            <Input
              id="bulk-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={!date || isSaving}>
            {isSaving ? 'Salvando…' : 'Aplicar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

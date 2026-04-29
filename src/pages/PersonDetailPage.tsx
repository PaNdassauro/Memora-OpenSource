import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { usePerson, useRenamePerson, useHidePerson, useMergePeople } from '@/hooks/useFaces'
import { supabase } from '@/lib/supabase'
import { getThumbnailUrl } from '@/lib/storage'
import { ArrowLeft, Edit2, EyeOff, GitMerge, Users } from 'lucide-react'
import { toast } from 'sonner'

interface FaceRow {
  id: string
  bbox_x: number
  bbox_y: number
  bbox_w: number
  bbox_h: number
  asset: { id: string; thumbnail_path: string | null; file_path: string } | null
}

async function fetchFacesOfPerson(personId: string): Promise<FaceRow[]> {
  const { data, error } = await supabase
    .from('asset_faces')
    .select(`id, bbox_x, bbox_y, bbox_w, bbox_h, asset:asset_id(id, thumbnail_path, file_path)`)
    .eq('person_id', personId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as FaceRow[]
}

async function fetchOtherPeople(excludeId: string) {
  const { data, error } = await supabase
    .from('people')
    .select('id, name, face_count')
    .neq('id', excludeId)
    .eq('is_hidden', false)
    .order('face_count', { ascending: false })
  if (error) throw error
  return data ?? []
}

export function PersonDetailPage() {
  const { personId } = useParams<{ personId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [renameOpen, setRenameOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [mergeOpen, setMergeOpen] = useState(false)

  const { data: person, isLoading: personLoading } = usePerson(personId)
  const { data: faces, isLoading: facesLoading } = useQuery({
    queryKey: ['asset_faces', 'byPerson', personId],
    enabled: !!personId,
    queryFn: () => fetchFacesOfPerson(personId!),
  })

  const rename = useRenamePerson()
  const hide = useHidePerson()
  const merge = useMergePeople()

  if (personLoading || !person) {
    return (
      <div className="flex flex-col h-full">
        <Header title="Carregando..." />
      </div>
    )
  }

  const handleRename = async () => {
    await rename.mutateAsync({ id: person.id, name: newName })
    toast.success('Nome atualizado')
    setRenameOpen(false)
    queryClient.invalidateQueries({ queryKey: ['people'] })
  }

  const handleHide = async () => {
    if (!confirm('Ocultar esta pessoa? As fotos permanecem, só a pessoa deixa de aparecer na lista.')) return
    await hide.mutateAsync(person.id)
    toast.success('Pessoa ocultada')
    navigate(-1)
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        title={person.name.trim() || 'Sem nome'}
        leftAction={
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        }
        rightAction={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => {
              setNewName(person.name)
              setRenameOpen(true)
            }}>
              <Edit2 className="mr-2 h-4 w-4" />
              Renomear
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMergeOpen(true)}>
              <GitMerge className="mr-2 h-4 w-4" />
              Mesclar
            </Button>
            <Button size="sm" variant="outline" onClick={handleHide}>
              <EyeOff className="mr-2 h-4 w-4" />
              Ocultar
            </Button>
          </div>
        }
      />
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        <p className="mb-4 text-sm text-muted-foreground">
          {person.face_count} {person.face_count === 1 ? 'foto' : 'fotos'}
        </p>

        {facesLoading ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className="aspect-square w-full rounded bg-muted animate-pulse" />
            ))}
          </div>
        ) : (faces ?? []).length === 0 ? (
          <div className="flex h-[40vh] flex-col items-center justify-center text-center">
            <Users className="h-12 w-12 text-muted-foreground" />
            <p className="mt-4 text-sm text-muted-foreground">Sem fotos</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {(faces ?? []).map((face) => {
              const path = face.asset?.thumbnail_path ?? face.asset?.file_path
              if (!path || !face.asset) return null
              return (
                <Link
                  key={face.id}
                  to={`/?focus=${face.asset.id}`}
                  className="aspect-square w-full overflow-hidden rounded bg-muted hover:opacity-80"
                >
                  <img
                    src={getThumbnailUrl(path)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </Link>
              )
            })}
          </div>
        )}
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renomear pessoa</DialogTitle>
          </DialogHeader>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome"
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>Cancelar</Button>
            <Button onClick={handleRename} disabled={!newName.trim() || rename.isPending}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MergeDialog
        open={mergeOpen}
        onOpenChange={setMergeOpen}
        sourcePerson={person}
        onMerged={(targetId) => {
          toast.success('Pessoas mescladas')
          navigate(`/people/${targetId}`)
        }}
        runMerge={(targetId) => merge.mutateAsync({ sourceId: person.id, targetId })}
      />
    </div>
  )
}

function MergeDialog({
  open,
  onOpenChange,
  sourcePerson,
  onMerged,
  runMerge,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  sourcePerson: { id: string; name: string }
  onMerged: (targetId: string) => void
  runMerge: (targetId: string) => Promise<number>
}) {
  const { data: others } = useQuery({
    queryKey: ['people', 'others', sourcePerson.id],
    queryFn: () => fetchOtherPeople(sourcePerson.id),
    enabled: open,
  })
  const [filter, setFilter] = useState('')

  const list = (others ?? []).filter((p) =>
    !filter.trim() ? true : p.name.toLowerCase().includes(filter.toLowerCase()),
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mesclar "{sourcePerson.name || 'Sem nome'}" com...</DialogTitle>
        </DialogHeader>
        <Input
          placeholder="Buscar pessoa"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <div className="max-h-80 overflow-y-auto space-y-1">
          {list.map((p) => (
            <button
              key={p.id}
              onClick={async () => {
                await runMerge(p.id)
                onOpenChange(false)
                onMerged(p.id)
              }}
              className="w-full text-left px-3 py-2 rounded hover:bg-muted flex items-center justify-between"
            >
              <span>{p.name.trim() || 'Sem nome'}</span>
              <span className="text-xs text-muted-foreground">{p.face_count} fotos</span>
            </button>
          ))}
          {list.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhuma pessoa encontrada</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

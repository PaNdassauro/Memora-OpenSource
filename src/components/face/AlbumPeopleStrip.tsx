import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { getThumbnailUrl } from '@/lib/storage'
import { Users } from 'lucide-react'

interface Props {
  albumId: string
}

interface PersonRow {
  id: string
  name: string
  album_face_count: number
  cover_bbox_x: number | null
  cover_bbox_y: number | null
  cover_bbox_w: number | null
  cover_bbox_h: number | null
  cover_thumbnail_path: string | null
  cover_file_path: string | null
}

function FaceCircle({ person }: { person: PersonRow }) {
  const path = person.cover_thumbnail_path ?? person.cover_file_path
  if (
    !path ||
    person.cover_bbox_x == null ||
    person.cover_bbox_y == null ||
    person.cover_bbox_w == null ||
    person.cover_bbox_h == null
  ) {
    return (
      <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
        <Users className="h-6 w-6 text-muted-foreground" />
      </div>
    )
  }
  const bx = Math.max(0, person.cover_bbox_x - person.cover_bbox_w * 0.15)
  const by = Math.max(0, person.cover_bbox_y - person.cover_bbox_h * 0.15)
  const bw = Math.min(1 - bx, person.cover_bbox_w * 1.3)
  const bh = Math.min(1 - by, person.cover_bbox_h * 1.3)
  const scale = 1 / Math.max(bw, bh)
  return (
    <div className="h-16 w-16 overflow-hidden rounded-full bg-muted ring-2 ring-transparent group-hover:ring-primary transition">
      <img
        src={getThumbnailUrl(path)}
        alt=""
        loading="lazy"
        className="h-full w-full object-cover"
        style={{
          transform: `scale(${scale}) translate(${-(bx + bw / 2 - 0.5) * 100}%, ${-(by + bh / 2 - 0.5) * 100}%)`,
          transformOrigin: 'center',
        }}
      />
    </div>
  )
}

export function AlbumPeopleStrip({ albumId }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ['people-in-album', albumId],
    queryFn: async (): Promise<PersonRow[]> => {
      const { data, error } = await supabase.rpc('people_in_album', { p_album_id: albumId })
      if (error) throw error
      return (data ?? []) as PersonRow[]
    },
  })

  if (isLoading) {
    return (
      <div className="flex gap-3 overflow-x-auto py-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex-shrink-0 flex flex-col items-center gap-1">
            <div className="h-16 w-16 rounded-full bg-muted animate-pulse" />
            <div className="h-3 w-12 rounded bg-muted animate-pulse" />
          </div>
        ))}
      </div>
    )
  }

  const people = data ?? []
  if (people.length === 0) return null

  return (
    <div className="flex gap-3 overflow-x-auto py-2 scrollbar-thin">
      {people.map((person) => (
        <Link
          key={person.id}
          to={`/people/${person.id}`}
          className="group flex flex-shrink-0 flex-col items-center gap-1 w-20"
          title={person.name.trim() || 'Sem nome'}
        >
          <FaceCircle person={person} />
          <p className="max-w-full truncate text-xs text-muted-foreground group-hover:text-foreground">
            {person.name.trim() || 'Sem nome'}
          </p>
          <p className="text-[10px] text-muted-foreground">{person.album_face_count}</p>
        </Link>
      ))}
    </div>
  )
}

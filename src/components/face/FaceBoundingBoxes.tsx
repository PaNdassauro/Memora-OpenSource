import { useNavigate } from 'react-router-dom'
import type { AssetFace } from '@/types/database.types'
import { cn } from '@/lib/utils'

interface FaceBoundingBoxesProps {
  faces: AssetFace[]
  className?: string
}

export function FaceBoundingBoxes({ faces, className }: FaceBoundingBoxesProps) {
  const navigate = useNavigate()
  if (faces.length === 0) return null

  return (
    <div className={cn('pointer-events-none absolute inset-0', className)}>
      {faces.map((face) => {
        const left = face.bbox_x * 100
        const top = face.bbox_y * 100
        const width = face.bbox_w * 100
        const height = face.bbox_h * 100
        const hasPerson = !!face.person_id
        return (
          <button
            key={face.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              if (face.person_id) navigate(`/people/${face.person_id}`)
            }}
            className={cn(
              'pointer-events-auto absolute rounded border-2 transition-opacity hover:opacity-100',
              hasPerson
                ? 'border-primary/90 opacity-60'
                : 'border-white/60 opacity-40',
            )}
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: `${width}%`,
              height: `${height}%`,
            }}
            title={hasPerson ? 'Ver pessoa' : 'Face detectada'}
          />
        )
      })}
    </div>
  )
}

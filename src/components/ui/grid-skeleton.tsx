import { cn } from '@/lib/utils'

interface GridSkeletonProps {
  count?: number
  columns?: number
  className?: string
}

export function GridSkeleton({
  count = 12,
  columns = 4,
  className,
}: GridSkeletonProps) {
  return (
    <div
      className={cn(
        'grid gap-1',
        columns === 4 && 'grid-cols-4',
        columns === 5 && 'grid-cols-5',
        columns === 6 && 'grid-cols-6',
        className
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="aspect-square animate-pulse bg-muted"
          style={{
            animationDelay: `${i * 50}ms`,
            animationDuration: '1.5s',
          }}
        />
      ))}
    </div>
  )
}

interface CardSkeletonProps {
  count?: number
  className?: string
}

export function CardSkeleton({ count = 6, className }: CardSkeletonProps) {
  return (
    <div
      className={cn(
        'grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
        className
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-lg border bg-card"
          style={{
            animationDelay: `${i * 75}ms`,
          }}
        >
          <div
            className="aspect-[4/3] animate-pulse bg-muted"
            style={{ animationDuration: '1.5s' }}
          />
          <div className="p-3 space-y-2">
            <div
              className="h-4 w-3/4 animate-pulse rounded bg-muted"
              style={{ animationDuration: '1.5s', animationDelay: `${i * 75 + 100}ms` }}
            />
            <div
              className="h-3 w-1/2 animate-pulse rounded bg-muted"
              style={{ animationDuration: '1.5s', animationDelay: `${i * 75 + 200}ms` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

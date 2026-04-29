import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

interface AnimatedBackgroundProps {
  className?: string
}

interface Bouncer {
  x: number
  y: number
  dx: number
  dy: number
  history: { x: number; y: number }[]
}

const TRAIL_LENGTH = 4
const LOGO_SIZE = 80

const BOUNCER_CONFIGS = [
  { x: 50, y: 40, dx: 2.0, dy: 1.1 },
  { x: 400, y: 300, dx: -1.3, dy: 1.7 },
  { x: 200, y: 600, dx: 1.6, dy: -1.4 },
  { x: 700, y: 100, dx: -1.1, dy: 1.5 },
  { x: 500, y: 450, dx: 1.4, dy: -1.2 },
  { x: 900, y: 250, dx: -1.7, dy: -1.0 },
  { x: 150, y: 350, dx: 1.0, dy: 1.9 },
  { x: 600, y: 550, dx: -1.5, dy: 1.3 },
]

export function AnimatedBackground({ className }: AnimatedBackgroundProps) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const containerRef = useRef<HTMLDivElement>(null)
  const trailRefs = useRef<(HTMLDivElement | null)[][]>(BOUNCER_CONFIGS.map(() => []))
  const leaderRefs = useRef<(HTMLDivElement | null)[]>([])
  const bouncersRef = useRef<Bouncer[]>(
    BOUNCER_CONFIGS.map(b => {
      const history: { x: number; y: number }[] = []
      let { x, y, dx, dy } = b
      for (let i = 0; i < TRAIL_LENGTH * 10; i++) {
        x += dx; y += dy
        history.push({ x, y })
      }
      return { ...b, history }
    })
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let animId: number

    function animate() {
      const cw = container!.offsetWidth
      const ch = container!.offsetHeight

      bouncersRef.current.forEach((b, bi) => {
        b.x += b.dx
        b.y += b.dy

        if (b.x + LOGO_SIZE >= cw || b.x <= 0) b.dx = -b.dx
        if (b.y + LOGO_SIZE >= ch || b.y <= 0) b.dy = -b.dy

        b.x = Math.max(0, Math.min(b.x, cw - LOGO_SIZE))
        b.y = Math.max(0, Math.min(b.y, ch - LOGO_SIZE))

        b.history.push({ x: b.x, y: b.y })
        if (b.history.length > TRAIL_LENGTH * 10) {
          b.history = b.history.slice(-(TRAIL_LENGTH * 10))
        }

        // Update ghost trail
        const h = b.history
        for (let i = 0; i < TRAIL_LENGTH; i++) {
          const el = trailRefs.current[bi]?.[i]
          if (!el) continue
          const histIdx = Math.max(0, h.length - 1 - (TRAIL_LENGTH - i) * 9)
          const pos = h[histIdx]
          el.style.transform = `translate(${pos.x}px, ${pos.y}px)`
        }

        // Update leader
        const leader = leaderRefs.current[bi]
        if (leader) {
          leader.style.transform = `translate(${b.x}px, ${b.y}px)`
        }
      })

      animId = requestAnimationFrame(animate)
    }

    animId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animId)
  }, [])

  return (
    <div className={cn('fixed inset-0 -z-10 overflow-hidden bg-background', className)}>
      {/* Ambient glow */}
      <div
        className="absolute h-[60vmax] w-[60vmax] rounded-full animate-blob"
        style={{
          top: '-20%',
          left: '-15%',
          background: 'radial-gradient(circle, hsl(260 60% 55% / 0.15), transparent 65%)',
          animationDuration: '16s',
        }}
      />
      <div
        className="absolute h-[50vmax] w-[50vmax] rounded-full animate-blob"
        style={{
          bottom: '-20%',
          right: '-15%',
          background: 'radial-gradient(circle, hsl(200 70% 50% / 0.12), transparent 65%)',
          animationDuration: '20s',
          animationDelay: '3s',
        }}
      />

      <div ref={containerRef} className="absolute inset-0">
        {/* Ghost trails */}
        {BOUNCER_CONFIGS.map((_, bi) =>
          Array.from({ length: TRAIL_LENGTH }).map((__, ti) => (
            <div
              key={`g-${bi}-${ti}`}
              ref={(el) => { trailRefs.current[bi][ti] = el }}
              className="absolute top-0 left-0 select-none will-change-transform"
              style={{ opacity: 0.06 + (ti / TRAIL_LENGTH) * 0.2 }}
            >
              <img
                src="/memora-logo.png"
                alt=""
                style={{
                  width: LOGO_SIZE,
                  height: LOGO_SIZE,
                  transform: `scale(${0.7 + (ti / TRAIL_LENGTH) * 0.25})`,
                  filter: isDark ? 'none' : 'invert(0.3) sepia(0.5) hue-rotate(200deg) brightness(0.6)',
                }}
                draggable={false}
              />
            </div>
          ))
        )}

        {/* Leaders — on top */}
        {BOUNCER_CONFIGS.map((_, bi) => (
          <div
            key={`l-${bi}`}
            ref={(el) => { leaderRefs.current[bi] = el }}
            className="absolute top-0 left-0 select-none will-change-transform"
          >
            <img
              src="/memora-logo.png"
              alt=""
              style={{
                width: LOGO_SIZE,
                height: LOGO_SIZE,
                filter: isDark ? 'none' : 'invert(0.3) sepia(0.5) hue-rotate(200deg) brightness(0.6)',
              }}
              draggable={false}
            />
          </div>
        ))}
      </div>

      {/* Noise */}
      <div
        className="absolute inset-0 opacity-[0.02] pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  )
}

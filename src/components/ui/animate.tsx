import { cn } from '@/lib/utils'

interface AnimateProps {
  children: React.ReactNode
  className?: string
  animation?: 'fade-in' | 'fade-in-up' | 'scale-in'
  delay?: number
}

export function Animate({
  children,
  className,
  animation = 'fade-in',
  delay = 0,
}: AnimateProps) {
  const animationClass = {
    'fade-in': 'animate-fade-in',
    'fade-in-up': 'animate-fade-in-up',
    'scale-in': 'animate-scale-in',
  }[animation]

  return (
    <div
      className={cn(animationClass, className)}
      style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  )
}

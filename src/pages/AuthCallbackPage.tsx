import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { AnimatedBackground } from '@/components/layout/AnimatedBackground'
import { t } from '@/lib/i18n'

export function AuthCallbackPage() {
  const navigate = useNavigate()

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      // Give detectSessionInUrl a tick to process the OAuth code in the URL.
      await new Promise((r) => setTimeout(r, 50))

      const { data, error } = await supabase.auth.getSession()
      if (cancelled) return

      if (error || !data.session) {
        navigate('/auth?error=callback_falhou', { replace: true })
        return
      }

      navigate('/', { replace: true })
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [navigate])

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <AnimatedBackground />
      <div className="text-center">
        <div className="text-lg font-medium">{t.auth.loading}</div>
      </div>
    </div>
  )
}

import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

interface SignUpResult {
  needsEmailConfirmation: boolean
}

interface AuthState {
  user: User | null
  session: Session | null
  isHydrated: boolean

  hydrate: () => Promise<void>
  setSession: (session: Session | null) => void
  signInWithPassword: (email: string, password: string) => Promise<void>
  signUpWithPassword: (email: string, password: string, displayName?: string) => Promise<SignUpResult>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  isHydrated: false,

  hydrate: async () => {
    const { data } = await supabase.auth.getSession()
    set({
      session: data.session,
      user: data.session?.user ?? null,
      isHydrated: true,
    })
  },

  setSession: (session) => {
    set({ session, user: session?.user ?? null, isHydrated: true })
  },

  signInWithPassword: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  },

  signUpWithPassword: async (email, password, displayName) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: displayName ? { full_name: displayName } : undefined,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    if (error) throw error
    return { needsEmailConfirmation: !data.session }
  },

  logout: async () => {
    await supabase.auth.signOut()
    set({ session: null, user: null })
  },
}))

export function requireUserId(): string {
  const userId = useAuthStore.getState().user?.id
  if (!userId) throw new Error('Not authenticated')
  return userId
}

/**
 * Supabase Auth Adapter for RedwoodJS
 *
 * Wraps @supabase/supabase-js auth methods in RedwoodJS's
 * createAuthentication() pattern. Provides useAuth() hook.
 */

import { createAuthentication } from '@redwoodjs/auth'

import { supabase } from './lib/supabaseClient'

function createSupabaseAuth() {
  return {
    type: 'custom' as const,
    client: supabase,

    login: async ({
      email,
      password,
    }: {
      email: string
      password: string
    }) => {
      console.log('[AUTH] login() called with email:', email)
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) {
        console.error('[AUTH] login() FAILED:', error.message, error)
        throw error
      }
      console.log('[AUTH] login() SUCCESS — session:', data.session?.user?.email, 'token:', !!data.session?.access_token)
      return data.session?.access_token
    },

    signup: async ({
      email,
      password,
    }: {
      email: string
      password: string
    }) => {
      console.log('[AUTH] signup() called with email:', email)
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) {
        console.error('[AUTH] signup() FAILED:', error.message, error)
        throw error
      }
      console.log('[AUTH] signup() SUCCESS — session:', !!data.session, 'user:', data.user?.email)
      return data.session?.access_token
    },

    logout: async () => {
      console.log('[AUTH] logout() called')
      await supabase.auth.signOut()
      console.log('[AUTH] logout() complete')
    },

    restoreAuthState: async () => {
      console.log('[AUTH] restoreAuthState() called')
      const { data } = await supabase.auth.getSession()
      console.log('[AUTH] restoreAuthState() session exists:', !!data.session)
      return data.session?.user ?? null
    },

    getToken: async () => {
      const { data } = await supabase.auth.getSession()
      const accessToken = data.session?.access_token ?? null
      console.log('[AUTH] getToken() — session:', !!data.session, 'token:', !!accessToken)
      return accessToken
    },

    getUserMetadata: async () => {
      const { data } = await supabase.auth.getUser()
      console.log('[AUTH] getUserMetadata() — user:', !!data.user, data.user?.email)
      return data.user
    },
  }
}

export const { AuthProvider, useAuth } = createAuthentication(
  createSupabaseAuth()
)

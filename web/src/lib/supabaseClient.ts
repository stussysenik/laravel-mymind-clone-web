/**
 * Supabase Client (Web-side)
 *
 * Browser-safe client using the anonymous key.
 * Re-exported from the singleton in supabase-browser so we only ever
 * instantiate one GoTrueClient per page (Supabase warns loudly otherwise).
 */

import { createClient as createSupabaseClient } from '@supabase/supabase-js'

import { createClient as getBrowserSupabase } from './supabase-browser'

// At module load we're always in a browser context on the web side of
// Redwood, so the singleton is available. Fall back to a fresh client only
// if we're somehow evaluated in SSR/test environments where window is absent.
const supabaseUrl = process.env.REDWOOD_ENV_SUPABASE_URL!
const supabaseAnonKey = process.env.REDWOOD_ENV_SUPABASE_ANON_KEY!

export const supabase =
  getBrowserSupabase() ?? createSupabaseClient(supabaseUrl, supabaseAnonKey)

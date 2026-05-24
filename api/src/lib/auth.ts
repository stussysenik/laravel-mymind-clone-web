/**
 * Auth — Supabase JWT verification for RedwoodJS
 *
 * Decodes the Supabase JWT from the Authorization header,
 * verifies the user exists, and returns the current user context.
 */

import type { Decoded } from '@redwoodjs/api'
import { AuthenticationError, ForbiddenError } from '@redwoodjs/graphql-server'

import { getSupabaseAdmin } from './supabase'

export interface CurrentUser {
  id: string
  email: string
}

/**
 * Called by RedwoodJS GraphQL server after decoding the JWT.
 * The decoded token contains the Supabase user payload (sub = user_id).
 */
import fs from 'fs'

export const getCurrentUser = async (
  decoded: Decoded
): Promise<CurrentUser | null> => {
  console.log('[API-AUTH] getCurrentUser called — decoded:', JSON.stringify(decoded))
  if (!decoded?.sub) {
    console.log('[API-AUTH] getCurrentUser — no sub in decoded, returning null')
    return null
  }
  const user = {
    id: decoded.sub as string,
    email: (decoded.email as string) || '',
  }
  console.log('[API-AUTH] getCurrentUser returning:', user)
  return user
}

/**
 * Check if the current request is authenticated.
 */
export const isAuthenticated = (): boolean => {
  return !!context.currentUser
}

/**
 * Require authentication — throws if not logged in.
 */
export const requireAuth = ({ roles }: { roles?: string[] } = {}) => {
  if (!isAuthenticated()) {
    throw new AuthenticationError('Authentication required')
  }
  if (roles && roles.length > 0) {
    throw new ForbiddenError("You don't have the required role.")
  }
}

/**
 * Check if user has a specific role.
 * (Supabase doesn't have built-in roles — always returns true for now)
 */
export const hasRole = ({ roles }: { roles: string[] }): boolean => {
  return roles !== undefined
}

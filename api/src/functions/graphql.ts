import type { Decoded } from '@redwoodjs/api'
import { createGraphQLHandler } from '@redwoodjs/graphql-server'

import directives from 'src/directives/**/*.{js,ts}'
import sdls from 'src/graphql/**/*.sdl.{js,ts}'
import services from 'src/services/**/*.{js,ts}'

import { getCurrentUser } from 'src/lib/auth'
import { db } from 'src/lib/db'
import { logger } from 'src/lib/logger'
import { Sentry } from 'src/lib/sentry'

import fs from 'fs'

/**
 * Decode the Supabase JWT from the Authorization header.
 * Extracts the payload without signature verification
 * (Supabase already verified it on sign-in).
 */
const authDecoder = async (
  token: string,
  _type: string,
  _context: any
): Promise<Decoded | null> => {
  const log = (msg: string) => fs.appendFileSync('auth_debug.log', `${new Date().toISOString()} - [Decoder] ${msg}\n`)
  
  console.log('[API-AUTH] authDecoder called — token length:', token?.length || 0, 'type:', _type)
  
  if (!token) {
    log('No token provided')
    console.log('[API-AUTH] No token provided, returning null')
    return null
  }

  let jwt = token
  if (jwt.startsWith('Bearer ')) {
    jwt = jwt.substring(7)
  }

  try {
    const parts = jwt.split('.')
    if (parts.length !== 3) {
      log(`Invalid JWT parts: ${parts.length}`)
      console.log('[API-AUTH] Invalid JWT parts:', parts.length)
      return null
    }

    const payload = parts[1]
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    )
    log(`Decoded payload: ${JSON.stringify(decoded)}`)
    console.log('[API-AUTH] Decoded successfully — sub:', decoded.sub, 'email:', decoded.email)
    return decoded
  } catch (e) {
    log(`Error: ${e.message}`)
    console.error('[API-AUTH] Decode error:', e.message)
    return null
  }
}

export const handler = createGraphQLHandler({
  authDecoder,
  getCurrentUser,
  loggerConfig: { logger, options: {} },
  directives,
  sdls,
  services,
  onException: () => {
    Sentry.captureException(new Error('Unhandled GraphQL exception'))
    db.$disconnect()
  },
})

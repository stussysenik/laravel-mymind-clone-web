import type { Decoded } from '@redwoodjs/api'
import { AuthenticationError, ForbiddenError } from '@redwoodjs/graphql-server'

import { context } from '@redwoodjs/context'

export interface CurrentUser {
  id: string
  email: string
}

const readHeader = (event: any, name: string): string | undefined => {
  if (!event?.headers) return undefined
  if (typeof event.headers.get === 'function') {
    return event.headers.get(name) ?? undefined
  }
  return event.headers[name] ?? event.headers[name.toLowerCase()]
}

const extractJwt = (input: string): string | null => {
  if (!input) return null
  const parts = input.split(' ')
  return parts.length === 2 ? parts[1] : parts[0]
}

const decodeUser = (input: string): CurrentUser | null => {
  try {
    const [, payload] = input.split('.')
    if (!payload) return null
    const decoded: any = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    )
    if (!decoded?.sub) return null
    return { id: decoded.sub, email: decoded.email ?? '' }
  } catch {
    return null
  }
}

declare var global: { __rw_request?: any }

export const setRequest = (req: any) => {
  global.__rw_request = req
}

export const decodeJwt = (event: any): CurrentUser | null => {
  const authHeader = readHeader(event, 'Authorization')
  const jwt = extractJwt(authHeader)
  if (!jwt) return null
  return decodeUser(jwt)
}

export const getCurrentUserFromRequest = (): CurrentUser | null => {
  const req = global.__rw_request
  if (!req) return null
  return decodeJwt(req)
}

export const authDecoder = async (
  token: string,
  type: string,
): Promise<Decoded | null> => {
  const decoded = decodeUser(token)
  if (!decoded) return null
  return { sub: decoded.id, email: decoded.email } as unknown as Decoded
}

export const getCurrentUser = async (
  decoded: Decoded
): Promise<CurrentUser | null> => {
  if (!decoded?.sub) return null
  return { id: decoded.sub as string, email: (decoded as any).email ?? '' }
}

export const isAuthenticated = (): boolean => {
  return !!(context.currentUser || getCurrentUserFromRequest())
}

export const requireAuth = ({ roles }: { roles?: string[] } = {}) => {
  if (!isAuthenticated()) {
    throw new AuthenticationError("You don't have permission to do that.")
  }
}

export const hasRole = ({ roles }: { roles: string[] }): boolean => {
  return roles !== undefined
}

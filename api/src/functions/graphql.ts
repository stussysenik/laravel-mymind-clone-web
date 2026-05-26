import type { Decoded } from '@redwoodjs/api'
import { createGraphQLHandler } from '@redwoodjs/graphql-server'

import { setContext } from '@redwoodjs/context'

import directives from 'src/directives/**/*.{js,ts}'
import sdls from 'src/graphql/**/*.{js,ts}'
import services from 'src/services/**/*.{js,ts}'

import { db } from 'src/lib/db'
import { logger } from 'src/lib/logger'
import { Sentry } from 'src/lib/sentry'
import { setRequest, decodeJwt } from 'src/lib/auth'

export const handler = createGraphQLHandler({
  loggerConfig: { logger, options: {} },
  directives,
  sdls,
  services,
  context: async ({ context: ctx }: any) => {
    const src = ctx?.event || ctx?.request
    if (!src) return {}

    const cu = decodeJwt(src)
    setRequest(src)
    if (cu) {
      setContext({ currentUser: cu })
    }
    return { currentUser: cu }
  },
  onException: () => {
    Sentry.captureException(new Error('Unhandled GraphQL exception'))
    db.$disconnect()
  },
})

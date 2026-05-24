import { useEffect, type ReactNode } from 'react'

import * as Sentry from '@sentry/react'
import { FatalErrorBoundary, RedwoodProvider } from '@redwoodjs/web'
import { RedwoodApolloProvider } from '@redwoodjs/web/apollo'

import FatalErrorPage from 'src/pages/FatalErrorPage'
import { AuthProvider, useAuth } from 'src/auth'
import { prefetchCommonRenderers } from 'src/lib/lazy'
import { ThemeProvider } from 'src/lib/theme'

import 'virtual:uno.css'
import './index.css'

// Sentry — no-ops when DSN is absent
if (process.env.REDWOOD_ENV_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.REDWOOD_ENV_SENTRY_DSN,
    environment: process.env.NODE_ENV,
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    beforeSend(event) {
      if (!event.exception) return null
      return event
    },
  })
}

function ColdStartPrefetch() {
  useEffect(() => {
    prefetchCommonRenderers()
  }, [])
  return null
}

interface AppProps {
  children?: ReactNode
}

const App = ({ children }: AppProps) => (
  <Sentry.ErrorBoundary fallback={<FatalErrorPage />}>
    <FatalErrorBoundary page={FatalErrorPage}>
      <RedwoodProvider titleTemplate="%PageTitle | %AppTitle">
        <AuthProvider>
          <RedwoodApolloProvider useAuth={useAuth}>
            <ThemeProvider>
              <ColdStartPrefetch />
              {children}
            </ThemeProvider>
          </RedwoodApolloProvider>
        </AuthProvider>
      </RedwoodProvider>
    </FatalErrorBoundary>
  </Sentry.ErrorBoundary>
)

export default App

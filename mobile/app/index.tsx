/**
 * Root index — immediately redirects to the tab navigator (authenticated) or
 * the login screen (unauthenticated).  No visual output.
 */

import { Redirect } from 'expo-router'

import { useAuth } from '@/contexts/AuthContext'

export default function Index() {
  const { isLoading, isAuthenticated } = useAuth()

  if (isLoading) return null

  return isAuthenticated ? (
    <Redirect href="/(tabs)/feed" />
  ) : (
    <Redirect href="/login" />
  )
}

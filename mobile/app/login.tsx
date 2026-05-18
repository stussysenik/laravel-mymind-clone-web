import { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import * as Haptics from 'expo-haptics'

import { useAuth } from '@/contexts/AuthContext'
import { useColors } from '@/hooks/useColors'

export default function LoginScreen() {
  const insets = useSafeAreaInsets()
  const colors = useColors()
  const { signIn, error, isAuthenticated } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (isAuthenticated) {
    router.replace('/(tabs)/feed')
    return null
  }

  const handleSignIn = async () => {
    if (!email || !password || submitting) return
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setSubmitting(true)
    await signIn(email.trim(), password)
    setSubmitting(false)
  }

  const s = styles(colors, insets)

  return (
    <KeyboardAvoidingView
      style={s.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={s.container}>
        {/* Logo mark */}
        <View style={s.logoWrap}>
          <View style={s.logoDot} />
          <Text style={s.logoText}>BYOA</Text>
        </View>

        <Text style={s.tagline}>Build Your Own Algorithm</Text>

        <View style={s.form}>
          <TextInput
            style={s.input}
            placeholder="Email"
            placeholderTextColor={colors.foregroundSubtle}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            accessibilityLabel="Email address"
          />
          <TextInput
            style={s.input}
            placeholder="Password"
            placeholderTextColor={colors.foregroundSubtle}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={handleSignIn}
            accessibilityLabel="Password"
          />

          {error ? <Text style={s.error}>{error}</Text> : null}

          <TouchableOpacity
            style={[s.btn, submitting && s.btnDisabled]}
            onPress={handleSignIn}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            activeOpacity={0.8}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.btnText}>Sign in</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = (
  colors: ReturnType<typeof useColors>,
  insets: ReturnType<typeof useSafeAreaInsets>
) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 32,
      paddingTop: insets.top,
      paddingBottom: insets.bottom + 24,
    },
    logoWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 8,
    },
    logoDot: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.accentPrimary,
    },
    logoText: {
      fontSize: 28,
      fontWeight: '700',
      color: colors.foreground,
      letterSpacing: -0.5,
    },
    tagline: {
      fontSize: 14,
      color: colors.foregroundMuted,
      marginBottom: 48,
    },
    form: {
      gap: 12,
    },
    input: {
      height: 52,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.backgroundSecondary,
      paddingHorizontal: 16,
      fontSize: 15,
      color: colors.foreground,
    },
    error: {
      fontSize: 13,
      color: colors.error,
      marginTop: 4,
    },
    btn: {
      height: 52,
      borderRadius: 10,
      backgroundColor: colors.accentPrimary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 8,
    },
    btnDisabled: {
      opacity: 0.6,
    },
    btnText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#ffffff',
    },
  })

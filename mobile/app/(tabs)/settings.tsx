import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch,
  ScrollView,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useColorScheme } from 'react-native'
import * as Haptics from 'expo-haptics'

import { useAuth } from '@/contexts/AuthContext'
import { useColors } from '@/hooks/useColors'

export default function SettingsScreen() {
  const insets = useSafeAreaInsets()
  const colors = useColors()
  const { email, signOut } = useAuth()
  const scheme = useColorScheme()

  const s = styles(colors, insets)

  const handleSignOut = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    signOut()
  }

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      {/* Account section */}
      <Text style={s.sectionLabel}>Account</Text>
      <View style={s.section}>
        <View style={s.row}>
          <Text style={s.rowLabel}>Email</Text>
          <Text style={s.rowValue} numberOfLines={1}>{email ?? '—'}</Text>
        </View>
      </View>

      {/* Appearance */}
      <Text style={s.sectionLabel}>Appearance</Text>
      <View style={s.section}>
        <View style={s.row}>
          <Text style={s.rowLabel}>System theme</Text>
          <Text style={s.rowValue}>{scheme === 'dark' ? 'Dark' : 'Light'}</Text>
        </View>
      </View>

      {/* About */}
      <Text style={s.sectionLabel}>About</Text>
      <View style={s.section}>
        <View style={s.row}>
          <Text style={s.rowLabel}>Version</Text>
          <Text style={s.rowValue}>0.1.0</Text>
        </View>
        <View style={[s.row, s.rowLast]}>
          <Text style={s.rowLabel}>Backend</Text>
          <Text style={s.rowValue} numberOfLines={1}>
            {process.env.EXPO_PUBLIC_API_URL ?? 'localhost:5000'}
          </Text>
        </View>
      </View>

      <TouchableOpacity style={s.signOutBtn} onPress={handleSignOut} activeOpacity={0.8}>
        <Text style={s.signOutText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}

const styles = (
  colors: ReturnType<typeof useColors>,
  insets: ReturnType<typeof useSafeAreaInsets>
) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    content: {
      paddingTop: insets.top + 24,
      paddingBottom: insets.bottom + 32,
      paddingHorizontal: 20,
    },
    sectionLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.foregroundSubtle,
      letterSpacing: 0.8,
      textTransform: 'uppercase',
      marginBottom: 8,
      marginTop: 24,
    },
    section: {
      backgroundColor: colors.backgroundSecondary,
      borderRadius: 12,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowLabel: { fontSize: 15, color: colors.foreground },
    rowValue: { fontSize: 14, color: colors.foregroundMuted, maxWidth: '55%', textAlign: 'right' },
    signOutBtn: {
      marginTop: 40,
      height: 52,
      borderRadius: 12,
      backgroundColor: colors.error,
      alignItems: 'center',
      justifyContent: 'center',
    },
    signOutText: { fontSize: 15, fontWeight: '600', color: '#fff' },
  })

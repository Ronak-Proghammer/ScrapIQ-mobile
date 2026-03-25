import { useRouter } from 'expo-router'
import { useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { supabase } from '../lib/supabase'

type Role = 'user' | 'driver'
type Mode = 'signin' | 'signup'

export default function LoginScreen() {
  const router = useRouter()

  const [role, setRole] = useState<Role | null>(null)
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const [showPassword, setShowPassword] = useState(false)

  // ── helpers ────────────────────────────────────────────────
  const fetchRoleAndRedirect = async (userId: string) => {
    // small delay to let session establish
    await new Promise(resolve => setTimeout(resolve, 500))
    
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()
  
    if (error || !data) {
      Alert.alert('Error', error?.message || 'Could not fetch profile.')
      return
    }
  
    if (data.role === 'driver') {
      router.replace('/driver' as any)
    } else {
      router.replace('/user' as any)
    }
  }

  const handleSignIn = async () => {
    if (!email || !password) {
      Alert.alert('Missing fields', 'Please enter your email and password.')
      return
    }
    setLoading(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      Alert.alert('Sign In Failed', error.message)
      setLoading(false)
      return
    }
    await fetchRoleAndRedirect(data.user.id)
    setLoading(false)
  }

  const handleSignUp = async () => {
    if (!name || !email || !password) {
      Alert.alert('Missing fields', 'Please fill in all fields.')
      return
    }
    if (password.length < 6) {
      Alert.alert('Weak password', 'Password must be at least 6 characters.')
      return
    }
    setLoading(true)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name, role: 'user' },
      },
    })
    if (error) {
      Alert.alert('Sign Up Failed', error.message)
      setLoading(false)
      return
    }
    if (data.user) {
      Alert.alert(
        'Account Created ✅',
        'Welcome to ScrapIQ! You can now log in.',
        [{ text: 'OK', onPress: () => setMode('signin') }]
      )
    }
    setLoading(false)
  }

  // ── STEP 1: Role picker ────────────────────────────────────
  if (!role) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.top}>
          <Text style={styles.logo}>ScrapIQ</Text>
          <Text style={styles.tagline}>On-demand garbage pickup</Text>
        </View>

        <Text style={styles.pickLabel}>I am a...</Text>

        <TouchableOpacity
          style={styles.roleCard}
          onPress={() => { setRole('user'); setMode('signin') }}
        >
          <Text style={styles.roleIcon}>🏠</Text>
          <View>
            <Text style={styles.roleTitle}>Resident</Text>
            <Text style={styles.roleSub}>Report garbage for pickup</Text>
          </View>
          <Text style={styles.roleArrow}>→</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.roleCard, styles.roleCardDriver]}
          onPress={() => { setRole('driver'); setMode('signin') }}
        >
          <Text style={styles.roleIcon}>🚛</Text>
          <View>
            <Text style={styles.roleTitle}>Driver / Collector</Text>
            <Text style={styles.roleSub}>Accept and complete jobs</Text>
          </View>
          <Text style={styles.roleArrow}>→</Text>
        </TouchableOpacity>
      </SafeAreaView>
    )
  }

  // ── STEP 2: Sign in / Sign up form ─────────────────────────
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
    >
      <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">

        {/* Back button */}
        <TouchableOpacity style={styles.back} onPress={() => setRole(null)}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        {/* Header */}
        <Text style={styles.logo}>ScrapIQ</Text>
        <View style={styles.rolePill}>
          <Text style={styles.rolePillText}>
            {role === 'driver' ? '🚛' : '🏠'}
          </Text>
        </View>

        {/* Tab switcher — only for users */}
        {role === 'user' && (
          <View style={styles.modeTabs}>
            <TouchableOpacity
              style={[styles.modeTab, mode === 'signin' && styles.modeTabActive]}
              onPress={() => setMode('signin')}
            >
              <Text style={[styles.modeTabText, mode === 'signin' && styles.modeTabTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeTab, mode === 'signup' && styles.modeTabActive]}
              onPress={() => setMode('signup')}
            >
              <Text style={[styles.modeTabText, mode === 'signup' && styles.modeTabTextActive]}>
                Sign Up
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Form card */}
        <View style={styles.card}>

          {mode === 'signup' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="John Smith"
                placeholderTextColor="#3d5570"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="you@email.com"
              placeholderTextColor="#3d5570"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Password</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={[styles.input, { flex: 1, borderWidth: 0 }]}
                placeholder="••••••••"
                placeholderTextColor="#3d5570"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(prev => !prev)}
                style={styles.eyeBtn}
              >
                <Text style={styles.eyeIcon}>{showPassword ? '🙈' : '👁️'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.6 }]}
            onPress={mode === 'signin' ? handleSignIn : handleSignUp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Driver note */}
          {role === 'driver' && (
            <Text style={styles.driverNote}>
              Driver accounts are created by admin.{'\n'}Contact your supervisor if you need access.
            </Text>
          )}

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f1117',
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f1117',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1e2a3a',
  },
  eyeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  eyeIcon: {
    fontSize: 16,
  },

  // Role picker
  top: {
    alignItems: 'center',
    marginBottom: 48,
  },
  logo: {
    fontSize: 42,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -1,
    textAlign: 'center',
    marginBottom: 6,
  },
  tagline: {
    fontSize: 14,
    color: '#7b9ab8',
  },
  pickLabel: {
    fontSize: 13,
    color: '#3d5570',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 16,
    paddingHorizontal: 24,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 24,
    marginBottom: 12,
    padding: 20,
    backgroundColor: '#161b27',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e2a3a',
  },
  roleCardDriver: {
    borderColor: '#3b82f630',
  },
  roleIcon: {
    fontSize: 32,
  },
  roleTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#e2eaf5',
    marginBottom: 2,
  },
  roleSub: {
    fontSize: 12,
    color: '#7b9ab8',
  },
  roleArrow: {
    marginLeft: 'auto',
    fontSize: 18,
    color: '#3d5570',
  },

  // Form
  formScroll: {
    padding: 24,
    paddingTop: 60,
  },
  back: {
    marginBottom: 24,
  },
  backText: {
    fontSize: 14,
    color: '#3b82f6',
  },
  rolePill: {
    alignSelf: 'center',
    backgroundColor: '#3b82f618',
    borderWidth: 1,
    borderColor: '#3b82f640',
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 28,
    marginTop: 8,
  },
  rolePillText: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '600',
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#161b27',
    borderRadius: 10,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#1e2a3a',
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  modeTabActive: {
    backgroundColor: '#3b82f6',
  },
  modeTabText: {
    fontSize: 13,
    color: '#7b9ab8',
    fontWeight: '600',
  },
  modeTabTextActive: {
    color: '#fff',
  },
  card: {
    backgroundColor: '#161b27',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1e2a3a',
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 11,
    color: '#3d5570',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0f1117',
    borderRadius: 10,
    padding: 14,
    color: '#e2eaf5',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#1e2a3a',
  },
  submitBtn: {
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 6,
  },
  submitText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  driverNote: {
    marginTop: 16,
    fontSize: 12,
    color: '#3d5570',
    textAlign: 'center',
    lineHeight: 18,
  },
})
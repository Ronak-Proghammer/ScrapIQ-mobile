import {
  acceptPickup,
  getDriverActivePickup,
  getPendingPickups,
  subscribeToPendingPickups,
  supabase,
} from '@/lib/supabase'
import * as Notifications from 'expo-notifications'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import PickupCard from './components/PickupCard'
import ActiveJobScreen from './screens/ActiveJobScreen'

export default function DriverHome() {
  const [pendingPickups, setPendingPickups] = useState<any[]>([])
  const [activeJob, setActiveJob] = useState<any | null>(null)
  const [showMap, setShowMap] = useState(false)
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [driverId, setDriverId] = useState<string>('')
  const [driverEmail, setDriverEmail] = useState<string>('')

  const router = useRouter()

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList:   true,
      shouldPlaySound:  true,
      shouldSetBadge:   true,
    }),
  })

  useEffect(() => {
    init();
    requestNotificationPermission()
  }, [])

  const init = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    setDriverId(session.user.id)
    setDriverEmail(session.user.email!)

    const { data: active } = await getDriverActivePickup(session.user.id)
    if (active) setActiveJob(active)

    await loadPending()

    setLoading(false)

    subscribeToPendingPickups((payload) => {
      console.log('New pickup received via Realtime:', payload.new.id)
      setPendingPickups(prev => [payload.new, ...prev])
      sendNewPickupNotification(payload.new)
    })
  }

  const requestNotificationPermission = async () => {
    const { status: existing } = await Notifications.getPermissionsAsync()
    console.log('Existing permission status:', existing)

    const { status } = await Notifications.requestPermissionsAsync()
    console.log('Requested permission status:', status)
  }

  const sendNewPickupNotification = async (pickup: any) => {
    console.log('Sending notification for pickup:', pickup.id)
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: '🗑 New Pickup Request!',
          body: pickup.address || `${pickup.lat?.toFixed(4)}, ${pickup.lng?.toFixed(4)}`,
          sound: true,
          data: { pickupId: pickup.id },
        },
        trigger: null,
      })
      console.log('Notification scheduled with id:', id)
    } catch (err) {
      console.log('Notification error:', err)
    }
  }

  const loadPending = async () => {
    const { data } = await getPendingPickups()
    setPendingPickups(data ?? [])
  }

  const handleAccept = async (pickup: any) => {
    if (activeJob) {
      Alert.alert('Active Job', 'Please finish or abandon your current job before accepting a new one.')
      return
    }
    const { error } = await acceptPickup(pickup.id, driverId, driverEmail)
    if (!error) {
      setActiveJob(pickup)
      setShowMap(true)   // ← auto open map on first accept
    }
  }

  const handleDismiss = (pickup: any) => {
    setDismissed(prev => new Set(prev).add(pickup.id))
  }

  const handleComplete = () => {
    setActiveJob(null)
    setShowMap(false)
    loadPending()
  }

  const handleBack = () => {
    setShowMap(false)
  }

  const handleAbandon = () => {
    Alert.alert(
      'Abandon Job?',
      'This will release the job back to the pool for other drivers.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Abandon',
          style: 'destructive',
          onPress: async () => {
            await supabase
              .from('pickups')
              .update({
                status: 'pending',
                driver_id: null,
                driver_email: null,
                accepted_at: null,
              })
              .eq('id', activeJob.id)
            setActiveJob(null)
            setShowMap(false)
            loadPending()
          },
        },
      ]
    )
  }

  const onRefresh = async () => {
    setRefreshing(true)
    await loadPending()
    setRefreshing(false)
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    router.replace('/login' as any)
  }

  // ── Full map screen ────────────────────────────────────────
  if (showMap && activeJob) {
    return (
      <ActiveJobScreen
        pickup={activeJob}
        driverId={driverId}
        onComplete={handleComplete}
        onBack={handleBack}
      />
    )
  }

  // ── Home screen with active + pending sections ─────────────
  const visiblePickups = pendingPickups.filter(p => !dismissed.has(p.id))

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3b82f6" />
        }
      >

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.heading}>ScrapIQ Driver</Text>
          <TouchableOpacity onPress={signOut}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* ── Active Job Section ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Job</Text>

          {activeJob ? (
            <View style={styles.activeCard}>
              {/* Photo */}
              {activeJob.photo_url && (
                <Image
                  source={{ uri: activeJob.photo_url }}
                  style={styles.activePhoto}
                />
              )}

              {/* Info */}
              <View style={styles.activeInfo}>
                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>IN PROGRESS</Text>
                </View>
                <Text style={styles.activeAddr} numberOfLines={2}>
                  📍 {activeJob.address || `${activeJob.lat?.toFixed(5)}, ${activeJob.lng?.toFixed(5)}`}
                </Text>
                <Text style={styles.activeMeta}>
                  Submitted by {activeJob.user_email}
                </Text>
              </View>

              {/* Actions */}
              <View style={styles.activeActions}>
                <TouchableOpacity
                  style={styles.continueBtn}
                  onPress={() => setShowMap(true)}
                >
                  <Text style={styles.continueBtnText}>Continue →</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.abandonBtn}
                  onPress={handleAbandon}
                >
                  <Text style={styles.abandonBtnText}>Abandon</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.emptyActive}>
              <Text style={styles.emptyActiveText}>No active job — accept one below</Text>
            </View>
          )}
        </View>

        {/* ── Pending Jobs Section ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Pending Jobs{' '}
            <Text style={styles.sectionCount}>({visiblePickups.length})</Text>
          </Text>

          {loading ? (
            <ActivityIndicator color="#3b82f6" style={{ marginTop: 20 }} />
          ) : visiblePickups.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🎉</Text>
              <Text style={styles.emptyText}>No pending pickups right now</Text>
              <Text style={styles.emptySub}>Pull down to refresh</Text>
            </View>
          ) : (
            visiblePickups.map(pickup => (
              <PickupCard
                key={pickup.id}
                pickup={pickup}
                onAccept={handleAccept}
                onDismiss={handleDismiss}
              />
            ))
          )}
        </View>

        <TouchableOpacity
          onPress={async () => {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: 'Test Notification',
                body: 'Notifications are working!',
                sound: true,
              },
              trigger: null,
            })
            console.log('Test notification sent')
          }}
          style={{ margin: 16, backgroundColor: '#3b82f6', padding: 14, borderRadius: 10 }}
        >
          <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>
            Test Notification
          </Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0f1117' },
  scroll: { paddingBottom: 40 },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, borderBottomWidth: 1, borderBottomColor: '#1e2a3a',
  },
  heading: { fontSize: 22, fontWeight: '700', color: '#fff' },
  signOutText: { fontSize: 13, color: '#ef4444', fontWeight: '500' },

  section: { padding: 20, paddingBottom: 0 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#fff', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12 },
  sectionCount: { color: '#3d5570', fontWeight: '400' },

  // Active job card
  activeCard: {
    backgroundColor: '#161b27', borderRadius: 14,
    borderWidth: 1, borderColor: '#3b82f640', overflow: 'hidden',
  },
  activePhoto: { width: '100%', height: 160, resizeMode: 'cover' },
  activeInfo: { padding: 16 },
  activeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#3b82f618', borderWidth: 1, borderColor: '#3b82f640',
    borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 8,
  },
  activeBadgeText: { fontSize: 10, color: '#3b82f6', fontWeight: '700', letterSpacing: 1 },
  activeAddr: { fontSize: 14, color: '#e2eaf5', fontWeight: '600', marginBottom: 4 },
  activeMeta: { fontSize: 12, color: '#3d5570' },
  activeActions: {
    flexDirection: 'row', gap: 10,
    padding: 16, paddingTop: 0,
  },
  continueBtn: {
    flex: 1, backgroundColor: '#3b82f6',
    borderRadius: 10, padding: 14, alignItems: 'center',
  },
  continueBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  abandonBtn: {
    flex: 1, backgroundColor: 'transparent',
    borderRadius: 10, borderWidth: 1, borderColor: '#ef444450',
    padding: 14, alignItems: 'center',
  },
  abandonBtnText: { color: '#ef4444', fontWeight: '600', fontSize: 14 },

  // Empty active
  emptyActive: {
    backgroundColor: '#161b27', borderRadius: 14,
    borderWidth: 1, borderColor: '#1e2a3a', borderStyle: 'dashed',
    padding: 20, alignItems: 'center',
  },
  emptyActiveText: { fontSize: 13, color: '#3d5570' },

  // Pending empty
  empty: { alignItems: 'center', paddingTop: 40, paddingBottom: 20 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { fontSize: 15, color: '#7b9ab8', fontWeight: '500' },
  emptySub: { fontSize: 12, color: '#3d5570', marginTop: 4 },
})
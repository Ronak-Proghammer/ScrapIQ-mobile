import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity,
  Image, ScrollView, ActivityIndicator, Alert,
} from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import { supabase, uploadPhoto, createPickup, getUserPickups } from '@/lib/supabase'

const STATUS_COLOR: Record<string, string> = {
  pending:   '#f59e0b',
  accepted:  '#3b82f6',
  completed: '#10b981',
  expired:   '#ef4444',
}

export default function UserHome() {
  const router = useRouter()

  const signOut = async () => {
    await supabase.auth.signOut()
    router.replace('/login' as any)
  }

  const [photo, setPhoto] = useState<string | null>(null)
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const [pickups, setPickups] = useState<any[]>([])

  const pickPhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync()
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Camera permission is required.')
      return
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    })

    if (!result.canceled) {
      setPhoto(result.assets[0].uri)
      await getLocation()
    }
  }

  const getLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync()
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Location permission is required.')
      return
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
    setLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude })
  }

  const submitPickup = async () => {
    if (!photo || !location) return
    setLoading(true)
    console.log("here");
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Not logged in')

      const photoUrl = await uploadPhoto(session.user.id, photo)

      // Reverse geocode for a human-readable address
      const [address] = await Location.reverseGeocodeAsync({
        latitude: location.lat,
        longitude: location.lng,
      })
      const addressStr = address
        ? `${address.streetNumber ?? ''} ${address.street ?? ''}, ${address.city ?? ''}`
        : undefined

      const { data, error } = await createPickup({
        user_id: session.user.id,
        user_email: session.user.email!,
        lat: location.lat,
        lng: location.lng,
        address: addressStr,
        photo_url: photoUrl,
      })

      console.log('..... Final result - data:', data, 'error:', JSON.stringify(error))

      if (error) throw error

      setPhoto(null)
      setLocation(null)
      Alert.alert('Submitted!', 'A driver will be notified shortly.')
      loadPickups()
    } catch (err: any) {
      Alert.alert('Error', err.message)
    }

    setLoading(false)
  }

  const loadPickups = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    const { data } = await getUserPickups(session.user.id)
    if (data) setPickups(data)
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0f1117' }}>
      <ScrollView style={styles.container} contentContainerStyle={{ padding: 20 }}>
        <Text style={styles.heading}>ScrapIQ</Text>
        <Text style={styles.sub}>Tap below to report garbage for pickup</Text>

        {/* Camera button */}
        <TouchableOpacity style={styles.cameraBtn} onPress={pickPhoto}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.preview} />
          ) : (
            <>
              <Text style={styles.cameraIcon}>📸</Text>
              <Text style={styles.cameraLabel}>Take Photo of Garbage</Text>
            </>
          )}
        </TouchableOpacity>

        {location && (
          <Text style={styles.locationText}>
            📍 Location captured: {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
          </Text>
        )}

        {photo && location && (
          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.6 }]}
            onPress={submitPickup}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.submitLabel}>Submit Pickup Request</Text>
            }
          </TouchableOpacity>
        )}

        {/* My pickups */}
        {pickups.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>My Requests</Text>
            {pickups.map(p => (
              <View key={p.id} style={styles.pickupCard}>
                <Image source={{ uri: p.photo_url }} style={styles.thumbImg} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickupAddr} numberOfLines={1}>
                    {p.address || `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`}
                  </Text>
                  <Text style={styles.pickupDate}>
                    {new Date(p.created_at).toLocaleString()}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: STATUS_COLOR[p.status] + '22' }]}>
                    <Text style={[styles.statusText, { color: STATUS_COLOR[p.status] }]}>
                      {p.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <TouchableOpacity
        onPress={signOut}
        style={{ margin: 24, backgroundColor: '#ef4444', padding: 14, borderRadius: 10 }}
      >
        <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Sign Out</Text>
      </TouchableOpacity>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117' },
  heading: { fontSize: 32, fontWeight: '700', color: '#fff', marginBottom: 4 },
  sub: { fontSize: 14, color: '#7b9ab8', marginBottom: 24 },
  cameraBtn: {
    height: 220, borderRadius: 12, borderWidth: 1,
    borderColor: '#1e2a3a', borderStyle: 'dashed',
    backgroundColor: '#161b27',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16, overflow: 'hidden',
  },
  cameraIcon: { fontSize: 48, marginBottom: 8 },
  cameraLabel: { fontSize: 14, color: '#7b9ab8' },
  preview: { width: '100%', height: '100%', resizeMode: 'cover' },
  locationText: { fontSize: 12, color: '#3d5570', marginBottom: 16 },
  submitBtn: {
    backgroundColor: '#3b82f6', borderRadius: 10,
    padding: 16, alignItems: 'center', marginBottom: 32,
  },
  submitLabel: { color: '#fff', fontWeight: '600', fontSize: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#fff', marginBottom: 12 },
  pickupCard: {
    flexDirection: 'row', gap: 12, backgroundColor: '#161b27',
    borderRadius: 10, padding: 12, marginBottom: 10,
    borderWidth: 1, borderColor: '#1e2a3a',
  },
  thumbImg: { width: 64, height: 64, borderRadius: 8 },
  pickupAddr: { fontSize: 13, color: '#e2eaf5', fontWeight: '500', marginBottom: 2 },
  pickupDate: { fontSize: 11, color: '#3d5570', marginBottom: 6 },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  statusText: { fontSize: 10, fontWeight: '600', letterSpacing: 1 },
})

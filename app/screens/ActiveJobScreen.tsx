import { useState, useEffect } from 'react'
import {
    View, Text, StyleSheet, TouchableOpacity,
    Alert, ActivityIndicator, Image,
    Platform,
    Linking,
} from 'react-native'
import MapView, { Marker, Polyline } from 'react-native-maps'
import * as Location from 'expo-location'
import * as ImagePicker from 'expo-image-picker'
import { getDistance } from 'geolib'
import { completePickup, uploadDriverPhoto } from '@/lib/supabase'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const GEOFENCE_RADIUS_METERS = 20

interface Pickup {
    id: string
    lat: number
    lng: number
    address?: string
    photo_url: string
}

interface Props {
    pickup: Pickup
    driverId: string
    onComplete: () => void
    onBack: () => void
}

export default function ActiveJobScreen({ pickup, driverId, onComplete, onBack }: Props) {
    const [driverLoc, setDriverLoc] = useState<{ latitude: number; longitude: number } | null>(null)
    const [withinRange, setWithinRange] = useState(false)
    const [distanceM, setDistanceM] = useState<number | null>(null)
    const [verifyPhoto, setVerifyPhoto] = useState<string | null>(null)
    const [completing, setCompleting] = useState(false)

    // Track driver location live
    useEffect(() => {
        let sub: Location.LocationSubscription

            ; (async () => {
                const { status } = await Location.requestForegroundPermissionsAsync()
                if (status !== 'granted') return

                sub = await Location.watchPositionAsync(
                    { accuracy: Location.Accuracy.High, distanceInterval: 5 },
                    (loc) => {
                        const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude }
                        setDriverLoc(coords)

                        const dist = getDistance(
                            { latitude: loc.coords.latitude, longitude: loc.coords.longitude },
                            { latitude: pickup.lat, longitude: pickup.lng }
                        )
                        setDistanceM(dist)
                        setWithinRange(dist <= GEOFENCE_RADIUS_METERS)
                    }
                )
            })()

        return () => { sub?.remove() }
    }, [])

    const takeVerificationPhoto = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync()
        if (status !== 'granted') {
            Alert.alert('Permission needed', 'Camera permission is required.')
            return
        }
        const result = await ImagePicker.launchCameraAsync({ quality: 0.7 })
        if (!result.canceled) setVerifyPhoto(result.assets[0].uri)
    }

    const handleComplete = async () => {
        if (!verifyPhoto) return
        setCompleting(true)
        try {
            const photoUrl = await uploadDriverPhoto(driverId, verifyPhoto)
            const { error } = await completePickup(pickup.id, photoUrl)
            if (error) throw error
            Alert.alert('Job Complete! ✅', 'Great work. The user and admin have been notified.')
            onComplete()
        } catch (err: any) {
            Alert.alert('Error', err.message)
        }
        setCompleting(false)
    }

    const pickupRegion = {
        latitude: pickup.lat,
        longitude: pickup.lng,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
    }

    const router = useRouter();
    const insets = useSafeAreaInsets()

    const openNavigation = () => {
        const { lat, lng, address } = pickup
        const label = encodeURIComponent(address || 'Pickup Location')

        const url = Platform.select({
            ios: `maps://?q=${label}&ll=${lat},${lng}`,
            android: `geo:${lat},${lng}?q=${lat},${lng}(${label})`,
        })

        Linking.canOpenURL(url!).then(supported => {
            if (supported) {
                Linking.openURL(url!)
            } else {
                // Fallback to Google Maps in browser
                Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`)
            }
        })
    }

    return (
        <View style={styles.container}>

            {/* Safe area top with back button */}
            <View style={{ height: insets.top, backgroundColor: '#0f1117' }} />
            <View style={styles.topBar}>
                <TouchableOpacity
                    style={styles.backBtn}
                    onPress={onBack}
                >
                    <Text style={styles.backText}>← Back to Jobs</Text>
                </TouchableOpacity>
                <Text style={styles.topAddr} numberOfLines={1}>
                    📍 {pickup.address || `${pickup.lat.toFixed(5)}, ${pickup.lng.toFixed(5)}`}
                </Text>
            </View>

            {/* Map */}
            <MapView
                style={styles.map}
                initialRegion={pickupRegion}
                showsUserLocation
                followsUserLocation
            >
                <Marker
                    coordinate={{ latitude: pickup.lat, longitude: pickup.lng }}
                    title="Pickup Location"
                    description={pickup.address}
                    pinColor="#ef4444"
                />
                {driverLoc && (
                    <Polyline
                        coordinates={[driverLoc, { latitude: pickup.lat, longitude: pickup.lng }]}
                        strokeColor="#3b82f6"
                        strokeWidth={3}
                        lineDashPattern={[8, 4]}
                    />
                )}
            </MapView>

            <TouchableOpacity style={styles.navigateBtn} onPress={openNavigation}>
                <Text style={styles.navigateBtnText}>Navigate</Text>
            </TouchableOpacity>

            {/* Bottom panel */}
            <View style={[styles.panel, { paddingBottom: insets.bottom + 16 }]}>

                {/* Distance indicator */}
                <View style={[styles.distRow, withinRange && styles.distRowGreen]}>
                    <Text style={[styles.distText, withinRange && { color: '#10b981' }]}>
                        {distanceM !== null
                            ? withinRange
                                ? `✅ Within range (${distanceM}m) — camera unlocked`
                                : `${distanceM}m away — get within ${GEOFENCE_RADIUS_METERS}m to verify`
                            : 'Getting your location...'
                        }
                    </Text>
                </View>

                {/* Garbage photo reference */}
                <Text style={styles.label}>Garbage to collect:</Text>
                <Image source={{ uri: pickup.photo_url }} style={styles.refPhoto} />

                {/* Verification photo */}
                {withinRange && (
                    <>
                        <TouchableOpacity style={styles.cameraBtn} onPress={takeVerificationPhoto}>
                            {verifyPhoto ? (
                                <Image source={{ uri: verifyPhoto }} style={styles.verifyThumb} />
                            ) : (
                                <>
                                    <Text style={{ fontSize: 28 }}>📸</Text>
                                    <Text style={styles.cameraBtnText}>Take Verification Photo</Text>
                                </>
                            )}
                        </TouchableOpacity>

                        {verifyPhoto && (
                            <TouchableOpacity
                                style={[styles.completeBtn, completing && { opacity: 0.6 }]}
                                onPress={handleComplete}
                                disabled={completing}
                            >
                                {completing
                                    ? <ActivityIndicator color="#fff" />
                                    : <Text style={styles.completeBtnText}>Mark as Complete</Text>
                                }
                            </TouchableOpacity>
                        )}
                    </>
                )}
            </View>

        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0f1117' },
    map: { flex: 1 },
    panel: { backgroundColor: '#161b27', padding: 20, borderTopWidth: 1, borderTopColor: '#1e2a3a' },
    addr: { fontSize: 15, fontWeight: '600', color: '#e2eaf5', marginBottom: 10 },
    distRow: { backgroundColor: '#1e2a3a', borderRadius: 8, padding: 10, marginBottom: 14 },
    distRowGreen: { backgroundColor: '#10b98118', borderWidth: 1, borderColor: '#10b98140' },
    distText: { fontSize: 13, color: '#7b9ab8', textAlign: 'center' },
    label: { fontSize: 12, color: '#3d5570', marginBottom: 6, letterSpacing: 1 },
    refPhoto: { width: '100%', height: 100, borderRadius: 8, resizeMode: 'cover', marginBottom: 14 },
    cameraBtn: {
        height: 100, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed',
        borderColor: '#3b82f6', backgroundColor: '#3b82f608',
        alignItems: 'center', justifyContent: 'center', marginBottom: 12, overflow: 'hidden',
    },
    cameraBtnText: { fontSize: 13, color: '#3b82f6', marginTop: 4 },
    verifyThumb: { width: '100%', height: '100%', resizeMode: 'cover' },
    completeBtn: { backgroundColor: '#10b981', borderRadius: 10, padding: 16, alignItems: 'center' },
    completeBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
    topBar: {
        backgroundColor: '#0f1117',
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#1e2a3a',
    },
    backBtn: {
        marginBottom: 4,
    },
    backText: {
        fontSize: 13,
        color: '#3b82f6',
        fontWeight: '500',
    },
    topAddr: {
        fontSize: 13,
        color: '#7b9ab8',
        marginTop: 2,
    },
    navigateBtn: {
        backgroundColor: '#3b82f618',
        borderWidth: 1,
        borderColor: '#3b82f650',
        borderRadius: 10,
        padding: 12,
        alignItems: 'center',
        marginBottom: 12,
    },
    navigateBtnText: {
        color: '#3b82f6',
        fontWeight: '600',
        fontSize: 14,
    },
})

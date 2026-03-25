import { useRef } from 'react'
import {
  View, Text, Image, StyleSheet, Animated,
  PanResponder, Dimensions, TouchableOpacity,
} from 'react-native'

const SCREEN_W  = Dimensions.get('window').width
const SWIPE_THRESHOLD = SCREEN_W * 0.35

interface Pickup {
  id:         string
  photo_url:  string
  address?:   string
  lat:        number
  lng:        number
  user_email: string
  created_at: string
}

interface Props {
  pickup:    Pickup
  onAccept:  (pickup: Pickup) => void
  onDismiss: (pickup: Pickup) => void
}

export default function PickupCard({ pickup, onAccept, onDismiss }: Props) {
  const pan      = useRef(new Animated.ValueXY()).current
  const opacity  = useRef(new Animated.Value(1)).current

  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 5,

    onPanResponderMove: Animated.event([null, { dx: pan.x }], {
      useNativeDriver: false,
    }),

    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE_THRESHOLD) {
        // Swipe right → ACCEPT
        Animated.parallel([
          Animated.timing(pan.x,   { toValue: SCREEN_W, duration: 250, useNativeDriver: false }),
          Animated.timing(opacity,  { toValue: 0,        duration: 250, useNativeDriver: false }),
        ]).start(() => onAccept(pickup))
      } else if (g.dx < -SWIPE_THRESHOLD) {
        // Swipe left → DISMISS
        Animated.parallel([
          Animated.timing(pan.x,   { toValue: -SCREEN_W, duration: 250, useNativeDriver: false }),
          Animated.timing(opacity,  { toValue: 0,         duration: 250, useNativeDriver: false }),
        ]).start(() => onDismiss(pickup))
      } else {
        // Snap back
        Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start()
      }
    },
  })

  // Background colour hint based on swipe direction
  const bgColor = pan.x.interpolate({
    inputRange:  [-SCREEN_W / 2, 0, SCREEN_W / 2],
    outputRange: ['#ef444422', '#161b27', '#10b98122'],
    extrapolate: 'clamp',
  })

  const rotation = pan.x.interpolate({
    inputRange:  [-200, 0, 200],
    outputRange: ['-8deg', '0deg', '8deg'],
    extrapolate: 'clamp',
  })

  const waitMins = Math.floor(
    (Date.now() - new Date(pickup.created_at).getTime()) / 60000
  )

  return (
    <Animated.View
      style={[
        styles.card,
        {
          transform:       [{ translateX: pan.x }, { rotate: rotation }],
          opacity,
          backgroundColor: bgColor,
        },
      ]}
      {...panResponder.panHandlers}
    >
      <Image source={{ uri: pickup.photo_url }} style={styles.photo} />

      <View style={styles.info}>
        <Text style={styles.address} numberOfLines={2}>
          📍 {pickup.address || `${pickup.lat.toFixed(4)}, ${pickup.lng.toFixed(4)}`}
        </Text>
        <Text style={styles.meta}>
          Submitted by {pickup.user_email} · {waitMins}m ago
        </Text>
      </View>

      {/* Swipe hint labels */}
      <View style={styles.hintRow}>
        <View style={[styles.hintChip, { backgroundColor: '#ef444418', borderColor: '#ef444440' }]}>
          <Text style={[styles.hintText, { color: '#ef4444' }]}>← SKIP</Text>
        </View>
        <View style={[styles.hintChip, { backgroundColor: '#10b98118', borderColor: '#10b98140' }]}>
          <Text style={[styles.hintText, { color: '#10b981' }]}>ACCEPT →</Text>
        </View>
      </View>

      {/* Tap buttons as alternative to swipe */}
      <View style={styles.btnRow}>
        <TouchableOpacity style={[styles.btn, styles.btnSkip]} onPress={() => onDismiss(pickup)}>
          <Text style={styles.btnSkipText}>Skip</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnAccept]} onPress={() => onAccept(pickup)}>
          <Text style={styles.btnAcceptText}>Accept Job</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16, borderWidth: 1, borderColor: '#1e2a3a',
    overflow: 'hidden', marginBottom: 16,
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  photo:    { width: '100%', height: 200, resizeMode: 'cover' },
  info:     { padding: 16 },
  address:  { fontSize: 15, color: '#e2eaf5', fontWeight: '600', marginBottom: 4 },
  meta:     { fontSize: 12, color: '#3d5570' },
  hintRow:  { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 8 },
  hintChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  hintText: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  btnRow:   { flexDirection: 'row', gap: 10, padding: 16, paddingTop: 0 },
  btn:      { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
  btnSkip:  { backgroundColor: '#1e2a3a' },
  btnAccept:{ backgroundColor: '#10b981' },
  btnSkipText:   { color: '#7b9ab8', fontWeight: '600' },
  btnAcceptText: { color: '#fff', fontWeight: '700' },
})

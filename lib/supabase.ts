import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import { Platform } from 'react-native'

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
)

export async function uploadDriverPhoto(driverId: string, uri: string) {
  const ext      = uri.split('.').pop()?.toLowerCase() ?? 'jpg'
  const fileName = `driver-verify/${driverId}/${Date.now()}.${ext}`
  const mimeType = `image/${ext === 'jpg' ? 'jpeg' : ext}`

  const { data: { session } } = await supabase.auth.getSession()

  const formData = new FormData()
  formData.append('', {
    uri,
    name: fileName,
    type: mimeType,
  } as any)

  const response = await fetch(
    `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/pickup-photos/${fileName}`,
    {
      method:  'POST',
      headers: {
        'Authorization': `Bearer ${session?.access_token}`,
        'x-upsert':      'false',
      },
      body: formData,
    }
  )

  const result = await response.json()
  if (!response.ok) throw new Error(result.message ?? 'Upload failed')

  const publicUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/public/pickup-photos/${fileName}`
  return publicUrl
}

export async function completePickup(pickupId: string, driverPhotoUrl: string) {
  return supabase
    .from('pickups')
    .update({
      status: 'completed',
      driver_photo_url: driverPhotoUrl,
      completed_at: new Date().toISOString(),
    })
    .eq('id', pickupId)
}

export async function uploadPhoto(userId: string, uri: string) {
  const ext      = uri.split('.').pop()?.toLowerCase() ?? 'jpg'
  const fileName = `${userId}/${Date.now()}.${ext}`
  const mimeType = `image/${ext === 'jpg' ? 'jpeg' : ext}`

  const { data: { session } } = await supabase.auth.getSession()

  // Use FormData — most reliable on Android
  const formData = new FormData()
  formData.append('', {
    uri,
    name: fileName,
    type: mimeType,
  } as any)

  const response = await fetch(
    `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/pickup-photos/${fileName}`,
    {
      method:  'POST',
      headers: {
        'Authorization': `Bearer ${session?.access_token}`,
        'x-upsert':      'false',
      },
      body: formData,
    }
  )

  const result = await response.json()
  console.log('Upload result:', JSON.stringify(result))

  if (!response.ok) throw new Error(result.message ?? 'Upload failed')

  const publicUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/public/pickup-photos/${fileName}`
  return publicUrl
}

export async function createPickup(payload: {
  user_id: string
  user_email: string
  lat: number
  lng: number
  address?: string
  photo_url: string
}) {
  return supabase.from('pickups').insert(payload).select().single()
}

export async function getUserPickups(userId: string) {
  return supabase
    .from('pickups')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
}

export async function getPendingPickups() {
  return supabase
    .from('pickups')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
}

export async function acceptPickup(pickupId: string, driverId: string, driverEmail: string) {
  const { data, error } = await supabase
    .from('pickups')
    .update({
      status:       'accepted',
      driver_id:    driverId,
      driver_email: driverEmail,
      accepted_at:  new Date().toISOString(),
    })
    .eq('id', pickupId)
    .eq('status', 'pending')

    console.log('acceptPickup result:', JSON.stringify({ data, error }))
    return { data, error }
}

export function subscribeToPendingPickups(callback: (payload: any) => void) {
  return supabase
    .channel('pending-pickups')
    .on('postgres_changes', {
      event:  'INSERT',
      schema: 'public',
      table:  'pickups',
      // ← removed filter here
    }, (payload) => {
      // filter in JS instead
      if (payload.new.status === 'pending') {
        callback(payload)
      }
    })
    .subscribe((status) => {
      console.log('Realtime subscription status:', status)
    })
}

export async function getDriverActivePickup(driverId: string) {
  return supabase
    .from('pickups')
    .select('*')
    .eq('driver_id', driverId)
    .eq('status', 'accepted')
    .single()
}
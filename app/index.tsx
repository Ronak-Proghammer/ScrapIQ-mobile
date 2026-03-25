// app/index.tsx
import { Redirect } from 'expo-router'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { View, ActivityIndicator } from 'react-native'

export default function Index() {
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) {
        setLoading(false)
        return
      }
      const { data } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .single()
      setRole(data?.role ?? null)
      setLoading(false)
    })
  }, [])

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f1117' }}>
        <ActivityIndicator color="#3b82f6" />
      </View>
    )
  }

  if (!role) return <Redirect href="/login" />
  if (role === 'driver') return <Redirect href={"/driver" as any} />
  return <Redirect href={"/user" as any} />
}
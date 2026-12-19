import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient()
    await supabase.auth.signOut()
  } catch (err) {
    console.error('Error cerrando sesión en Supabase:', err)
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.delete('sanitas_session')
  return response
}

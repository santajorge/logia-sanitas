import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export async function POST() {
  // La sesión ahora se gestiona directamente mediante cookies firmadas de Supabase SSR.
  // Este endpoint verifica la sesión real por compatibilidad y limpia la cookie legacy.
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return NextResponse.json({ success: false, error: 'No autenticado.' }, { status: 401 })
  }

  const response = NextResponse.json({ success: true })
  response.cookies.delete('sanitas_session')
  return response
}

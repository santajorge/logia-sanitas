import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  return { url, key }
}

export async function createServerSupabaseClient() {
  const cookieStore = await cookies()
  const { url, key } = getSupabasePublicConfig()

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Ignorable cuando se invoca desde un Server Component
        }
      },
    },
  })
}

export function createAdminSupabaseClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}

/**
 * Valida la sesión real de Supabase Auth en el servidor y verifica que el hermano
 * esté activo y tenga uno de los roles permitidos.
 */
export async function requireRole(allowedRoles = []) {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'No autenticado. Iniciá sesión nuevamente.' },
        { status: 401 }
      ),
    }
  }

  const admin = createAdminSupabaseClient()
  const { data: hermano, error: errHermano } = await admin
    .from('hermanos')
    .select('id, nombre, apellido, email, rol_oficial, activo, estado')
    .eq('user_id', user.id)
    .single()

  if (errHermano || !hermano) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'Perfil de hermano no encontrado.' },
        { status: 403 }
      ),
    }
  }

  if (!hermano.activo || hermano.estado !== 'activo') {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'Tu cuenta no se encuentra activa en el Cuadro Lógico.' },
        { status: 403 }
      ),
    }
  }

  const rolesPermitidos = allowedRoles.includes('Venerable Maestro')
    ? [...allowedRoles, 'Administrador']
    : allowedRoles

  if (rolesPermitidos.length > 0 && !rolesPermitidos.includes(hermano.rol_oficial)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'No tenés permisos para realizar esta acción.' },
        { status: 403 }
      ),
    }
  }

  return { ok: true, user, hermano, supabase, admin }
}

/**
 * Verifica autorización para endpoints que pueden ser llamados tanto por Cron (con CRON_SECRET)
 * como manualmente desde el panel por un oficial autorizado.
 */
export async function requireCronOrRole(request, allowedRoles = []) {
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret) {
    const authHeader = request.headers.get('authorization') || ''
    const { searchParams } = new URL(request.url)
    const querySecret = searchParams.get('secret')

    if (authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret) {
      return {
        ok: true,
        isCron: true,
        hermano: null,
        admin: createAdminSupabaseClient(),
      }
    }
  }

  const roleCheck = await requireRole(allowedRoles)
  if (!roleCheck.ok) return roleCheck

  return { ...roleCheck, isCron: false }
}

/**
 * Escapa caracteres HTML para evitar inyección en correos electrónicos.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

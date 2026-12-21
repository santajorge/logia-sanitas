import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/supabase-server'
import {
  habilitarAccesoHermano,
  revocarAccesoHermano,
  rehabilitarAccesoHermano,
} from '@/lib/auth-admin-helpers'

export async function POST(request) {
  const auth = await requireRole(['Secretario', 'Venerable Maestro'])
  if (!auth.ok) return auth.response
  const supabaseAdmin = auth.admin

  try {
    const body = await request.json().catch(() => ({}))
    const { hermano_id, accion = 'habilitar', motivo = '' } = body

    if (!hermano_id) {
      return NextResponse.json(
        { ok: false, error: 'Identificador del hermano requerido.' },
        { status: 400 }
      )
    }

    const { data: hermano, error: errH } = await supabaseAdmin
      .from('hermanos')
      .select('id, nombre, apellido, email, activo, estado, user_id')
      .eq('id', hermano_id)
      .single()

    if (errH || !hermano) {
      return NextResponse.json(
        { ok: false, error: 'Hermano no encontrado.' },
        { status: 404 }
      )
    }

    const responsable =
      `${auth.hermano.nombre} ${auth.hermano.apellido}`.trim() || 'Secretaría'

    if (accion === 'revocar') {
      const res = await revocarAccesoHermano({
        admin: supabaseAdmin,
        hermano,
        responsable,
        motivo,
      })
      return NextResponse.json({ ok: true, ...res })
    }

    if (accion === 'rehabilitar') {
      const res = await rehabilitarAccesoHermano({
        admin: supabaseAdmin,
        hermano,
        responsable,
      })
      return NextResponse.json({ ok: true, ...res })
    }

    if (accion === 'habilitar' || accion === 'reenviar') {
      if (!hermano.activo || hermano.estado !== 'activo') {
        return NextResponse.json(
          { ok: false, error: 'No se puede enviar acceso a un hermano inactivo o dado de baja.' },
          { status: 400 }
        )
      }

      const origin = new URL(request.url).origin
      const baseUrl =
        process.env.NEXT_PUBLIC_SITE_URL ||
        (origin && !origin.includes('localhost') ? origin : 'https://logiasanitas763.com.ar')

      const res = await habilitarAccesoHermano({
        admin: supabaseAdmin,
        hermano,
        baseUrl,
        esReenvio: accion === 'reenviar',
        responsable,
      })

      return NextResponse.json({
        ok: true,
        ...res,
        mensaje:
          accion === 'reenviar'
            ? `Se reenvió el enlace de acceso a ${res.email}.`
            : `Cuenta habilitada y correo de bienvenida enviado a ${res.email}.`,
      })
    }

    return NextResponse.json(
      { ok: false, error: 'Acción no reconocida.' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Error en POST /api/secretaria/acceso-hermano:', error)
    return NextResponse.json(
      { ok: false, error: error.message || 'Error al gestionar el acceso.' },
      { status: 500 }
    )
  }
}

export async function GET(request) {
  const auth = await requireRole(['Secretario', 'Venerable Maestro'])
  if (!auth.ok) return auth.response
  const supabaseAdmin = auth.admin

  try {
    const { searchParams } = new URL(request.url)
    const hermano_id = searchParams.get('hermano_id')

    if (!hermano_id) {
      return NextResponse.json({ ok: false, error: 'hermano_id requerido' }, { status: 400 })
    }

    const { data: hermano } = await supabaseAdmin
      .from('hermanos')
      .select('id, user_id, email, activo, estado')
      .eq('id', hermano_id)
      .single()

    if (!hermano) {
      return NextResponse.json({ ok: false, error: 'Hermano no encontrado' }, { status: 404 })
    }

    if (!hermano.user_id) {
      return NextResponse.json({
        ok: true,
        tieneCuenta: false,
        bloqueado: false,
        ultimoIngreso: null,
      })
    }

    const { data: authRes } = await supabaseAdmin.auth.admin.getUserById(hermano.user_id)
    const authUser = authRes?.user
    const bannedUntil = authUser?.banned_until ? new Date(authUser.banned_until) : null
    const bloqueado = Boolean(bannedUntil && bannedUntil > new Date())

    return NextResponse.json({
      ok: true,
      tieneCuenta: Boolean(authUser),
      bloqueado,
      emailAuth: authUser?.email || null,
      ultimoIngreso: authUser?.last_sign_in_at || null,
    })
  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
}

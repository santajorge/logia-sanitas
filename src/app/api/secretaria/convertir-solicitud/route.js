import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/supabase-server'

export async function POST(request) {
  const auth = await requireRole(['Secretario', 'Venerable Maestro'])
  if (!auth.ok) return auth.response
  const supabaseAdmin = auth.admin

  try {
    const body = await request.json().catch(() => ({}))
    const { solicitud_id } = body

    if (!solicitud_id) {
      return NextResponse.json(
        { ok: false, error: 'Identificador de solicitud requerido.' },
        { status: 400 }
      )
    }

    const { data: solicitud, error: errSol } = await supabaseAdmin
      .from('solicitudes_web')
      .select('*')
      .eq('id', solicitud_id)
      .single()

    if (errSol || !solicitud) {
      return NextResponse.json(
        { ok: false, error: 'Solicitud no encontrada.' },
        { status: 404 }
      )
    }

    if (solicitud.estado === 'convertido' && solicitud.candidato_id) {
      return NextResponse.json({
        ok: true,
        candidato_id: solicitud.candidato_id,
        creado: false,
        mensaje: 'Esta solicitud ya había sido pasada al Tablero de Candidatos.',
      })
    }

    // Verificar si ya existe un candidato activo con el mismo email para evitar duplicados
    let candidatoId = null
    let creado = false

    if (solicitud.email) {
      const { data: existentes } = await supabaseAdmin
        .from('candidatos')
        .select('id')
        .ilike('email', solicitud.email.trim())
        .in('estado', ['contacto', 'circulacion', 'aplomacion', 'aprobado'])
        .limit(1)

      if (existentes && existentes.length > 0) {
        candidatoId = existentes[0].id
      }
    }

    if (!candidatoId) {
      const resumenNotas = [
        'Ingreso desde formulario web.',
        solicitud.edad ? `Edad: ${solicitud.edad} años.` : null,
        solicitud.profesion ? `Profesión/Actividad: ${solicitud.profesion}.` : null,
        `Motivación: ${solicitud.mensaje}`,
        solicitud.notas_secretaria ? `Notas de Secretaría: ${solicitud.notas_secretaria}` : null,
      ]
        .filter(Boolean)
        .join('\n')

      const { data: nuevoCand, error: errCand } = await supabaseAdmin
        .from('candidatos')
        .insert({
          nombre: solicitud.nombre.trim(),
          apellido: solicitud.apellido.trim(),
          email: solicitud.email?.trim() || null,
          telefono: solicitud.telefono?.trim() || null,
          estado: 'contacto',
          notas_seguimiento: resumenNotas,
        })
        .select('id')
        .single()

      if (errCand || !nuevoCand) {
        throw errCand || new Error('No se pudo crear el candidato.')
      }

      candidatoId = nuevoCand.id
      creado = true
    }

    const { error: errUpdate } = await supabaseAdmin
      .from('solicitudes_web')
      .update({
        estado: 'convertido',
        candidato_id: candidatoId,
      })
      .eq('id', solicitud_id)

    if (errUpdate) throw errUpdate

    return NextResponse.json({
      ok: true,
      candidato_id: candidatoId,
      creado,
      mensaje: creado
        ? `${solicitud.nombre} ${solicitud.apellido} fue incorporado a la columna "1. Contacto Inicial" del Tablero de Candidatos.`
        : `Se vinculó la solicitud con el expediente existente de ${solicitud.nombre} ${solicitud.apellido} en el Tablero de Candidatos.`,
    })
  } catch (error) {
    console.error('Error al convertir solicitud en candidato:', error)
    return NextResponse.json(
      { ok: false, error: error.message || 'Error al pasar la solicitud al tablero.' },
      { status: 500 }
    )
  }
}

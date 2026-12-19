import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/supabase-server'

export async function POST(request) {
  const auth = await requireRole(['Secretario', 'Venerable Maestro'])
  if (!auth.ok) return auth.response
  const supabaseAdmin = auth.admin

  try {
    const body = await request.json().catch(() => ({}))
    const { candidato_id, fecha_iniciacion, tipo_cuota_id } = body

    if (!candidato_id) {
      return NextResponse.json(
        { ok: false, error: 'Identificador del candidato requerido.' },
        { status: 400 }
      )
    }

    // 1. Traer datos del candidato
    const { data: candidato, error: errCand } = await supabaseAdmin
      .from('candidatos')
      .select('*')
      .eq('id', candidato_id)
      .single()

    if (errCand || !candidato) {
      return NextResponse.json(
        { ok: false, error: 'Candidato no encontrado.' },
        { status: 404 }
      )
    }

    if (candidato.estado === 'iniciado' && candidato.hermano_id) {
      return NextResponse.json({
        ok: true,
        hermano_id: candidato.hermano_id,
        creado: false,
        mensaje: 'Este candidato ya figuraba como iniciado y vinculado al Cuadro Lógico.',
      })
    }

    const fechaFinal =
      fecha_iniciacion ||
      candidato.fecha_iniciacion ||
      new Date().toISOString().split('T')[0]

    // 2. Verificar si ya existe en hermanos (por hermano_id previo o por email)
    let hermanoExistente = null
    if (candidato.hermano_id) {
      const { data } = await supabaseAdmin
        .from('hermanos')
        .select('id, nombre, apellido, fecha_iniciacion')
        .eq('id', candidato.hermano_id)
        .single()
      hermanoExistente = data
    }

    if (!hermanoExistente && candidato.email && candidato.email.trim()) {
      const { data } = await supabaseAdmin
        .from('hermanos')
        .select('id, nombre, apellido, fecha_iniciacion')
        .ilike('email', candidato.email.trim())
        .limit(1)
      if (data && data.length > 0) {
        hermanoExistente = data[0]
      }
    }

    let hermanoId = hermanoExistente?.id || null
    let creado = false

    // 3. Si no existía en hermanos, lo creamos automáticamente en Grado 1 (Aprendiz)
    if (!hermanoId) {
      let cuotaIdFinal = tipo_cuota_id || null
      if (!cuotaIdFinal) {
        const { data: tipos } = await supabaseAdmin
          .from('tipos_cuota')
          .select('id')
          .eq('activo', true)
          .order('nombre')
          .limit(1)
        cuotaIdFinal = tipos?.[0]?.id || null
      }

      const { data: nuevoHermano, error: errInsert } = await supabaseAdmin
        .from('hermanos')
        .insert({
          nombre: candidato.nombre.trim(),
          apellido: candidato.apellido.trim(),
          email: candidato.email?.trim() || null,
          telefono: candidato.telefono?.trim() || null,
          grado: 1,
          rol_oficial: 'Aprendiz',
          tipo_cuota_id: cuotaIdFinal,
          activo: true,
          estado: 'activo',
          exento: false,
          saldo: 0,
          fecha_iniciacion: fechaFinal,
        })
        .select('id')
        .single()

      if (errInsert || !nuevoHermano) {
        throw errInsert || new Error('No se pudo crear el registro del hermano.')
      }

      hermanoId = nuevoHermano.id
      creado = true
    } else if (!hermanoExistente.fecha_iniciacion) {
      await supabaseAdmin
        .from('hermanos')
        .update({ fecha_iniciacion: fechaFinal })
        .eq('id', hermanoId)
    }

    // 4. Pasar candidato a estado 'iniciado' y vincular hermano_id
    const { error: errUpdateCand } = await supabaseAdmin
      .from('candidatos')
      .update({
        estado: 'iniciado',
        fecha_iniciacion: fechaFinal,
        hermano_id: hermanoId,
      })
      .eq('id', candidato_id)

    if (errUpdateCand) {
      throw errUpdateCand
    }

    // 5. Registrar en auditoría
    const responsable =
      `${auth.hermano.nombre} ${auth.hermano.apellido}`.trim() || 'Secretario'
    await supabaseAdmin.from('auditoria').insert({
      accion: 'candidato_iniciado',
      hermano_id: hermanoId,
      detalle: `Iniciación confirmada para ${candidato.nombre} ${candidato.apellido} (fecha ${fechaFinal}). ${creado ? 'Alta automática en Cuadro Lógico (Grado 1).' : 'Vinculado a ficha existente en Cuadro Lógico.'}`,
      usuario: responsable,
    })

    return NextResponse.json({
      ok: true,
      hermano_id: hermanoId,
      creado,
      mensaje: creado
        ? `¡Iniciación confirmada! ${candidato.nombre} ${candidato.apellido} pasó al Cuadro Lógico (Grado 1) y su expediente quedó archivado en el Historial de Iniciados.`
        : `¡Iniciación confirmada! Se vinculó el expediente de ${candidato.nombre} ${candidato.apellido} con su ficha existente en el Cuadro Lógico.`,
    })
  } catch (error) {
    console.error('Error al confirmar iniciación:', error)
    return NextResponse.json(
      { ok: false, error: error.message || 'Error al procesar la iniciación.' },
      { status: 500 }
    )
  }
}

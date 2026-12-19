import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/supabase-server'

// Registrar un cargo/débito extraordinario a la cuenta de un hermano
export async function POST(request) {
  const auth = await requireRole(['Tesorero', 'Venerable Maestro', 'Secretario'])
  if (!auth.ok) return auth.response
  const supabaseAdmin = auth.admin

  try {
    const body = await request.json().catch(() => ({}))
    const { hermano_id, concepto, monto, fecha, notas = '', registrado_por } = body
    const responsable =
      (registrado_por && registrado_por.trim()) ||
      `${auth.hermano.nombre} ${auth.hermano.apellido}`.trim() ||
      'Tesorero'

    if (!hermano_id) {
      return NextResponse.json({ ok: false, error: 'Identificador del hermano requerido.' }, { status: 400 })
    }
    if (!concepto || !concepto.trim()) {
      return NextResponse.json({ ok: false, error: 'El concepto del cargo es obligatorio.' }, { status: 400 })
    }
    const montoNum = parseFloat(monto)
    if (isNaN(montoNum) || montoNum <= 0) {
      return NextResponse.json({ ok: false, error: 'El monto debe ser un número positivo.' }, { status: 400 })
    }

    // Traer el hermano actual para conocer su saldo
    const { data: hermano, error: errHermano } = await supabaseAdmin
      .from('hermanos')
      .select('id, nombre, apellido, saldo')
      .eq('id', hermano_id)
      .single()

    if (errHermano || !hermano) {
      return NextResponse.json({ ok: false, error: 'Hermano no encontrado.' }, { status: 404 })
    }

    const saldoActual = Number(hermano.saldo) || 0
    const nuevoSaldo = saldoActual - montoNum

    // Actualizar saldo en la tabla de hermanos
    const { error: errUpdate } = await supabaseAdmin
      .from('hermanos')
      .update({ saldo: nuevoSaldo })
      .eq('id', hermano_id)

    if (errUpdate) {
      return NextResponse.json({ ok: false, error: 'Error al actualizar el saldo del hermano.' }, { status: 500 })
    }

    // Registrar en auditoría para que quede constancia en el legajo financiero
    const fechaCargo = fecha || new Date().toISOString().split('T')[0]
    const detalleTexto = `Cargo extraordinario: ${concepto.trim()} — $${montoNum.toLocaleString('es-AR')}. Fecha: ${fechaCargo}. Detalle: ${notas?.trim() || 'Sin observaciones'}. Saldo nuevo: $${nuevoSaldo}.`

    const { error: errAudit } = await supabaseAdmin
      .from('auditoria')
      .insert({
        accion: 'cargo_extraordinario',
        hermano_id: hermano_id,
        monto: montoNum,
        detalle: detalleTexto,
        usuario: responsable
      })

    if (errAudit) {
      console.warn('Aviso: cargo aplicado pero error al asentar auditoría:', errAudit)
    }

    return NextResponse.json({
      ok: true,
      nuevoSaldo,
      mensaje: `Cargo de $${montoNum.toLocaleString('es-AR')} por "${concepto}" aplicado correctamente.`
    })

  } catch (error) {
    console.error('Error al asentar cargo extraordinario:', error)
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
}

// Obtener cargos y movimientos financieros del legajo de un hermano
export async function GET(request) {
  const auth = await requireRole(['Tesorero', 'Venerable Maestro', 'Secretario'])
  if (!auth.ok) return auth.response
  const supabaseAdmin = auth.admin

  try {
    const { searchParams } = new URL(request.url)
    const hermano_id = searchParams.get('hermano_id')

    if (!hermano_id) {
      return NextResponse.json({ ok: false, error: 'hermano_id requerido' }, { status: 400 })
    }

    const { data: movimientos, error } = await supabaseAdmin
      .from('auditoria')
      .select('id, accion, monto, detalle, usuario, created_at')
      .eq('hermano_id', hermano_id)
      .in('accion', [
        'cargo_extraordinario',
        'devengamiento_cuota',
        'pago_registrado',
        'cargo_anulado',
        'devengamiento_anulado',
        'pago_anulado'
      ])
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) throw error

    return NextResponse.json({ ok: true, movimientos: movimientos || [] })

  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
}

// Anular / eliminar una cápita devengada o un cargo extraordinario erróneo
export async function DELETE(request) {
  const auth = await requireRole(['Tesorero', 'Venerable Maestro'])
  if (!auth.ok) return auth.response
  const supabaseAdmin = auth.admin

  try {
    const body = await request.json().catch(() => ({}))
    const { searchParams } = new URL(request.url)
    const movimiento_id = body.movimiento_id || searchParams.get('movimiento_id')
    const motivo = (body.motivo || '').trim()
    const anulado_por =
      (body.anulado_por && body.anulado_por.trim()) ||
      `${auth.hermano.nombre} ${auth.hermano.apellido}`.trim() ||
      'Tesorero'

    if (!movimiento_id) {
      return NextResponse.json({ ok: false, error: 'Identificador del movimiento requerido.' }, { status: 400 })
    }

    // 1. Buscar el movimiento en auditoría y validar que sea anulable
    const { data: movimiento, error: errMov } = await supabaseAdmin
      .from('auditoria')
      .select('id, accion, hermano_id, monto, detalle, usuario, created_at')
      .eq('id', movimiento_id)
      .single()

    if (errMov || !movimiento) {
      return NextResponse.json({ ok: false, error: 'Movimiento no encontrado o ya fue anulado.' }, { status: 404 })
    }

    if (!['cargo_extraordinario', 'devengamiento_cuota'].includes(movimiento.accion)) {
      return NextResponse.json(
        { ok: false, error: 'Solo se pueden anular cápitas devengadas o cargos extraordinarios desde este endpoint.' },
        { status: 400 }
      )
    }

    const montoNum = Number(movimiento.monto)
    if (!movimiento.hermano_id || isNaN(montoNum) || montoNum <= 0) {
      return NextResponse.json({ ok: false, error: 'El movimiento no tiene un hermano o monto válido.' }, { status: 400 })
    }

    // 2. Obtener el hermano actual para recalcular su saldo
    const { data: hermano, error: errHermano } = await supabaseAdmin
      .from('hermanos')
      .select('id, nombre, apellido, saldo')
      .eq('id', movimiento.hermano_id)
      .single()

    if (errHermano || !hermano) {
      return NextResponse.json({ ok: false, error: 'Hermano asociado no encontrado.' }, { status: 404 })
    }

    // 3. Eliminar primero el asiento erróneo verificando que realmente exista (evita doble anulación concurrente)
    const { data: eliminados, error: errDelete } = await supabaseAdmin
      .from('auditoria')
      .delete()
      .eq('id', movimiento_id)
      .in('accion', ['cargo_extraordinario', 'devengamiento_cuota'])
      .select('id')

    if (errDelete) {
      return NextResponse.json({ ok: false, error: 'Error al eliminar el asiento original.' }, { status: 500 })
    }

    if (!eliminados || eliminados.length === 0) {
      return NextResponse.json({ ok: false, error: 'El movimiento ya fue anulado anteriormente.' }, { status: 409 })
    }

    // 4. Restituir el monto al saldo del hermano
    const saldoActual = Number(hermano.saldo) || 0
    const nuevoSaldo = saldoActual + montoNum

    const { error: errUpdate } = await supabaseAdmin
      .from('hermanos')
      .update({ saldo: nuevoSaldo })
      .eq('id', hermano.id)

    if (errUpdate) {
      // Rollback: restaurar el asiento eliminado si falló la actualización de saldo
      await supabaseAdmin.from('auditoria').insert({
        id: movimiento.id,
        accion: movimiento.accion,
        hermano_id: movimiento.hermano_id,
        monto: movimiento.monto,
        detalle: movimiento.detalle,
        usuario: movimiento.usuario,
        created_at: movimiento.created_at
      })
      return NextResponse.json({ ok: false, error: 'Error al restituir el saldo del hermano.' }, { status: 500 })
    }

    // 5. Dejar constancia de la anulación en auditoría
    const esDevengamiento = movimiento.accion === 'devengamiento_cuota'
    const accionAnulacion = esDevengamiento ? 'devengamiento_anulado' : 'cargo_anulado'
    const tipoLabel = esDevengamiento ? 'cápita devengada' : 'cargo extraordinario'
    const motivoTexto = motivo ? ` Motivo: ${motivo}.` : ''
    const detalleAnulacion = `Anulación de ${tipoLabel} ($${montoNum.toLocaleString('es-AR')}) por ${anulado_por}.${motivoTexto} Original: "${movimiento.detalle || 'Sin detalle'}". Saldo nuevo: $${nuevoSaldo}.`

    const { error: errAudit } = await supabaseAdmin
      .from('auditoria')
      .insert({
        accion: accionAnulacion,
        hermano_id: hermano.id,
        monto: montoNum,
        detalle: detalleAnulacion,
        usuario: anulado_por
      })

    if (errAudit) {
      console.warn('Aviso: movimiento anulado y saldo ajustado, pero falló el asiento de auditoría:', errAudit)
    }

    return NextResponse.json({
      ok: true,
      nuevoSaldo,
      movimientoAnuladoId: movimiento_id,
      mensaje: `Se anuló la ${tipoLabel} por $${montoNum.toLocaleString('es-AR')} y se restituyó el saldo correctamente.`
    })
  } catch (error) {
    console.error('Error al anular cargo/cápita:', error)
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
}

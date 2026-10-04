import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Registrar un cargo/débito extraordinario a la cuenta de un hermano
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}))
    const { hermano_id, concepto, monto, fecha, notas = '', registrado_por = 'Tesorero' } = body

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
        usuario: registrado_por.trim() || 'Tesorero'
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
      .in('accion', ['cargo_extraordinario', 'devengamiento_cuota', 'pago_registrado'])
      .order('created_at', { ascending: false })
      .limit(30)

    if (error) throw error

    return NextResponse.json({ ok: true, movimientos: movimientos || [] })

  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
}

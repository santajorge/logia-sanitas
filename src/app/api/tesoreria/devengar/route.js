import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { requireCronOrRole, escapeHtml } from '@/lib/supabase-server'

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
]

async function procesarDevengamiento({
  supabaseAdmin,
  mes,
  anio,
  enviar_emails = true,
  forzar = false,
  usuario = 'sistema',
  preview = false
}) {
  const resend = new Resend(process.env.RESEND_API_KEY)
  const ahora = new Date()
  const targetAnio = parseInt(anio) || ahora.getFullYear()
  const targetMes = parseInt(mes) || (ahora.getMonth() + 1) // 1-12
  const nombreMes = MESES[targetMes - 1]

  // Rango de fechas del mes a devengar
  const inicioMesISO = new Date(Date.UTC(targetAnio, targetMes - 1, 1, 0, 0, 0)).toISOString()
  const finMesISO = new Date(Date.UTC(targetAnio, targetMes, 1, 0, 0, 0)).toISOString()
  const fechaReferencia = new Date(Date.UTC(targetAnio, targetMes - 1, 1)).toISOString().split('T')[0]
  const hoy = ahora.toISOString().split('T')[0]

  // Traer hermanos activos (doble verificación: activo = true y estado = 'activo')
  const { data: hermanos, error: errHermanos } = await supabaseAdmin
    .from('hermanos')
    .select(`
      id, nombre, apellido, email, saldo, exento, exento_hasta, tipo_cuota_id,
      tipos_cuota (id, nombre)
    `)
    .eq('activo', true)
    .eq('estado', 'activo')

  if (errHermanos) throw errHermanos

  // Verificar cuáles ya fueron devengados en este mes
  const { data: devengadosEsteMes, error: errAudit } = await supabaseAdmin
    .from('auditoria')
    .select('hermano_id')
    .eq('accion', 'devengamiento_cuota')
    .gte('created_at', inicioMesISO)
    .lt('created_at', finMesISO)

  if (errAudit) console.warn('Aviso al verificar auditoria previa:', errAudit)

  const yaDevengadosIds = new Set(devengadosEsteMes?.map(d => d.hermano_id).filter(Boolean) || [])

  // Si solo es previsualización (para el modal del dashboard)
  if (preview) {
    const exentos = hermanos.filter(h => h.exento && (!h.exento_hasta || h.exento_hasta >= hoy)).length
    const yaProcesados = hermanos.filter(h => yaDevengadosIds.has(h.id)).length
    const pendientes = hermanos.length - exentos - (forzar ? 0 : yaProcesados)

    return {
      ok: true,
      preview: true,
      mes: targetMes,
      nombreMes,
      anio: targetAnio,
      totalActivos: hermanos.length,
      exentos,
      yaDevengados: yaProcesados,
      pendientes: Math.max(0, pendientes)
    }
  }

  const resultados = {
    devengados: 0,
    exentos_saltados: 0,
    ya_devengados_saltados: 0,
    correos_enviados: 0,
    errores: []
  }

  for (const hermano of hermanos) {
    // 1. Manejo de exenciones
    if (hermano.exento) {
      if (!hermano.exento_hasta || hermano.exento_hasta >= hoy) {
        resultados.exentos_saltados++
        continue
      }
      // Si la exención venció, la removemos
      await supabaseAdmin
        .from('hermanos')
        .update({ exento: false, exento_hasta: null })
        .eq('id', hermano.id)
    }

    // 2. Prevención de doble devengamiento en el mismo mes
    if (!forzar && yaDevengadosIds.has(hermano.id)) {
      resultados.ya_devengados_saltados++
      continue
    }

    // 3. Buscar cuota vigente al mes de devengamiento
    const { data: cuota, error: errCuota } = await supabaseAdmin
      .from('cuotas')
      .select('importe, vigencia_desde')
      .eq('tipo_cuota_id', hermano.tipo_cuota_id)
      .lte('vigencia_desde', fechaReferencia)
      .order('vigencia_desde', { ascending: false })
      .limit(1)
      .single()

    if (errCuota || !cuota) {
      resultados.errores.push(`Sin cuota vigente: ${hermano.apellido}, ${hermano.nombre}`)
      continue
    }

    // 4. Actualizar saldo del hermano
    const nuevoSaldo = Number(hermano.saldo) - Number(cuota.importe)
    const { error: errUpdate } = await supabaseAdmin
      .from('hermanos')
      .update({ saldo: nuevoSaldo })
      .eq('id', hermano.id)

    if (errUpdate) {
      resultados.errores.push(`Error al actualizar saldo: ${hermano.apellido}, ${hermano.nombre}`)
      continue
    }

    // 5. Registrar en auditoría
    await supabaseAdmin.from('auditoria').insert({
      accion: 'devengamiento_cuota',
      hermano_id: hermano.id,
      monto: cuota.importe,
      detalle: `Devengamiento de ${hermano.tipos_cuota?.nombre || 'Cuota'} (${nombreMes} ${targetAnio}) — $${cuota.importe}. Saldo nuevo: $${nuevoSaldo}.`,
      usuario: usuario || 'sistema'
    })
    resultados.devengados++

    // 6. Envío opcional de email de notificación
    if (enviar_emails && hermano.email) {
      try {
        await resend.emails.send({
          from: 'Tesorería Sanitas <tesoreria@logiasanitas763.com.ar>',
          to: hermano.email,
          subject: `Aviso de Cápita Mensual (${nombreMes} ${targetAnio}) - ${hermano.apellido}, ${hermano.nombre}`,
          html: `
            <div style="background-color: #fdfbf7; padding: 40px 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
              <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e8e6e0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
                <div style="background-color: #1a1a2e; padding: 30px; text-align: center;">
                  <h1 style="color: #CDA434; margin: 0; font-size: 22px; letter-spacing: 1px; text-transform: uppercase;">Logia Sanitas Sanitatum</h1>
                  <p style="color: #ffffff; margin: 5px 0 0; font-size: 12px; opacity: 0.8;">N° 763 - Oriente de Rosario</p>
                </div>
                <div style="padding: 40px 30px;">
                  <p style="font-size: 16px; color: #333; margin-top: 0;">Q.·.H.·. <strong>${escapeHtml(hermano.nombre)} ${escapeHtml(hermano.apellido)}</strong>,</p>
                  <p style="font-size: 14px; color: #555; line-height: 1.6;">
                    Se ha procesado el devengamiento de la cápita mensual correspondiente a <strong>${escapeHtml(nombreMes)} ${targetAnio}</strong> como <strong>${escapeHtml(hermano.tipos_cuota?.nombre || 'Hermano')}</strong>.
                  </p>
                  <div style="background-color: #fafaf8; border: 1px solid #e8e6e0; border-radius: 8px; padding: 25px; margin: 30px 0; text-align: center;">
                    <p style="margin: 0; font-size: 12px; color: #888; text-transform: uppercase; letter-spacing: 1px;">Monto Devengado</p>
                    <p style="margin: 5px 0 15px; font-size: 28px; font-weight: 700; color: #A32D2D;">$${cuota.importe.toLocaleString('es-AR')}</p>
                    <div style="height: 1px; background-color: #e8e6e0; margin: 15px auto; width: 50%;"></div>
                    <p style="margin: 15px 0 5px; font-size: 12px; color: #888; text-transform: uppercase; letter-spacing: 1px;">Tu Saldo Actual</p>
                    <p style="margin: 0; font-size: 20px; font-weight: 600; color: ${nuevoSaldo >= 0 ? '#3B6D11' : '#A32D2D'};">
                      $${nuevoSaldo.toLocaleString('es-AR')}
                    </p>
                  </div>
                  <p style="font-size: 13px; color: #666; line-height: 1.6;">
                    Recordá que podés regularizar tu situación contactando al H.·. Tesorero o realizando una transferencia al alias de la Logia (${escapeHtml(process.env.ALIAS_TRANSFERENCIA || 'SANITAS.2026.LEMON')}).
                  </p>
                  <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #f0efe9; text-align: center;">
                    <p style="font-size: 12px; color: #aaa; margin: 0;">S.·. F.·. U.·.</p>
                  </div>
                </div>
              </div>
            </div>
          `
        })
        resultados.correos_enviados++
      } catch (emailError) {
        resultados.errores.push(`Error al enviar mail a ${hermano.email}`)
      }
    }
  }

  return {
    ok: true,
    fecha: hoy,
    mes: targetMes,
    nombreMes,
    anio: targetAnio,
    ...resultados,
    mensaje: `Proceso completado para ${nombreMes} ${targetAnio}: ${resultados.devengados} hermanos devengados, ${resultados.ya_devengados_saltados} omitidos por ya estar devengados, ${resultados.exentos_saltados} exentos y ${resultados.correos_enviados} correos enviados.`
  }
}

// Endpoint GET (llamado por cron con CRON_SECRET o preview desde el panel autenticado)
export async function GET(request) {
  const auth = await requireCronOrRole(request, ['Tesorero', 'Venerable Maestro'])
  if (!auth.ok) return auth.response

  const { searchParams } = new URL(request.url)
  const mes = searchParams.get('mes')
  const anio = searchParams.get('anio')
  const preview = searchParams.get('preview') === 'true'
  const forzar = searchParams.get('forzar') === 'true'
  const enviar_emails = searchParams.get('enviar_emails') !== 'false'

  const responsable = auth.isCron
    ? 'cron_sistema'
    : `${auth.hermano.nombre} ${auth.hermano.apellido}`.trim()

  try {
    const res = await procesarDevengamiento({
      supabaseAdmin: auth.admin,
      mes,
      anio,
      enviar_emails,
      forzar,
      usuario: responsable,
      preview
    })
    return NextResponse.json(res)
  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
}

// Endpoint POST para el botón de devengamiento manual del Tesorero / VM
export async function POST(request) {
  const auth = await requireCronOrRole(request, ['Tesorero', 'Venerable Maestro'])
  if (!auth.ok) return auth.response

  try {
    const body = await request.json().catch(() => ({}))
    const {
      mes,
      anio,
      enviar_emails = true,
      forzar = false,
      preview = false
    } = body

    const responsable = auth.isCron
      ? 'cron_sistema'
      : `${auth.hermano.nombre} ${auth.hermano.apellido} (manual)`.trim()

    const res = await procesarDevengamiento({
      supabaseAdmin: auth.admin,
      mes,
      anio,
      enviar_emails,
      forzar,
      usuario: responsable,
      preview
    })

    return NextResponse.json(res)
  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
}
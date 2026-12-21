import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createAdminSupabaseClient, escapeHtml } from '@/lib/supabase-server'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}))
    const {
      nombre = '',
      apellido = '',
      email = '',
      telefono = '',
      edad = '',
      profesion = '',
      mensaje = '',
      website = '', // honeypot invisible para bots
      startedAt = 0,
    } = body

    // 1. Filtro anti-bot (honeypot)
    if (String(website).trim() !== '') {
      return NextResponse.json({ ok: true, mensaje: 'Solicitud recibida correctamente.' })
    }

    // 2. Filtro de envío instantáneo (< 1.5s)
    const now = Date.now()
    if (startedAt && now - Number(startedAt) < 1500) {
      return NextResponse.json(
        { ok: false, error: 'Por favor tomate unos segundos para revisar tus datos antes de enviar.' },
        { status: 400 }
      )
    }

    // 3. Validaciones de negocio
    const nombreLimpio = String(nombre).trim()
    const apellidoLimpio = String(apellido).trim()
    const emailLimpio = String(email).trim().toLowerCase()
    const telefonoLimpio = String(telefono).trim()
    const profesionLimpia = String(profesion).trim()
    const mensajeLimpio = String(mensaje).trim()
    const edadNum = edad !== '' && edad !== null ? parseInt(edad, 10) : null

    if (nombreLimpio.length < 2 || apellidoLimpio.length < 2) {
      return NextResponse.json(
        { ok: false, error: 'Por favor ingresá tu nombre y apellido.' },
        { status: 400 }
      )
    }

    if (!EMAIL_REGEX.test(emailLimpio)) {
      return NextResponse.json(
        { ok: false, error: 'Ingresá un correo electrónico válido.' },
        { status: 400 }
      )
    }

    if (edadNum !== null && (isNaN(edadNum) || edadNum < 18 || edadNum > 120)) {
      return NextResponse.json(
        { ok: false, error: 'La edad debe ser igual o mayor a 18 años.' },
        { status: 400 }
      )
    }

    if (mensajeLimpio.length < 10 || mensajeLimpio.length > 2000) {
      return NextResponse.json(
        { ok: false, error: 'Contanos brevemente tu motivación o consulta (entre 10 y 2000 caracteres).' },
        { status: 400 }
      )
    }

    const supabaseAdmin = createAdminSupabaseClient()

    // 4. Rate limit simple por email (1 envío cada 10 minutos)
    const haceDiezMin = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const { data: recientes } = await supabaseAdmin
      .from('solicitudes_web')
      .select('id')
      .eq('email', emailLimpio)
      .gte('created_at', haceDiezMin)
      .limit(1)

    if (recientes && recientes.length > 0) {
      return NextResponse.json(
        { ok: false, error: 'Ya recibimos una solicitud con este correo hace unos minutos. Nos pondremos en contacto pronto.' },
        { status: 429 }
      )
    }

    // 5. Guardar en Supabase
    const { data: insertada, error: errInsert } = await supabaseAdmin
      .from('solicitudes_web')
      .insert({
        nombre: nombreLimpio.slice(0, 120),
        apellido: apellidoLimpio.slice(0, 120),
        email: emailLimpio.slice(0, 180),
        telefono: telefonoLimpio ? telefonoLimpio.slice(0, 50) : null,
        edad: edadNum,
        profesion: profesionLimpia ? profesionLimpia.slice(0, 140) : null,
        mensaje: mensajeLimpio,
        estado: 'pendiente',
      })
      .select('id')
      .single()

    if (errInsert) {
      console.error('Error guardando solicitud web:', errInsert)
      return NextResponse.json(
        { ok: false, error: 'No pudimos registrar tu solicitud en este momento. Intentá nuevamente.' },
        { status: 500 }
      )
    }

    // 6. Envío de correos por Resend (no bloquea el éxito si falla el SMTP)
    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY)
      const emailSecretaria = process.env.SECRETARIA_EMAIL || 'sanitas.sanitatum763@gmail.com'

      const safeNombre = escapeHtml(nombreLimpio)
      const safeApellido = escapeHtml(apellidoLimpio)
      const safeEmail = escapeHtml(emailLimpio)
      const safeTel = escapeHtml(telefonoLimpio || 'No informado')
      const safeProf = escapeHtml(profesionLimpia || 'No informada')
      const safeEdad = edadNum ? `${edadNum} años` : 'No informada'
      const safeMsg = escapeHtml(mensajeLimpio).replace(/\n/g, '<br/>')

      await Promise.allSettled([
        // A) Confirmación al interesado
        resend.emails.send({
          from: 'Secretaría Logia Sanitas <secretaria@logiasanitas763.com.ar>',
          to: emailLimpio,
          subject: 'Recibimos tu consulta — Logia Sanitas Sanitatum N° 763',
          html: `
            <div style="background-color:#f5f4f0;padding:32px 16px;font-family:sans-serif;">
              <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e8e6e0;">
                <div style="background:#1a1a2e;padding:24px 32px;text-align:center;">
                  <p style="margin:0;font-size:11px;color:#CDA434;letter-spacing:0.2em;">A L.·.G.·.D.·.G.·.A.·.D.·.U.·.</p>
                  <h1 style="margin:6px 0 0;color:#ffffff;font-size:20px;font-weight:600;">Logia Sanitas Sanitatum N° 763</h1>
                  <p style="margin:4px 0 0;color:#9e9b8e;font-size:12px;">Rosario, Santa Fe</p>
                </div>
                <div style="padding:32px;">
                  <p style="font-size:16px;color:#1a1a2e;margin-top:0;">Hola <strong>${safeNombre}</strong>,</p>
                  <p style="font-size:14px;color:#444;line-height:1.6;">
                    Te confirmamos que recibimos tu mensaje a través de nuestro sitio web. Tu consulta será tratada con absoluta reserva y fraternidad por nuestra Secretaría, y nos pondremos en contacto con vos a la brevedad.
                  </p>
                  <p style="font-size:13px;color:#666;line-height:1.6;margin-top:20px;">
                    Agradecemos tu interés en conocer la Respetable Logia Sanitas Sanitatum N° 763.
                  </p>
                </div>
              </div>
            </div>
          `,
        }),
        // B) Aviso a Secretaría
        resend.emails.send({
          from: 'Web Logia Sanitas <secretaria@logiasanitas763.com.ar>',
          to: emailSecretaria,
          replyTo: emailLimpio,
          subject: `Nueva solicitud web — ${nombreLimpio} ${apellidoLimpio}`,
          html: `
            <div style="background-color:#f5f4f0;padding:32px 16px;font-family:sans-serif;">
              <div style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e8e6e0;">
                <div style="background:#1a1a2e;padding:22px 28px;color:#ffffff;">
                  <p style="margin:0;font-size:11px;color:#CDA434;letter-spacing:0.15em;text-transform:uppercase;">Nueva Solicitud Web</p>
                  <h1 style="margin:6px 0 0;font-size:20px;">${safeNombre} ${safeApellido}</h1>
                </div>
                <div style="padding:28px;font-size:14px;color:#333;line-height:1.6;">
                  <p style="margin:0 0 8px;"><strong>Email:</strong> ${safeEmail}</p>
                  <p style="margin:0 0 8px;"><strong>Teléfono:</strong> ${safeTel}</p>
                  <p style="margin:0 0 8px;"><strong>Edad:</strong> ${safeEdad}</p>
                  <p style="margin:0 0 16px;"><strong>Profesión / Actividad:</strong> ${safeProf}</p>
                  <div style="background:#fafaf8;border-left:4px solid #CDA434;padding:14px;margin-bottom:20px;">
                    <p style="margin:0 0 6px;font-size:11px;color:#888;text-transform:uppercase;">Mensaje / Motivación</p>
                    <p style="margin:0;color:#1a1a2e;">${safeMsg}</p>
                  </div>
                  <a href="https://logiasanitas763.com.ar/panel/secretaria/solicitudes" style="display:inline-block;background:#1a1a2e;color:#CDA434;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;font-size:13px;">
                    Ver en Bandeja de Secretaría →
                  </a>
                </div>
              </div>
            </div>
          `,
        }),
      ])
    }

    return NextResponse.json({
      ok: true,
      id: insertada?.id,
      mensaje: '¡Gracias por escribirnos! Recibimos tu solicitud con absoluta reserva y nos pondremos en contacto pronto.',
    })
  } catch (error) {
    console.error('Error en POST /api/public/solicitud:', error)
    return NextResponse.json(
      { ok: false, error: 'Ocurrió un error al procesar tu solicitud. Intentá nuevamente.' },
      { status: 500 }
    )
  }
}

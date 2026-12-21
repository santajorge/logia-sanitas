import { Resend } from 'resend'
import { escapeHtml } from '@/lib/supabase-server'

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://logiasanitas763.com.ar'

/**
 * Busca un usuario en auth.users por email recorriendo listUsers (el taller tiene decenas de usuarios).
 */
async function buscarAuthUserPorEmail(admin, email) {
  const target = email.trim().toLowerCase()
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  if (error || !data?.users) return null
  return data.users.find((u) => (u.email || '').toLowerCase() === target) || null
}

/**
 * Crea o vincula una cuenta en Supabase Auth para un hermano, la habilita (sin ban)
 * y envía un correo institucional vía Resend con enlace seguro para configurar su contraseña.
 */
export async function habilitarAccesoHermano({
  admin,
  hermano,
  baseUrl = BASE_URL,
  esReenvio = false,
  responsable = 'Secretaría',
}) {
  const email = (hermano.email || '').trim().toLowerCase()
  if (!email) {
    throw new Error('El hermano no tiene un correo electrónico cargado en su ficha.')
  }

  let userId = hermano.user_id || null
  let cuentaCreada = false

  if (userId) {
    // Asegurar que la cuenta esté habilitada y con el email sincronizado
    const { error: errUpdate } = await admin.auth.admin.updateUserById(userId, {
      email,
      email_confirm: true,
      ban_duration: 'none',
    })
    if (errUpdate) {
      throw new Error(`No se pudo actualizar la cuenta de acceso: ${errUpdate.message}`)
    }
  } else {
    // Verificar si ya existía en auth.users por email
    const existente = await buscarAuthUserPorEmail(admin, email)
    if (existente) {
      userId = existente.id
      await admin.auth.admin.updateUserById(userId, {
        ban_duration: 'none',
        email_confirm: true,
      })
    } else {
      const { data: created, error: errCreate } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: {
          nombre: hermano.nombre,
          apellido: hermano.apellido,
        },
      })

      if (errCreate || !created?.user) {
        throw new Error(errCreate?.message || 'No se pudo crear la cuenta en Supabase Auth.')
      }

      userId = created.user.id
      cuentaCreada = true
    }

    // Vincular user_id en la tabla hermanos
    const { error: errLink } = await admin
      .from('hermanos')
      .update({ user_id: userId })
      .eq('id', hermano.id)

    if (errLink) {
      throw new Error(`Cuenta creada pero falló el vínculo con la ficha: ${errLink.message}`)
    }
  }

  // Generar enlace de recuperación / primera contraseña usando hashed_token (funciona con SSR en cualquier dispositivo)
  const { data: linkData, error: errLinkGen } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email,
  })

  if (errLinkGen || !linkData?.properties?.hashed_token) {
    throw new Error(errLinkGen?.message || 'No se pudo generar el enlace seguro de acceso.')
  }

  const tokenHash = linkData.properties.hashed_token
  const cleanBase = String(baseUrl || BASE_URL).replace(/\/+$/, '')
  const urlAcceso = `${cleanBase}/reset-password?token_hash=${encodeURIComponent(tokenHash)}&type=recovery`

  // Enviar correo por Resend
  let emailEnviado = false
  if (process.env.RESEND_API_KEY) {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const safeNombre = escapeHtml(hermano.nombre)
    const safeApellido = escapeHtml(hermano.apellido)
    const safeEmail = escapeHtml(email)

    const asunto = esReenvio
      ? 'Nuevo enlace de acceso al Área Reservada — Logia Sanitas N° 763'
      : 'Bienvenido al Área Reservada — Logia Sanitas Sanitatum N° 763'

    const { error: errMail } = await resend.emails.send({
      from: 'Secretaría Logia Sanitas <secretaria@logiasanitas763.com.ar>',
      to: email,
      subject: asunto,
      html: `
        <div style="background-color:#f5f4f0;padding:36px 16px;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
          <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e8e6e0;border-radius:12px;overflow:hidden;">
            <div style="background:#1a1a2e;padding:28px 32px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#CDA434;letter-spacing:0.2em;">A L.·.G.·.D.·.G.·.A.·.D.·.U.·.</p>
              <h1 style="margin:8px 0 0;color:#ffffff;font-size:20px;font-weight:600;">Resp.·. Log.·. Sanitas Sanitatum N° 763</h1>
              <p style="margin:4px 0 0;color:#9e9b8e;font-size:12px;">Área Reservada · Oriente de Rosario</p>
            </div>
            <div style="padding:32px;">
              <p style="font-size:16px;color:#1a1a2e;margin-top:0;">Q.·.H.·. <strong>${safeNombre} ${safeApellido}</strong>,</p>
              <p style="font-size:14px;color:#444;line-height:1.65;">
                ${
                  esReenvio
                    ? 'Te enviamos un nuevo enlace seguro para configurar tu contraseña e ingresar al Área Reservada del Taller.'
                    : 'Ya se encuentra habilitada tu cuenta personal en el <strong>Área Reservada</strong> de la Logia Sanitas Sanitatum N° 763, donde podrás consultar tu perfil, tu situación con el Tesoro y tu asistencia.'
                }
              </p>
              <div style="background:#fafaf8;border:1px solid #e8e6e0;border-radius:8px;padding:16px 20px;margin:22px 0;">
                <p style="margin:0 0 6px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.08em;">Tu usuario de ingreso</p>
                <p style="margin:0;font-size:15px;font-weight:600;color:#1a1a2e;">${safeEmail}</p>
              </div>
              <div style="text-align:center;margin:28px 0;">
                <a href="${urlAcceso}" style="display:inline-block;background-color:#CDA434;color:#1a1a2e;padding:13px 26px;border-radius:8px;font-size:14px;font-weight:700;text-decoration:none;">
                  Configurar mi contraseña e ingresar
                </a>
              </div>
              <p style="font-size:12px;color:#666;line-height:1.6;">
                Hacé clic en el botón de arriba para elegir tu contraseña personal (mínimo 8 caracteres). Luego podrás ingresar siempre desde
                <a href="${cleanBase}/login" style="color:#1a1a2e;">${cleanBase}/login</a>.
              </p>
              <p style="font-size:11px;color:#999;margin-top:24px;border-top:1px solid #f0efe9;padding-top:14px;text-align:center;">
                S.·. F.·. U.·. — Secretaría Logia Sanitas Sanitatum N° 763
              </p>
            </div>
          </div>
        </div>
      `,
    })

    if (errMail) {
      throw new Error(`Cuenta lista pero falló el envío del correo: ${errMail.message}`)
    }
    emailEnviado = true
  }

  await admin.from('auditoria').insert({
    accion: esReenvio ? 'acceso_reenviado' : 'acceso_habilitado',
    hermano_id: hermano.id,
    detalle: `${esReenvio ? 'Enlace de acceso reenviado' : cuentaCreada ? 'Cuenta creada y acceso enviado' : 'Cuenta vinculada y acceso enviado'} a ${email} por ${responsable}.`,
    usuario: responsable,
  })

  return { userId, cuentaCreada, emailEnviado, email }
}

/**
 * Revoca inmediatamente el acceso de un hermano en Supabase Auth (ban permanente + cierre de sesiones).
 */
export async function revocarAccesoHermano({
  admin,
  hermano,
  responsable = 'Secretaría',
  motivo = '',
}) {
  if (!hermano?.user_id) {
    return { revocado: false, mensaje: 'El hermano no tenía cuenta de acceso vinculada.' }
  }

  const { error: errBan } = await admin.auth.admin.updateUserById(hermano.user_id, {
    ban_duration: '876000h', // ~100 años (bloqueo efectivo en Supabase Auth)
  })

  if (errBan) {
    throw new Error(`No se pudo revocar el acceso en Auth: ${errBan.message}`)
  }

  await admin.from('auditoria').insert({
    accion: 'acceso_revocado',
    hermano_id: hermano.id,
    detalle: `Acceso al Área Reservada revocado para ${hermano.nombre} ${hermano.apellido} por ${responsable}.${motivo ? ` Motivo: ${motivo}.` : ''}`,
    usuario: responsable,
  })

  return { revocado: true, mensaje: 'Acceso al Área Reservada revocado correctamente.' }
}

/**
 * Rehabilita el acceso de un hermano previamente suspendido/en sueños en Supabase Auth.
 */
export async function rehabilitarAccesoHermano({
  admin,
  hermano,
  responsable = 'Secretaría',
}) {
  if (!hermano?.user_id) {
    return { rehabilitado: false, mensaje: 'El hermano no tenía cuenta vinculada; podés crearle una desde su ficha.' }
  }

  const { error: errUnban } = await admin.auth.admin.updateUserById(hermano.user_id, {
    ban_duration: 'none',
  })

  if (errUnban) {
    throw new Error(`No se pudo rehabilitar el acceso en Auth: ${errUnban.message}`)
  }

  await admin.from('auditoria').insert({
    accion: 'acceso_rehabilitado',
    hermano_id: hermano.id,
    detalle: `Acceso al Área Reservada rehabilitado para ${hermano.nombre} ${hermano.apellido} por ${responsable}.`,
    usuario: responsable,
  })

  return { rehabilitado: true, mensaje: 'Acceso al Área Reservada rehabilitado correctamente.' }
}

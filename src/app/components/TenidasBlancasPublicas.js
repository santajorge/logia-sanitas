import { createClient } from '@supabase/supabase-js'
import { Calendar, Clock, MapPin, Video, Globe, ArrowRight } from 'lucide-react'

async function obtenerProximasTenidasBlancas() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) return []

  try {
    const supabase = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const hoy = new Date().toISOString().split('T')[0]
    const { data, error } = await supabase
      .from('tenidas_blancas')
      .select('id, titulo, subtitulo, fecha, horario, modalidad, ubicacion, descripcion, link_inscripcion')
      .eq('publicada', true)
      .gte('fecha', hoy)
      .order('fecha', { ascending: true })
      .limit(6)

    if (error || !data) return []
    return data
  } catch {
    return []
  }
}

function formatFechaEvento(fechaStr) {
  const fecha = new Date(`${fechaStr}T00:00:00`)
  return {
    dia: fecha.toLocaleDateString('es-AR', { day: '2-digit' }),
    mes: fecha.toLocaleDateString('es-AR', { month: 'short' }).replace('.', '').toUpperCase(),
    completa: fecha.toLocaleDateString('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  }
}

export default async function TenidasBlancasPublicas() {
  const eventos = await obtenerProximasTenidasBlancas()

  if (eventos.length === 0) {
    return (
      <div
        style={{
          backgroundColor: 'rgba(205, 164, 52, 0.1)',
          border: '1px solid rgba(205, 164, 52, 0.4)',
          borderRadius: '4px',
          padding: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#CDA434" strokeWidth="1.5" style={{ flexShrink: 0 }}>
          <rect x="2" y="2" width="20" height="20" rx="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
        <div>
          <p style={{ fontSize: '14px', fontWeight: '600', color: '#F5F5F5', margin: '0 0 4px' }}>
            ¿Querés participar de nuestra próxima tenida blanca?
          </p>
          <p style={{ fontSize: '13px', color: '#d5d2c8', margin: 0 }}>
            Seguinos en{' '}
            <a href="https://www.instagram.com/sanitas_sanitatum/" target="_blank" rel="noopener noreferrer" style={{ color: '#CDA434' }}>
              @sanitas_sanitatum
            </a>{' '}
            para enterarte de las próximas actividades. Las fechas también se publican automáticamente aquí.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {eventos.map((ev) => {
        const f = formatFechaEvento(ev.fecha)
        const esLinkExterno = Boolean(ev.link_inscripcion)
        const href = esLinkExterno ? ev.link_inscripcion : '#formulario-admision'

        return (
          <article
            key={ev.id}
            style={{
              backgroundColor: 'rgba(28, 28, 28, 0.55)',
              border: '1px solid rgba(205, 164, 52, 0.45)',
              borderRadius: '6px',
              padding: '1.5rem',
              display: 'flex',
              gap: '1.25rem',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
            }}
          >
            {/* Bloque fecha */}
            <div
              style={{
                minWidth: '68px',
                backgroundColor: 'rgba(205, 164, 52, 0.14)',
                border: '1px solid #CDA434',
                borderRadius: '4px',
                padding: '10px 8px',
                textAlign: 'center',
                flexShrink: 0,
              }}
            >
              <span style={{ display: 'block', fontSize: '24px', fontWeight: '700', color: '#CDA434', lineHeight: 1 }}>
                {f.dia}
              </span>
              <span style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#F5F5F5', letterSpacing: '0.1em', marginTop: '4px' }}>
                {f.mes}
              </span>
            </div>

            {/* Info del evento */}
            <div style={{ flex: '1 1 280px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#F5F5F5', margin: '0 0 4px' }}>
                {ev.titulo}
              </h3>
              {ev.subtitulo && (
                <p style={{ fontSize: '13px', color: '#CDA434', margin: '0 0 10px', fontWeight: '500' }}>
                  {ev.subtitulo}
                </p>
              )}

              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12px', color: '#d5d2c8', marginBottom: ev.descripcion ? '10px' : '14px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', textTransform: 'capitalize' }}>
                  <Calendar size={13} color="#CDA434" /> {f.completa}
                </span>
                {ev.horario && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Clock size={13} color="#CDA434" /> {ev.horario} hs
                  </span>
                )}
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', textTransform: 'capitalize' }}>
                  {ev.modalidad === 'virtual' ? (
                    <Video size={13} color="#CDA434" />
                  ) : ev.modalidad === 'hibrida' ? (
                    <Globe size={13} color="#CDA434" />
                  ) : (
                    <MapPin size={13} color="#CDA434" />
                  )}
                  {ev.modalidad}
                  {ev.ubicacion ? ` · ${ev.ubicacion}` : ''}
                </span>
              </div>

              {ev.descripcion && (
                <p style={{ fontSize: '14px', color: '#d5d2c8', lineHeight: '1.7', margin: '0 0 14px', fontFamily: 'var(--font-lora), Georgia, serif' }}>
                  {ev.descripcion}
                </p>
              )}

              <a
                href={href}
                target={esLinkExterno ? '_blank' : undefined}
                rel={esLinkExterno ? 'noopener noreferrer' : undefined}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#CDA434',
                  color: '#1C1C1C',
                  padding: '8px 16px',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: '600',
                  textDecoration: 'none',
                }}
              >
                {esLinkExterno ? 'Inscribirme al encuentro' : 'Quiero participar / Consultar'}
                <ArrowRight size={14} />
              </a>
            </div>
          </article>
        )
      })}
    </div>
  )
}

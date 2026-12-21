'use client'

import { useState, useRef } from 'react'
import { CheckCircle2, AlertCircle, Lock, Send } from 'lucide-react'

const ESTADO_INICIAL = {
  nombre: '',
  apellido: '',
  email: '',
  telefono: '',
  edad: '',
  profesion: '',
  mensaje: '',
  website: '', // honeypot invisible
}

export default function FormularioAdmision() {
  const [form, setForm] = useState(ESTADO_INICIAL)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [enviado, setEnviado] = useState(false)
  const startedAtRef = useRef(0)

  const handleChange = (e) => {
    if (!startedAtRef.current) startedAtRef.current = Date.now()
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setEnviando(true)

    try {
      const res = await fetch('/api/public/solicitud', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          startedAt: startedAtRef.current || Date.now() - 3000,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.ok) {
        setError(data.error || 'No se pudo enviar tu solicitud. Revisá los datos e intentá nuevamente.')
        return
      }

      setEnviado(true)
      setForm(ESTADO_INICIAL)
    } catch {
      setError('Error de conexión al enviar el formulario. Intentá nuevamente en unos instantes.')
    } finally {
      setEnviando(false)
    }
  }

  if (enviado) {
    return (
      <div
        id="formulario-admision"
        role="status"
        style={{
          backgroundColor: '#1C1C1C',
          border: '1px solid #CDA434',
          borderRadius: '8px',
          padding: '2.5rem 2rem',
          textAlign: 'center',
          color: '#F5F5F5',
        }}
      >
        <CheckCircle2 size={40} color="#CDA434" style={{ margin: '0 auto 1rem' }} />
        <h3 style={{ fontSize: '20px', fontWeight: '600', margin: '0 0 0.75rem', color: '#F5F5F5' }}>
          Solicitud recibida con absoluta reserva
        </h3>
        <p style={{ fontSize: '14px', color: '#c8c5b8', lineHeight: '1.7', maxWidth: '520px', margin: '0 auto 1.5rem', fontFamily: 'var(--font-lora), Georgia, serif' }}>
          Te enviamos un correo de confirmación y notificamos a nuestra Secretaría. Nos pondremos en contacto con vos a la brevedad para conversar en forma fraternal y confidencial.
        </p>
        <button
          type="button"
          onClick={() => {
            setEnviado(false)
            startedAtRef.current = 0
          }}
          style={{
            backgroundColor: 'transparent',
            color: '#CDA434',
            border: '1px solid #CDA434',
            padding: '8px 18px',
            borderRadius: '4px',
            fontSize: '12px',
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          Enviar otra consulta
        </button>
      </div>
    )
  }

  return (
    <div
      id="formulario-admision"
      style={{
        backgroundColor: '#1C1C1C',
        border: '1px solid rgba(205, 164, 52, 0.45)',
        borderRadius: '8px',
        padding: '2rem',
        color: '#F5F5F5',
      }}
    >
      <div style={{ marginBottom: '1.5rem' }}>
        <p style={{ fontSize: '11px', color: '#CDA434', letterSpacing: '0.18em', textTransform: 'uppercase', margin: '0 0 6px', fontWeight: '600' }}>
          Contacto confidencial
        </p>
        <h3 style={{ fontSize: '20px', fontWeight: '600', color: '#F5F5F5', margin: '0 0 6px' }}>
          ¿Querés conocer más o iniciar tu proceso de admisión?
        </h3>
        <p style={{ fontSize: '13px', color: '#b5b2a6', margin: 0, lineHeight: '1.6' }}>
          Completá el formulario y nuestra Secretaría se comunicará con vos con total reserva.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            backgroundColor: '#3a1c1c',
            border: '1px solid #e88e8e',
            color: '#f5b5b5',
            padding: '0.75rem 1rem',
            borderRadius: '6px',
            fontSize: '13px',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Campo honeypot anti-spam oculto */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}>
          <label htmlFor="adm-website">Sitio web</label>
          <input
            id="adm-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={handleChange}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
          <div>
            <label htmlFor="adm-nombre" style={estiloLabel}>Nombre *</label>
            <input
              id="adm-nombre"
              name="nombre"
              type="text"
              autoComplete="given-name"
              required
              value={form.nombre}
              onChange={handleChange}
              placeholder="Tu nombre"
              style={estiloInput}
            />
          </div>
          <div>
            <label htmlFor="adm-apellido" style={estiloLabel}>Apellido *</label>
            <input
              id="adm-apellido"
              name="apellido"
              type="text"
              autoComplete="family-name"
              required
              value={form.apellido}
              onChange={handleChange}
              placeholder="Tu apellido"
              style={estiloInput}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
          <div>
            <label htmlFor="adm-email" style={estiloLabel}>Correo electrónico *</label>
            <input
              id="adm-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={handleChange}
              placeholder="tu@correo.com"
              style={estiloInput}
            />
          </div>
          <div>
            <label htmlFor="adm-telefono" style={estiloLabel}>Teléfono / WhatsApp</label>
            <input
              id="adm-telefono"
              name="telefono"
              type="tel"
              autoComplete="tel"
              value={form.telefono}
              onChange={handleChange}
              placeholder="Ej: 341 500 0000"
              style={estiloInput}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 150px) 1fr', gap: '12px', marginBottom: '12px' }}>
          <div>
            <label htmlFor="adm-edad" style={estiloLabel}>Edad</label>
            <input
              id="adm-edad"
              name="edad"
              type="number"
              min="18"
              max="120"
              value={form.edad}
              onChange={handleChange}
              placeholder="Ej: 34"
              style={estiloInput}
            />
          </div>
          <div>
            <label htmlFor="adm-profesion" style={estiloLabel}>Profesión / Actividad</label>
            <input
              id="adm-profesion"
              name="profesion"
              type="text"
              value={form.profesion}
              onChange={handleChange}
              placeholder="Ej: Médico, Enfermero, Psicólogo, Docente..."
              style={estiloInput}
            />
          </div>
        </div>

        <div style={{ marginBottom: '1.25rem' }}>
          <label htmlFor="adm-mensaje" style={estiloLabel}>Contanos brevemente tu interés o consulta *</label>
          <textarea
            id="adm-mensaje"
            name="mensaje"
            required
            minLength={10}
            maxLength={2000}
            value={form.mensaje}
            onChange={handleChange}
            placeholder="¿Qué te motivó a acercarte a la masonería y a Logia Sanitas?"
            style={{ ...estiloInput, minHeight: '95px', resize: 'vertical' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <p style={{ fontSize: '11px', color: '#9e9b8e', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Lock size={13} color="#CDA434" /> Tus datos son confidenciales y de uso exclusivo de Secretaría.
          </p>

          <button
            type="submit"
            disabled={enviando}
            style={{
              backgroundColor: '#CDA434',
              color: '#1C1C1C',
              padding: '11px 24px',
              borderRadius: '4px',
              border: 'none',
              fontWeight: '600',
              fontSize: '13px',
              cursor: enviando ? 'not-allowed' : 'pointer',
              opacity: enviando ? 0.7 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Send size={14} />
            {enviando ? 'Enviando solicitud...' : 'Enviar solicitud'}
          </button>
        </div>
      </form>
    </div>
  )
}

const estiloLabel = {
  display: 'block',
  fontSize: '11px',
  color: '#CDA434',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  marginBottom: '6px',
  fontWeight: '600',
}

const estiloInput = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: '4px',
  border: '1px solid #444',
  backgroundColor: '#262626',
  color: '#F5F5F5',
  fontSize: '13px',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
}

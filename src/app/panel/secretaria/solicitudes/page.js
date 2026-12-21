'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import {
  Inbox,
  Mail,
  Phone,
  Briefcase,
  UserPlus,
  Archive,
  CheckCircle2,
  ExternalLink,
  Calendar,
  RotateCcw,
} from 'lucide-react'

const ESTADOS = [
  { id: 'pendiente', label: 'Pendientes', bg: '#FEF3D6', color: '#854F0B' },
  { id: 'contactado', label: 'Contactadas', bg: '#E6F1FB', color: '#185FA5' },
  { id: 'convertido', label: 'En Candidatos', bg: '#EAF3DE', color: '#27500A' },
  { id: 'archivado', label: 'Archivadas', bg: '#F1EFE8', color: '#666' },
  { id: 'todas', label: 'Todas', bg: '#1a1a2e', color: '#ffffff' },
]

export default function SolicitudesWebPage() {
  const [solicitudes, setSolicitudes] = useState([])
  const [filtro, setFiltro] = useState('pendiente')
  const [cargando, setCargando] = useState(true)
  const [procesandoId, setProcesandoId] = useState(null)

  useEffect(() => {
    let activo = true
    supabase
      .from('solicitudes_web')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!activo) return
        if (error) {
          console.error('Error cargando solicitudes web:', error)
        } else if (data) {
          setSolicitudes(data)
        }
        setCargando(false)
      })
    return () => {
      activo = false
    }
  }, [])

  const conteos = useMemo(() => {
    const mapa = { pendiente: 0, contactado: 0, convertido: 0, archivado: 0, todas: solicitudes.length }
    solicitudes.forEach((s) => {
      if (mapa[s.estado] !== undefined) mapa[s.estado]++
    })
    return mapa
  }, [solicitudes])

  const filtradas = useMemo(() => {
    if (filtro === 'todas') return solicitudes
    return solicitudes.filter((s) => s.estado === filtro)
  }, [solicitudes, filtro])

  const cambiarEstado = async (id, nuevoEstado) => {
    setProcesandoId(id)
    const { error } = await supabase
      .from('solicitudes_web')
      .update({ estado: nuevoEstado })
      .eq('id', id)

    if (error) {
      alert('No se pudo actualizar el estado de la solicitud.')
    } else {
      setSolicitudes((prev) =>
        prev.map((s) => (s.id === id ? { ...s, estado: nuevoEstado } : s))
      )
    }
    setProcesandoId(null)
  }

  const guardarNota = async (id, nota) => {
    const { error } = await supabase
      .from('solicitudes_web')
      .update({ notas_secretaria: nota.trim() || null })
      .eq('id', id)

    if (!error) {
      setSolicitudes((prev) =>
        prev.map((s) => (s.id === id ? { ...s, notas_secretaria: nota.trim() || null } : s))
      )
    }
  }

  const pasarACandidatos = async (sol) => {
    const confirmar = window.confirm(
      `¿Incorporar a ${sol.nombre} ${sol.apellido} a la columna "1. Contacto Inicial" del Tablero de Candidatos?`
    )
    if (!confirmar) return

    setProcesandoId(sol.id)
    try {
      const res = await fetch('/api/secretaria/convertir-solicitud', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ solicitud_id: sol.id }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        alert(data.error || 'No se pudo pasar la solicitud a Candidatos.')
        return
      }

      setSolicitudes((prev) =>
        prev.map((s) =>
          s.id === sol.id
            ? { ...s, estado: 'convertido', candidato_id: data.candidato_id }
            : s
        )
      )
      alert(data.mensaje)
    } catch (err) {
      console.error(err)
      alert('Error de conexión al convertir la solicitud.')
    } finally {
      setProcesandoId(null)
    }
  }

  if (cargando) {
    return <p style={{ padding: '2rem', color: '#888', fontSize: '13px' }}>Cargando bandeja de solicitudes...</p>
  }

  return (
    <div style={{ maxWidth: '980px', paddingBottom: '3rem' }}>
      {/* CABECERA */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '24px', fontWeight: '600', color: '#1a1a2e', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Inbox size={24} color="#CDA434" /> Solicitudes Web
        </h1>
        <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
          Consultas y solicitudes de admisión recibidas desde la web pública. Revisalas y pasá al Tablero de Candidatos únicamente las que correspondan.
        </p>
      </div>

      {/* FILTROS */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '1.5rem', borderBottom: '1px solid #e8e6e0', paddingBottom: '0.85rem' }}>
        {ESTADOS.map((est) => {
          const activo = filtro === est.id
          return (
            <button
              key={est.id}
              type="button"
              onClick={() => setFiltro(est.id)}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: '1px solid',
                borderColor: activo ? '#1a1a2e' : '#d5d2c8',
                backgroundColor: activo ? '#1a1a2e' : '#ffffff',
                color: activo ? '#ffffff' : '#555',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              {est.label} ({conteos[est.id]})
            </button>
          )
        })}
      </div>

      {/* LISTADO */}
      {filtradas.length === 0 ? (
        <div style={{ backgroundColor: '#ffffff', border: '1px dashed #c8c5b8', borderRadius: '12px', padding: '3rem', textAlign: 'center', color: '#888', fontSize: '14px' }}>
          No hay solicitudes en esta categoría.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {filtradas.map((sol) => {
            const estInfo = ESTADOS.find((e) => e.id === sol.estado) || ESTADOS[0]
            const busy = procesandoId === sol.id
            const telLimpio = (sol.telefono || '').replace(/[^0-9]/g, '')

            return (
              <div key={sol.id} style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                {/* Header tarjeta */}
                <div style={{ backgroundColor: '#fafaf8', padding: '1rem 1.25rem', borderBottom: '1px solid #e8e6e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: '#1a1a2e' }}>
                      {sol.nombre} {sol.apellido}
                    </h3>
                    <span style={{ fontSize: '11px', fontWeight: '600', padding: '3px 9px', borderRadius: '10px', backgroundColor: estInfo.bg, color: estInfo.color }}>
                      {estInfo.label}
                    </span>
                    {sol.edad && (
                      <span style={{ fontSize: '12px', color: '#666' }}>{sol.edad} años</span>
                    )}
                  </div>
                  <span style={{ fontSize: '12px', color: '#888', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Calendar size={13} />
                    {new Date(sol.created_at).toLocaleDateString('es-AR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                {/* Cuerpo */}
                <div style={{ padding: '1.25rem' }}>
                  <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', marginBottom: '1rem', fontSize: '13px', color: '#444' }}>
                    <a href={`mailto:${sol.email}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#1a1a2e', textDecoration: 'none' }}>
                      <Mail size={14} color="#CDA434" /> {sol.email}
                    </a>
                    {sol.telefono && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Phone size={14} color="#CDA434" /> {sol.telefono}
                        {telLimpio && (
                          <a
                            href={`https://wa.me/${telLimpio.startsWith('54') ? telLimpio : `549${telLimpio}`}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: '11px', color: '#27500A', backgroundColor: '#EAF3DE', padding: '2px 7px', borderRadius: '5px', textDecoration: 'none', fontWeight: '600' }}
                          >
                            WhatsApp
                          </a>
                        )}
                      </span>
                    )}
                    {sol.profesion && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Briefcase size={14} color="#888" /> {sol.profesion}
                      </span>
                    )}
                  </div>

                  <div style={{ backgroundColor: '#fafaf8', borderLeft: '3px solid #CDA434', padding: '12px 14px', borderRadius: '0 8px 8px 0', marginBottom: '1rem' }}>
                    <p style={{ margin: '0 0 4px', fontSize: '11px', color: '#888', textTransform: 'uppercase', fontWeight: '600' }}>
                      Mensaje / Motivación
                    </p>
                    <p style={{ margin: 0, fontSize: '13px', color: '#1a1a2e', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                      {sol.mensaje}
                    </p>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', fontSize: '11px', color: '#888', textTransform: 'uppercase', fontWeight: '600', marginBottom: '4px' }}>
                      Notas internas de Secretaría (se guardan al salir del campo)
                    </label>
                    <input
                      type="text"
                      defaultValue={sol.notas_secretaria || ''}
                      onBlur={(e) => guardarNota(sol.id, e.target.value)}
                      placeholder="Ej: Se coordinó café el jueves / Referido por H.·. ..."
                      style={{ width: '100%', padding: '8px 10px', fontSize: '13px', border: '1px solid #d5d2c8', borderRadius: '6px', backgroundColor: '#fff', color: '#1a1a2e', boxSizing: 'border-box' }}
                    />
                  </div>

                  {/* Acciones */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end', borderTop: '1px solid #f0efe9', paddingTop: '1rem' }}>
                    {sol.estado !== 'convertido' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => pasarACandidatos(sol)}
                        style={{ backgroundColor: '#3B6D11', color: '#ffffff', border: 'none', padding: '8px 14px', borderRadius: '7px', fontSize: '12px', fontWeight: '600', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <UserPlus size={14} /> Pasar al Tablero de Candidatos
                      </button>
                    )}

                    {sol.candidato_id && (
                      <Link
                        href={`/panel/secretaria/candidatos/${sol.candidato_id}`}
                        style={{ backgroundColor: '#1a1a2e', color: '#ffffff', padding: '8px 14px', borderRadius: '7px', fontSize: '12px', fontWeight: '600', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        Ver Legajo de Candidato <ExternalLink size={13} />
                      </Link>
                    )}

                    {sol.estado === 'pendiente' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => cambiarEstado(sol.id, 'contactado')}
                        style={{ backgroundColor: '#E6F1FB', color: '#185FA5', border: '1px solid #B5D4F4', padding: '8px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        <CheckCircle2 size={14} /> Marcar Contactado
                      </button>
                    )}

                    {sol.estado !== 'archivado' && sol.estado !== 'convertido' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => cambiarEstado(sol.id, 'archivado')}
                        style={{ backgroundColor: '#f5f4f0', color: '#666', border: '1px solid #d5d2c8', padding: '8px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: '500', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        <Archive size={14} /> Archivar
                      </button>
                    )}

                    {sol.estado === 'archivado' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => cambiarEstado(sol.id, 'pendiente')}
                        style={{ backgroundColor: '#f5f4f0', color: '#1a1a2e', border: '1px solid #d5d2c8', padding: '8px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: '500', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        <RotateCcw size={14} /> Volver a Pendientes
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

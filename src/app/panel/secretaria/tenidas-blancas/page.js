'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { CalendarDays, Plus, Edit, Trash2, Eye, EyeOff, MapPin, Video, Globe, X } from 'lucide-react'

const FORM_INICIAL = {
  titulo: '',
  subtitulo: '',
  fecha: new Date().toISOString().split('T')[0],
  horario: '20:00',
  modalidad: 'presencial',
  ubicacion: 'Templo — Laprida 1027, Rosario',
  descripcion: '',
  link_inscripcion: '',
  publicada: true,
}

export default function TenidasBlancasAdminPage() {
  const [eventos, setEventos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [form, setForm] = useState(FORM_INICIAL)

  useEffect(() => {
    let activo = true
    supabase
      .from('tenidas_blancas')
      .select('*')
      .order('fecha', { ascending: false })
      .then(({ data, error }) => {
        if (!activo) return
        if (error) console.error('Error cargando tenidas blancas:', error)
        if (data) setEventos(data)
        setCargando(false)
      })
    return () => {
      activo = false
    }
  }, [])

  const abrirNuevo = () => {
    setEditandoId(null)
    setForm({
      ...FORM_INICIAL,
      fecha: new Date().toISOString().split('T')[0],
    })
    setMostrarForm(true)
  }

  const abrirEdicion = (ev) => {
    setEditandoId(ev.id)
    setForm({
      titulo: ev.titulo || '',
      subtitulo: ev.subtitulo || '',
      fecha: ev.fecha || new Date().toISOString().split('T')[0],
      horario: ev.horario || '',
      modalidad: ev.modalidad || 'presencial',
      ubicacion: ev.ubicacion || '',
      descripcion: ev.descripcion || '',
      link_inscripcion: ev.link_inscripcion || '',
      publicada: Boolean(ev.publicada),
    })
    setMostrarForm(true)
  }

  const handleGuardar = async (e) => {
    e.preventDefault()
    if (!form.titulo.trim() || !form.fecha) return
    setGuardando(true)

    const payload = {
      titulo: form.titulo.trim(),
      subtitulo: form.subtitulo.trim() || null,
      fecha: form.fecha,
      horario: form.horario.trim() || null,
      modalidad: form.modalidad,
      ubicacion: form.ubicacion.trim() || null,
      descripcion: form.descripcion.trim() || null,
      link_inscripcion: form.link_inscripcion.trim() || null,
      publicada: Boolean(form.publicada),
    }

    if (editandoId) {
      const { data, error } = await supabase
        .from('tenidas_blancas')
        .update(payload)
        .eq('id', editandoId)
        .select('*')
        .single()

      if (error) {
        alert(`No se pudo actualizar: ${error.message}`)
      } else if (data) {
        setEventos((prev) => prev.map((ev) => (ev.id === editandoId ? data : ev)))
        setMostrarForm(false)
        setEditandoId(null)
      }
    } else {
      const { data, error } = await supabase
        .from('tenidas_blancas')
        .insert(payload)
        .select('*')
        .single()

      if (error) {
        alert(`No se pudo crear la Tenida Blanca: ${error.message}`)
      } else if (data) {
        setEventos((prev) => [data, ...prev].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)))
        setMostrarForm(false)
      }
    }

    setGuardando(false)
  }

  const togglePublicada = async (ev) => {
    const nuevoEstado = !ev.publicada
    const { error } = await supabase
      .from('tenidas_blancas')
      .update({ publicada: nuevoEstado })
      .eq('id', ev.id)

    if (!error) {
      setEventos((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, publicada: nuevoEstado } : item))
      )
    }
  }

  const handleEliminar = async (ev) => {
    const confirmar = window.confirm(`¿Eliminar la Tenida Blanca "${ev.titulo}"?`)
    if (!confirmar) return

    const { error } = await supabase.from('tenidas_blancas').delete().eq('id', ev.id)
    if (!error) {
      setEventos((prev) => prev.filter((item) => item.id !== ev.id))
    } else {
      alert('No se pudo eliminar el evento.')
    }
  }

  const hoyISO = new Date().toISOString().split('T')[0]
  const proximas = eventos.filter((e) => e.fecha >= hoyISO).sort((a, b) => (a.fecha > b.fecha ? 1 : -1))
  const pasadas = eventos.filter((e) => e.fecha < hoyISO)

  const formatFecha = (f) =>
    new Date(f + 'T00:00:00').toLocaleDateString('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  return (
    <div style={{ maxWidth: '940px', paddingBottom: '3rem' }}>
      {/* CABECERA */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '600', color: '#1a1a2e', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CalendarDays size={24} color="#CDA434" /> Tenidas Blancas
          </h1>
          <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
            Los encuentros próximos marcados como <strong>Publicados</strong> aparecen automáticamente en la sección de Tenidas Blancas de la web pública.
          </p>
        </div>

        <button
          type="button"
          onClick={abrirNuevo}
          style={{ backgroundColor: '#1a1a2e', color: '#CDA434', border: '1px solid #CDA434', padding: '10px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Plus size={16} /> Nueva Tenida Blanca
        </button>
      </div>

      {/* FORMULARIO CREAR / EDITAR */}
      {mostrarForm && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #CDA434', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem', boxShadow: '0 4px 12px rgba(205, 164, 52, 0.1)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '15px', fontWeight: '600', color: '#1a1a2e', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {editandoId ? 'Editar Tenida Blanca' : 'Programar Nueva Tenida Blanca'}
            </h2>
            <button type="button" onClick={() => setMostrarForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}>
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleGuardar}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={estiloLabel}>Título del Encuentro *</label>
                <input
                  type="text"
                  required
                  value={form.titulo}
                  onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                  placeholder="Ej: Salud Mental y Fraternidad en el Siglo XXI"
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Subtítulo / Disertante (Opcional)</label>
                <input
                  type="text"
                  value={form.subtitulo}
                  onChange={(e) => setForm({ ...form, subtitulo: e.target.value })}
                  placeholder="Ej: Charla abierta con invitados especiales"
                  style={estiloInput}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={estiloLabel}>Fecha *</label>
                <input
                  type="date"
                  required
                  value={form.fecha}
                  onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Horario</label>
                <input
                  type="time"
                  value={form.horario}
                  onChange={(e) => setForm({ ...form, horario: e.target.value })}
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Modalidad *</label>
                <select
                  value={form.modalidad}
                  onChange={(e) => setForm({ ...form, modalidad: e.target.value })}
                  style={estiloInput}
                >
                  <option value="presencial">Presencial</option>
                  <option value="virtual">Virtual</option>
                  <option value="hibrida">Híbrida (Presencial + Virtual)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={estiloLabel}>Lugar / Dirección o Plataforma</label>
                <input
                  type="text"
                  value={form.ubicacion}
                  onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
                  placeholder="Ej: Laprida 1027, Rosario / Zoom"
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Link de Inscripción (Opcional)</label>
                <input
                  type="url"
                  value={form.link_inscripcion}
                  onChange={(e) => setForm({ ...form, link_inscripcion: e.target.value })}
                  placeholder="https://... (si queda vacío enlaza al formulario web)"
                  style={estiloInput}
                />
              </div>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={estiloLabel}>Descripción / Reseña para el público</label>
              <textarea
                value={form.descripcion}
                onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                placeholder="Breve descripción de la temática y quiénes pueden asistir..."
                style={{ ...estiloInput, minHeight: '75px', resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginTop: '1rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '500', color: '#1a1a2e', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.publicada}
                  onChange={(e) => setForm({ ...form, publicada: e.target.checked })}
                />
                Publicar visible en la web pública
              </label>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={() => setMostrarForm(false)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #c8c5b8', backgroundColor: '#fff', color: '#666', fontSize: '13px', cursor: 'pointer' }}>
                  Cancelar
                </button>
                <button type="submit" disabled={guardando} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', backgroundColor: '#3B6D11', color: '#fff', fontSize: '13px', fontWeight: '600', cursor: guardando ? 'not-allowed' : 'pointer' }}>
                  {guardando ? 'Guardando...' : editandoId ? 'Guardar Cambios' : 'Crear Tenida Blanca'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {cargando ? (
        <p style={{ color: '#888', fontSize: '13px' }}>Cargando agenda...</p>
      ) : (
        <>
          <SeccionEventos
            titulo={`Próximas Tenidas Blancas (${proximas.length})`}
            vacio="No hay próximas Tenidas Blancas programadas. La web pública muestra el aviso de Instagram automáticamente."
            eventos={proximas}
            formatFecha={formatFecha}
            onToggle={togglePublicada}
            onEdit={abrirEdicion}
            onDelete={handleEliminar}
          />

          {pasadas.length > 0 && (
            <SeccionEventos
              titulo={`Realizadas anteriormente (${pasadas.length})`}
              vacio=""
              eventos={pasadas}
              formatFecha={formatFecha}
              onToggle={togglePublicada}
              onEdit={abrirEdicion}
              onDelete={handleEliminar}
              esPasada
            />
          )}
        </>
      )}
    </div>
  )
}

function SeccionEventos({ titulo, vacio, eventos, formatFecha, onToggle, onEdit, onDelete, esPasada = false }) {
  return (
    <div style={{ marginBottom: '2rem', opacity: esPasada ? 0.8 : 1 }}>
      <h2 style={{ fontSize: '13px', fontWeight: '600', color: '#666', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
        {titulo}
      </h2>

      {eventos.length === 0 ? (
        <div style={{ backgroundColor: '#ffffff', border: '1px dashed #c8c5b8', borderRadius: '12px', padding: '2rem', textAlign: 'center', fontSize: '13px', color: '#888' }}>
          {vacio}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {eventos.map((ev) => (
            <div key={ev.id} style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ flex: '1 1 320px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: '#1a1a2e' }}>{ev.titulo}</h3>
                  <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '10px', backgroundColor: ev.publicada ? '#EAF3DE' : '#F1EFE8', color: ev.publicada ? '#27500A' : '#666' }}>
                    {ev.publicada ? 'Publicada en web' : 'Oculta (borrador)'}
                  </span>
                </div>
                {ev.subtitulo && <p style={{ margin: '0 0 8px', fontSize: '13px', color: '#854F0B', fontWeight: '500' }}>{ev.subtitulo}</p>}
                <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '12px', color: '#666', marginBottom: ev.descripcion ? '8px' : 0 }}>
                  <span style={{ textTransform: 'capitalize' }}>
                    <strong>{formatFecha(ev.fecha)}</strong>{ev.horario ? ` · ${ev.horario} hs` : ''}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    {ev.modalidad === 'virtual' ? <Video size={13} /> : ev.modalidad === 'hibrida' ? <Globe size={13} /> : <MapPin size={13} />}
                    {ev.modalidad} {ev.ubicacion ? `(${ev.ubicacion})` : ''}
                  </span>
                </div>
                {ev.descripcion && <p style={{ margin: 0, fontSize: '13px', color: '#444', lineHeight: '1.5' }}>{ev.descripcion}</p>}
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => onToggle(ev)}
                  title={ev.publicada ? 'Ocultar de la web' : 'Publicar en la web'}
                  style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #d5d2c8', backgroundColor: '#fff', color: '#1a1a2e', fontSize: '12px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  {ev.publicada ? <EyeOff size={14} /> : <Eye size={14} />}
                  {ev.publicada ? 'Ocultar' : 'Publicar'}
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(ev)}
                  style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #d5d2c8', backgroundColor: '#fff', color: '#1a1a2e', fontSize: '12px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Edit size={14} /> Editar
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(ev)}
                  style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #F8D7D7', backgroundColor: '#FCEBEB', color: '#A32D2D', fontSize: '12px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const estiloLabel = { display: 'block', fontSize: '11px', fontWeight: '600', color: '#666', marginBottom: '4px', textTransform: 'uppercase' }
const estiloInput = { width: '100%', padding: '9px 11px', fontSize: '13px', border: '1px solid #d5d2c8', borderRadius: '8px', backgroundColor: '#fafaf8', color: '#1a1a2e', boxSizing: 'border-box', outline: 'none' }

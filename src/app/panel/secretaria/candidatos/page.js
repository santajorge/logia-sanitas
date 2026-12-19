'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import {
  Edit,
  ShieldAlert,
  CheckCircle2,
  Send,
  AlertTriangle,
  Award,
  Users,
  Calendar,
  FileText,
  ExternalLink
} from 'lucide-react'

// Definimos las columnas de nuestro flujo activo
const COLUMNAS = [
  { id: 'contacto', titulo: '1. Contacto Inicial', color: '#e8e6e0', border: '#c8c5b8' },
  { id: 'circulacion', titulo: '2. En Trámite GL', color: '#EAF3DE', border: '#b8d598' }, // Nombre actualizado
  { id: 'aplomacion', titulo: '3. Aplomación', color: '#FAEEDA', border: '#e8cfa6' },
  { id: 'aprobado', titulo: '4. Aprobados', color: '#EAE6F3', border: '#b8a6d9' }
]

export default function TableroCandidatos() {
  const [candidatos, setCandidatos] = useState([])
  const [iniciados, setIniciados] = useState([])
  const [hermanosMap, setHermanosMap] = useState({})
  const [tiposCuota, setTiposCuota] = useState([])
  const [vista, setVista] = useState('tablero') // 'tablero' | 'iniciados'
  const [cargando, setCargando] = useState(true)

  // Estados para el Modal de Rechazo (Registro Histórico)
  const [modalRechazo, setModalRechazo] = useState({ visible: false, candidato: null, motivo: '' })
  const [guardandoRechazo, setGuardandoRechazo] = useState(false)

  // Estados para el Modal de Confirmar Iniciación
  const [modalIniciar, setModalIniciar] = useState({
    visible: false,
    candidato: null,
    fecha_iniciacion: '',
    tipo_cuota_id: ''
  })
  const [procesandoInicio, setProcesandoInicio] = useState(false)

  useEffect(() => {
    async function cargarCandidatos() {
      const [resActivos, resIniciados, resHermanos, resTipos] = await Promise.all([
        supabase
          .from('candidatos')
          .select('*')
          .in('estado', ['contacto', 'circulacion', 'aplomacion', 'aprobado'])
          .order('created_at', { ascending: false }),
        supabase
          .from('candidatos')
          .select('*')
          .eq('estado', 'iniciado')
          .order('fecha_iniciacion', { ascending: false }),
        supabase.from('hermanos').select('id, nombre, apellido'),
        supabase.from('tipos_cuota').select('id, nombre').eq('activo', true).order('nombre')
      ])

      if (!resActivos.error && resActivos.data) {
        setCandidatos(resActivos.data)
      }
      if (!resIniciados.error && resIniciados.data) {
        setIniciados(resIniciados.data)
      }
      if (!resHermanos.error && resHermanos.data) {
        const mapa = {}
        resHermanos.data.forEach((h) => {
          mapa[h.id] = `${h.apellido}, ${h.nombre}`
        })
        setHermanosMap(mapa)
      }
      if (!resTipos.error && resTipos.data) {
        setTiposCuota(resTipos.data)
      }
      setCargando(false)
    }

    cargarCandidatos()
  }, [])

  const abrirModalIniciar = (candidato) => {
    setModalIniciar({
      visible: true,
      candidato,
      fecha_iniciacion: candidato.fecha_iniciacion || new Date().toISOString().split('T')[0],
      tipo_cuota_id: tiposCuota[0]?.id || ''
    })
  }

  const confirmarIniciacion = async (e) => {
    e.preventDefault()
    if (!modalIniciar.candidato) return
    setProcesandoInicio(true)

    try {
      const res = await fetch('/api/secretaria/iniciar-candidato', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidato_id: modalIniciar.candidato.id,
          fecha_iniciacion: modalIniciar.fecha_iniciacion,
          tipo_cuota_id: modalIniciar.tipo_cuota_id || null
        })
      })

      const data = await res.json()
      if (!res.ok || !data.ok) {
        alert(`No se pudo confirmar la iniciación: ${data.error || 'Error desconocido'}`)
        return
      }

      const candIniciado = {
        ...modalIniciar.candidato,
        estado: 'iniciado',
        fecha_iniciacion: modalIniciar.fecha_iniciacion,
        hermano_id: data.hermano_id
      }

      setCandidatos((prev) => prev.filter((c) => c.id !== modalIniciar.candidato.id))
      setIniciados((prev) => [candIniciado, ...prev])
      setModalIniciar({ visible: false, candidato: null, fecha_iniciacion: '', tipo_cuota_id: '' })
      alert(data.mensaje)
    } catch (err) {
      console.error('Error al confirmar iniciación:', err)
      alert('Error de conexión al confirmar la iniciación.')
    } finally {
      setProcesandoInicio(false)
    }
  }

  // --- LÓGICA DE DRAG & DROP ---
  const handleDragStart = (e, candidatoId) => {
    e.dataTransfer.setData('candidatoId', candidatoId)
    setTimeout(() => { e.target.style.opacity = '0.5' }, 0)
  }

  const handleDragEnd = (e) => {
    e.target.style.opacity = '1'
  }

  const handleDragOver = (e) => {
    e.preventDefault()
  }

  const handleDrop = async (e, nuevoEstado) => {
    e.preventDefault()
    const candidatoId = e.dataTransfer.getData('candidatoId')
    
    if (!candidatoId) return

    setCandidatos(prev => prev.map(c => c.id === candidatoId ? { ...c, estado: nuevoEstado } : c))

    const { error } = await supabase
      .from('candidatos')
      .update({ estado: nuevoEstado })
      .eq('id', candidatoId)

    if (error) {
      console.error('Error al mover candidato:', error)
      // Recargar si hay error
      const { data } = await supabase.from('candidatos').select('*').in('estado', ['contacto', 'circulacion', 'aplomacion', 'aprobado'])
      if (data) setCandidatos(data)
    }
  }

// --- LÓGICA DE RECHAZO (REGISTRO HISTÓRICO) ---
  const confirmarRechazo = async (e) => {
  e.preventDefault()
  setGuardandoRechazo(true)

  const candId = modalRechazo.candidato.id

  try {
    // 1. Cambiamos el estado del candidato para sacarlo de la vista principal (Soft Delete)
    const { error: errCand } = await supabase
      .from('candidatos')
      .update({ estado: 'rechazado' }) 
      .eq('id', candId)

    if (errCand) throw errCand

    // 2. Lo registramos en el Libro Negro
    const { error: errLibro } = await supabase
      .from('libro_negro')
      .insert({
        tipo_registro: 'Profano Rechazado', // El valor exacto que pide el CHECK constraint
        candidato_id: candId,
        motivo: `RECHAZO DE ADMISIÓN: Profano ${modalRechazo.candidato?.nombre} ${modalRechazo.candidato?.apellido}. \nMotivo: ${modalRechazo.motivo.trim()}`,
        fecha_resolucion: new Date().toISOString().split('T')[0]
      })

    if (errLibro) throw errLibro

    // 3. Limpiamos la pantalla
    setCandidatos(prev => prev.filter(c => c.id !== candId))
    setModalRechazo({ visible: false, candidato: null, motivo: '' })
    alert('Candidato rechazado y registrado en el Libro Negro exitosamente.')
    
  } catch (error) {
    console.error('Error detallado de Supabase:', error)
    alert('Error al procesar el rechazo. Revisá la consola para más detalles.')
  } finally {
    setGuardandoRechazo(false)
  }
}

  if (cargando) return <p style={{ fontSize: '13px', color: '#888', padding: '2rem' }}>Cargando tablero...</p>

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      
      {/* MODAL DE RECHAZO */}
      {modalRechazo.visible && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ backgroundColor: '#fff', padding: '2rem', borderRadius: '12px', width: '90%', maxWidth: '450px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            <h2 style={{ fontSize: '18px', color: '#A32D2D', display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 1rem' }}>
              <AlertTriangle size={20} /> Rechazar Candidato
            </h2>
            <p style={{ fontSize: '13px', color: '#666', marginBottom: '1.5rem' }}>
              Estás por descartar el expediente del profano <strong>{modalRechazo.candidato?.nombre} {modalRechazo.candidato?.apellido}</strong>. Pasará al Registro Histórico de Resoluciones.
            </p>

            <form onSubmit={confirmarRechazo}>
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#444', marginBottom: '6px' }}>
                  Motivo del Rechazo (Aplomos negativos, etc.) *
                </label>
                <textarea 
                  value={modalRechazo.motivo} 
                  onChange={e => setModalRechazo({...modalRechazo, motivo: e.target.value})} 
                  placeholder="Detallar razones de la negativa..." 
                  style={{ width: '100%', padding: '10px 12px', fontSize: '13px', border: '1px solid #d1d0c8', borderRadius: '8px', minHeight: '80px', resize: 'vertical', fontFamily: 'inherit', color: '#1a1a2e', backgroundColor: '#ffffff' }}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setModalRechazo({ visible: false, candidato: null, motivo: '' })} style={{ padding: '8px 14px', borderRadius: '6px', border: 'none', backgroundColor: '#f0efe9', color: '#666', fontWeight: '500', cursor: 'pointer', fontSize: '12px' }}>
                  Cancelar
                </button>
                <button type="submit" disabled={guardandoRechazo} style={{ padding: '8px 14px', borderRadius: '6px', border: 'none', backgroundColor: '#A32D2D', color: '#fff', fontWeight: '600', cursor: guardandoRechazo ? 'not-allowed' : 'pointer', opacity: guardandoRechazo ? 0.7 : 1, fontSize: '12px' }}>
                  {guardandoRechazo ? 'Enviando al Archivo...' : 'Confirmar Rechazo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAR INICIACIÓN */}
      {modalIniciar.visible && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 110, padding: '1rem' }}>
          <div style={{ backgroundColor: '#fff', padding: '1.75rem', borderRadius: '12px', width: '100%', maxWidth: '460px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            <h2 style={{ fontSize: '18px', color: '#27500A', display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 0.75rem' }}>
              <Award size={20} color="#3B6D11" /> Confirmar Iniciación
            </h2>
            <p style={{ fontSize: '13px', color: '#555', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              <strong>{modalIniciar.candidato?.nombre} {modalIniciar.candidato?.apellido}</strong> saldrá del tablero de candidatos, se archivará en el <strong>Historial de Iniciados</strong> y se dará de alta automáticamente en el <strong>Cuadro Lógico</strong> (Grado 1 — Aprendiz) si aún no existe.
            </p>

            <form onSubmit={confirmarIniciacion}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#444', marginBottom: '6px' }}>
                  Fecha de Iniciación *
                </label>
                <input
                  type="date"
                  required
                  value={modalIniciar.fecha_iniciacion}
                  onChange={(e) => setModalIniciar({ ...modalIniciar, fecha_iniciacion: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', fontSize: '13px', border: '1px solid #d1d0c8', borderRadius: '8px', color: '#1a1a2e', backgroundColor: '#fff', boxSizing: 'border-box' }}
                />
              </div>

              {tiposCuota.length > 0 && (
                <div style={{ marginBottom: '1.25rem' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#444', marginBottom: '6px' }}>
                    Tipo de Cápita para el Cuadro Lógico
                  </label>
                  <select
                    value={modalIniciar.tipo_cuota_id}
                    onChange={(e) => setModalIniciar({ ...modalIniciar, tipo_cuota_id: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', fontSize: '13px', border: '1px solid #d1d0c8', borderRadius: '8px', color: '#1a1a2e', backgroundColor: '#fff', boxSizing: 'border-box' }}
                  >
                    {tiposCuota.map((t) => (
                      <option key={t.id} value={t.id}>{t.nombre}</option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setModalIniciar({ visible: false, candidato: null, fecha_iniciacion: '', tipo_cuota_id: '' })}
                  disabled={procesandoInicio}
                  style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#f0efe9', color: '#666', fontWeight: '500', cursor: 'pointer', fontSize: '13px' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={procesandoInicio}
                  style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#3B6D11', color: '#fff', fontWeight: '600', cursor: procesandoInicio ? 'not-allowed' : 'pointer', opacity: procesandoInicio ? 0.7 : 1, fontSize: '13px' }}
                >
                  {procesandoInicio ? 'Procesando...' : 'Confirmar y Pasar al Cuadro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CABECERA */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: '500', color: '#1a1a2e', marginBottom: '4px' }}>
            Tablero de Candidatos
          </h1>
          <p style={{ fontSize: '13px', color: '#888', margin: 0 }}>
            Arrastrá las tarjetas para avanzar a los profanos en su proceso de admisión o consultá el historial de iniciados.
          </p>
        </div>
        
        <Link 
          href="/panel/secretaria/candidatos/nuevo" 
          style={{ fontSize: '13px', padding: '8px 20px', borderRadius: '8px', border: 'none', backgroundColor: '#1a1a2e', color: '#ffffff', cursor: 'pointer', textDecoration: 'none' }}
        >
          + Ingresar Profano
        </Link>
      </div>

      {/* PESTAÑAS TABLERO / HISTORIAL DE INICIADOS */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '1.5rem', borderBottom: '1px solid #e8e6e0', paddingBottom: '0.75rem' }}>
        <button
          onClick={() => setVista('tablero')}
          style={{
            padding: '7px 14px',
            borderRadius: '8px',
            border: '1px solid',
            borderColor: vista === 'tablero' ? '#1a1a2e' : '#c8c5b8',
            backgroundColor: vista === 'tablero' ? '#1a1a2e' : '#ffffff',
            color: vista === 'tablero' ? '#ffffff' : '#555',
            fontSize: '13px',
            fontWeight: '600',
            cursor: 'pointer'
          }}
        >
          En Proceso ({candidatos.length})
        </button>
        <button
          onClick={() => setVista('iniciados')}
          style={{
            padding: '7px 14px',
            borderRadius: '8px',
            border: '1px solid',
            borderColor: vista === 'iniciados' ? '#3B6D11' : '#c8c5b8',
            backgroundColor: vista === 'iniciados' ? '#EAF3DE' : '#ffffff',
            color: vista === 'iniciados' ? '#27500A' : '#555',
            fontSize: '13px',
            fontWeight: '600',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <Award size={15} /> Historial de Iniciados ({iniciados.length})
        </button>
      </div>

      {vista === 'iniciados' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '960px' }}>
          {iniciados.length === 0 ? (
            <div style={{ backgroundColor: '#ffffff', border: '1px dashed #c8c5b8', borderRadius: '12px', padding: '2.5rem', textAlign: 'center', color: '#888', fontSize: '13px' }}>
              Aún no hay expedientes archivados de hermanos iniciados.
            </div>
          ) : (
            iniciados.map((cand) => {
              const aplomadores = [1, 2, 3, 4]
                .map((n) => ({
                  num: n,
                  nombre: cand[`aplomador_${n}_id`] ? hermanosMap[cand[`aplomador_${n}_id`]] || 'Hermano registrado' : null,
                  dictamen: cand[`estado_aplomo_${n}`]
                }))
                .filter((a) => a.nombre)

              return (
                <div key={cand.id} style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.25rem 1.5rem', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: '#1a1a2e' }}>
                          {cand.apellido}, {cand.nombre}
                        </h3>
                        <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '10px', backgroundColor: '#EAF3DE', color: '#27500A' }}>
                          Iniciado
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '6px', fontSize: '12px', color: '#666' }}>
                        {cand.fecha_iniciacion && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Calendar size={13} color="#CDA434" /> Iniciación: <strong>{new Date(cand.fecha_iniciacion + 'T00:00:00').toLocaleDateString('es-AR')}</strong>
                          </span>
                        )}
                        {cand.boletin_nro && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <FileText size={13} color="#888" /> Boletín N° {cand.boletin_nro}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <Link
                        href={`/panel/secretaria/candidatos/${cand.id}`}
                        style={{ fontSize: '12px', color: '#1a1a2e', textDecoration: 'none', backgroundColor: '#f5f4f0', border: '1px solid #d5d2c8', padding: '6px 12px', borderRadius: '6px', fontWeight: '500' }}
                      >
                        Ver Expediente
                      </Link>
                      {cand.hermano_id && (
                        <Link
                          href={`/panel/tesoreria/hermanos/${cand.hermano_id}`}
                          style={{ fontSize: '12px', color: '#ffffff', textDecoration: 'none', backgroundColor: '#1a1a2e', padding: '6px 12px', borderRadius: '6px', fontWeight: '500', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        >
                          Ficha en Cuadro Lógico <ExternalLink size={12} />
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Aplomadores designados */}
                  <div style={{ backgroundColor: '#fafaf8', border: '1px solid #f0efe9', borderRadius: '8px', padding: '10px 12px' }}>
                    <p style={{ margin: '0 0 6px', fontSize: '11px', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Users size={12} /> Aplomadores Designados
                    </p>
                    {aplomadores.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '12px', color: '#999' }}>Sin aplomadores registrados en el sistema.</p>
                    ) : (
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {aplomadores.map((ap) => (
                          <span
                            key={ap.num}
                            style={{ fontSize: '12px', backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '6px', padding: '4px 10px', color: '#1a1a2e' }}
                          >
                            {ap.num}°: <strong>{ap.nombre}</strong>
                            {ap.dictamen && ap.dictamen !== 'pendiente' ? ` (${ap.dictamen})` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      ) : (
      /* CONTENEDOR DEL KANBAN */
      <div style={{ display: 'flex', gap: '1rem', overflowX: 'auto', paddingBottom: '1rem', flex: 1, alignItems: 'flex-start' }}>
        
        {COLUMNAS.map(columna => {
          const candidatosColumna = candidatos.filter(c => c.estado === columna.id)

          return (
            <div 
              key={columna.id}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, columna.id)}
              style={{
                backgroundColor: '#fafaf8', borderRadius: '12px', minWidth: '300px', maxWidth: '320px', flex: '0 0 auto', border: `1px solid ${columna.border}`, display: 'flex', flexDirection: 'column', minHeight: '400px'
              }}
            >
              <div style={{ padding: '1rem', backgroundColor: columna.color, borderTopLeftRadius: '11px', borderTopRightRadius: '11px', borderBottom: `1px solid ${columna.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '13px', fontWeight: '600', color: '#1a1a2e', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {columna.titulo}
                </h3>
                <span style={{ backgroundColor: '#ffffff', color: '#888', fontSize: '11px', padding: '2px 8px', borderRadius: '12px', fontWeight: '600' }}>
                  {candidatosColumna.length}
                </span>
              </div>

              <div style={{ padding: '1rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {candidatosColumna.map(candidato => (
                  <div
                    key={candidato.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, candidato.id)}
                    onDragEnd={handleDragEnd}
                    style={{
                      backgroundColor: '#ffffff', padding: '1rem', borderRadius: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.04)', border: '1px solid #e8e6e0', cursor: 'grab', position: 'relative'
                    }}
                  >
                    {/* BOTONES DE ACCIÓN RÁPIDA (Arriba a la derecha) */}
                    <div style={{ position: 'absolute', top: '12px', right: '12px', display: 'flex', gap: '6px' }}>
                      <Link href={`/panel/secretaria/candidatos/${candidato.id}`} title="Editar Legajo" style={{ color: '#CDA434', cursor: 'pointer' }}>
                        <Edit size={16} />
                      </Link>
                      <button onClick={() => setModalRechazo({ visible: true, candidato, motivo: '' })} title="Rechazar / Registro Histórico" style={{ background: 'none', border: 'none', color: '#A32D2D', cursor: 'pointer', padding: 0 }}>
                        <ShieldAlert size={16} />
                      </button>
                    </div>

                    <h4 style={{ fontSize: '15px', margin: '0 0 6px', color: '#1a1a2e', fontWeight: '600', paddingRight: '40px' }}>
                      {candidato.nombre} {candidato.apellido}
                    </h4>
                    
                    {/* ETIQUETAS VISUALES (BADGES) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '10px' }}>
                      {candidato.boletin_nro && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: '11px', color: '#856A1F', backgroundColor: '#FDF7E7', padding: '2px 6px', borderRadius: '4px', width: 'fit-content', fontWeight: '500' }}>
                          Boletín N° {candidato.boletin_nro}
                        </span>
                      )}
                      {candidato.votacion_administrativa && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#27500A', backgroundColor: '#EAF3DE', padding: '2px 6px', borderRadius: '4px', width: 'fit-content', fontWeight: '500' }}>
                          <CheckCircle2 size={12} /> Votado Administrativamente
                        </span>
                      )}
                      {candidato.enviado_gl && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#1a1a2e', backgroundColor: '#e8e6e0', padding: '2px 6px', borderRadius: '4px', width: 'fit-content', fontWeight: '500' }}>
                          <Send size={12} /> Enviado a GL
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', borderTop: '1px solid #f0efe9', paddingTop: '10px' }}>
                      <span style={{ fontSize: '11px', color: '#888', fontWeight: '500' }}>
                        {candidato.estado === 'contacto' && 'Primer acercamiento'}
                        {candidato.estado === 'circulacion' && 'Aprobación Logia'}
                        {candidato.estado === 'aplomacion' && 'En Escrutinio'}
                        {candidato.estado === 'aprobado' && 'Listo para Iniciación'}
                      </span>

                      <Link href={`/panel/secretaria/candidatos/${candidato.id}`} style={{ fontSize: '11px', color: '#1a1a2e', textDecoration: 'none', backgroundColor: '#f5f4f0', padding: '4px 10px', borderRadius: '6px', fontWeight: '500', transition: 'background 0.2s' }}>
                        Abrir legajo
                      </Link>
                    </div>

                    {candidato.estado === 'aprobado' && (
                      <button
                        type="button"
                        onClick={() => abrirModalIniciar(candidato)}
                        style={{
                          marginTop: '10px',
                          width: '100%',
                          backgroundColor: '#3B6D11',
                          color: '#ffffff',
                          border: 'none',
                          padding: '7px 10px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px'
                        }}
                      >
                        <Award size={14} /> Confirmar Iniciación
                      </button>
                    )}
                  </div>
                ))}

                {candidatosColumna.length === 0 && (
                  <div style={{ border: '1px dashed #c8c5b8', borderRadius: '8px', padding: '1rem', textAlign: 'center', color: '#aaa', fontSize: '12px' }}>
                    Soltar tarjeta aquí
                  </div>
                )}
              </div>
            </div>
          )
        })}

      </div>
      )}
    </div>
  )
}
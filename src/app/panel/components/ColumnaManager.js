'use client'

import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import {
  Users,
  Clock,
  X,
  MapPin,
  Video,
  FolderOpen,
  ExternalLink,
  Link2,
  Settings,
  Trash2,
  FileText,
} from 'lucide-react'

function formatearFecha(fechaString) {
  if (!fechaString) return 'Fecha a definir'
  try {
    const soloFecha = String(fechaString).split('T')[0].split(' ')[0]
    const [year, month, day] = soloFecha.split('-')
    if (!year || !month || !day) return 'Fecha inválida'
    return `${day}/${month}/${year}`
  } catch {
    return 'Fecha inválida'
  }
}

function esUrlValida(url) {
  if (!url) return true
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export default function ColumnaManager({
  grado,
  titulo,
  subtitulo,
  textoCarga,
  etiquetaFecha,
  driveClave,
}) {
  const [obreros, setObreros] = useState([])
  const [instrucciones, setInstrucciones] = useState([])
  const [cargando, setCargando] = useState(true)

  // Carpeta de Google Drive de la Columna
  const [driveUrl, setDriveUrl] = useState('')
  const [modalDrive, setModalDrive] = useState(false)
  const [inputDriveUrl, setInputDriveUrl] = useState('')
  const [guardandoDrive, setGuardandoDrive] = useState(false)

  // Modal de Estado de Trazados
  const [modalObrero, setModalObrero] = useState(null)
  const [nuevaPlancha, setNuevaPlancha] = useState('')
  const [nuevoEstadoPlancha, setNuevoEstadoPlancha] = useState('presentada')
  const [nuevoEnlacePlancha, setNuevoEnlacePlancha] = useState('')
  const [guardandoPlancha, setGuardandoPlancha] = useState(false)

  // Edición inline de enlace en una plancha existente
  const [editandoEnlaceId, setEditandoEnlaceId] = useState(null)
  const [valorEnlaceEdicion, setValorEnlaceEdicion] = useState('')
  const [guardandoEnlace, setGuardandoEnlace] = useState(false)

  // Modal de Instrucción
  const [modalInstruccion, setModalInstruccion] = useState(false)
  const [guardandoInstruccion, setGuardandoInstruccion] = useState(false)
  const [formInstruccion, setFormInstruccion] = useState({
    titulo: '',
    fecha: '',
    horario: '',
    modalidad: 'presencial',
    ubicacion_o_link: '',
  })

  // Modal de Asistencia
  const [modalAsistencia, setModalAsistencia] = useState(null)
  const [estadoAsistencia, setEstadoAsistencia] = useState({})
  const [guardandoAsistencia, setGuardandoAsistencia] = useState(false)

  const [hoy] = useState(() => new Date())

  const cargarDatos = useCallback(async () => {
    try {
      const { data: dataObreros, error: errO } = await supabase
        .from('hermanos')
        .select(`
          id, nombre, apellido, email, telefono, created_at, fecha_iniciacion, fecha_aumento,
          planchas (id, titulo, estado, fecha_presentacion, fecha_lectura, url_documento)
        `)
        .eq('grado', grado)
        .eq('activo', true)
        .eq('estado', 'activo')
        .order('created_at', { ascending: true })

      const { data: dataInstrucciones, error: errI } = await supabase
        .from('instrucciones')
        .select('*')
        .eq('grado_objetivo', grado)
        .order('fecha', { ascending: true })

      if (driveClave) {
        const { data: confDrive } = await supabase
          .from('configuracion_logia')
          .select('valor')
          .eq('clave', driveClave)
          .maybeSingle()
        setDriveUrl(confDrive?.valor || '')
      }

      if (errO) throw errO
      if (errI) throw errI

      if (dataObreros) setObreros(dataObreros)
      if (dataInstrucciones) setInstrucciones(dataInstrucciones)
    } catch (error) {
      console.error('Error cargando datos de columna:', error)
    } finally {
      setCargando(false)
    }
  }, [grado, driveClave])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  const calcularProgreso = (fecha) => {
    const fechaIso = fecha ? String(fecha).split('T')[0] : null
    const inicio = fechaIso ? new Date(`${fechaIso}T00:00:00`) : hoy
    const diasPasados = Math.floor((hoy - inicio) / (1000 * 60 * 60 * 24))
    const diasReales = Math.max(0, diasPasados)
    const porcentaje = Math.min(100, (diasReales / 365) * 100)

    return {
      dias: diasReales,
      meses: Math.floor(diasReales / 30),
      porcentaje,
      cumplido: diasReales >= 365,
    }
  }

  const refrescarObreroModal = async (obreroId) => {
    const { data: actualizado } = await supabase
      .from('hermanos')
      .select(`
        id, nombre, apellido, email, telefono, created_at, fecha_iniciacion, fecha_aumento,
        planchas (id, titulo, estado, fecha_presentacion, fecha_lectura, url_documento)
      `)
      .eq('id', obreroId)
      .single()
    if (actualizado) setModalObrero(actualizado)
  }

  const guardarDriveUrl = async (e) => {
    e.preventDefault()
    if (!driveClave) return
    const limpia = inputDriveUrl.trim()
    if (limpia && !esUrlValida(limpia)) {
      alert('Ingresá un enlace válido que comience con https:// o http://')
      return
    }
    setGuardandoDrive(true)
    const { error } = await supabase
      .from('configuracion_logia')
      .upsert({
        clave: driveClave,
        valor: limpia || null,
        descripcion: `Carpeta de Google Drive de ${titulo}`,
        updated_at: new Date().toISOString(),
      })

    if (error) {
      alert('No se pudo guardar el enlace de Drive: ' + error.message)
    } else {
      setDriveUrl(limpia)
      setModalDrive(false)
    }
    setGuardandoDrive(false)
  }

  const agregarPlancha = async (e) => {
    e.preventDefault()
    if (!nuevaPlancha.trim() || !modalObrero) return

    const enlaceLimpio = nuevoEnlacePlancha.trim()
    if (enlaceLimpio && !esUrlValida(enlaceLimpio)) {
      alert('El enlace del documento debe comenzar con https:// o http://')
      return
    }

    setGuardandoPlancha(true)
    const hoyISO = new Date().toISOString().split('T')[0]

    const { error } = await supabase
      .from('planchas')
      .insert({
        hermano_id: modalObrero.id,
        titulo: nuevaPlancha.trim(),
        estado: nuevoEstadoPlancha,
        fecha_presentacion: hoyISO,
        fecha_lectura: nuevoEstadoPlancha === 'leida' ? hoyISO : null,
        url_documento: enlaceLimpio || null,
      })

    if (error) {
      alert('Error al guardar el trazado: ' + error.message)
    } else {
      await cargarDatos()
      setNuevaPlancha('')
      setNuevoEstadoPlancha('presentada')
      setNuevoEnlacePlancha('')
      await refrescarObreroModal(modalObrero.id)
    }
    setGuardandoPlancha(false)
  }

  const cambiarEstadoPlancha = async (planchaId, nuevoEstado) => {
    const fechaLectura =
      nuevoEstado === 'leida' ? new Date().toISOString().split('T')[0] : null
    const { error } = await supabase
      .from('planchas')
      .update({ estado: nuevoEstado, fecha_lectura: fechaLectura })
      .eq('id', planchaId)

    if (error) {
      alert('Error al actualizar estado: ' + error.message)
    } else {
      await cargarDatos()
      if (modalObrero) await refrescarObreroModal(modalObrero.id)
    }
  }

  const guardarEnlacePlancha = async (planchaId) => {
    const enlaceLimpio = valorEnlaceEdicion.trim()
    if (enlaceLimpio && !esUrlValida(enlaceLimpio)) {
      alert('El enlace del documento debe comenzar con https:// o http://')
      return
    }

    setGuardandoEnlace(true)
    const { error } = await supabase
      .from('planchas')
      .update({ url_documento: enlaceLimpio || null })
      .eq('id', planchaId)

    if (error) {
      alert('Error al guardar el enlace: ' + error.message)
    } else {
      setEditandoEnlaceId(null)
      setValorEnlaceEdicion('')
      await cargarDatos()
      if (modalObrero) await refrescarObreroModal(modalObrero.id)
    }
    setGuardandoEnlace(false)
  }

  const eliminarPlancha = async (plancha) => {
    if (!window.confirm(`¿Eliminar el trazado "${plancha.titulo}"? Esta acción no se puede deshacer.`)) {
      return
    }
    const { error } = await supabase.from('planchas').delete().eq('id', plancha.id)
    if (error) {
      alert('Error al eliminar el trazado: ' + error.message)
    } else {
      await cargarDatos()
      if (modalObrero) await refrescarObreroModal(modalObrero.id)
    }
  }

  const agregarInstruccion = async (e) => {
    e.preventDefault()
    setGuardandoInstruccion(true)

    const { error } = await supabase.from('instrucciones').insert({
      grado_objetivo: grado,
      titulo: formInstruccion.titulo.trim(),
      fecha: formInstruccion.fecha,
      horario: formInstruccion.horario,
      modalidad: formInstruccion.modalidad,
      ubicacion_o_link: formInstruccion.ubicacion_o_link.trim() || null,
    })

    if (error) {
      alert('Error al guardar la instrucción: ' + error.message)
    } else {
      await cargarDatos()
      setModalInstruccion(false)
      setFormInstruccion({
        titulo: '',
        fecha: '',
        horario: '',
        modalidad: 'presencial',
        ubicacion_o_link: '',
      })
    }
    setGuardandoInstruccion(false)
  }

  const abrirModalAsistencia = async (instruccion) => {
    setModalAsistencia(instruccion)
    const estadoInicial = {}
    obreros.forEach((o) => {
      estadoInicial[o.id] = true
    })

    const { data } = await supabase
      .from('asistencia_instrucciones')
      .select('hermano_id, presente')
      .eq('instruccion_id', instruccion.id)

    if (data && data.length > 0) {
      data.forEach((reg) => {
        estadoInicial[reg.hermano_id] = reg.presente
      })
    }
    setEstadoAsistencia(estadoInicial)
  }

  const toggleAsistencia = (hermanoId) => {
    setEstadoAsistencia((prev) => ({ ...prev, [hermanoId]: !prev[hermanoId] }))
  }

  const guardarAsistencia = async () => {
    if (!modalAsistencia) return
    setGuardandoAsistencia(true)
    await supabase
      .from('asistencia_instrucciones')
      .delete()
      .eq('instruccion_id', modalAsistencia.id)

    const records = obreros.map((o) => ({
      instruccion_id: modalAsistencia.id,
      hermano_id: o.id,
      presente: estadoAsistencia[o.id] || false,
    }))

    if (records.length > 0) {
      const { error } = await supabase
        .from('asistencia_instrucciones')
        .insert(records)
      if (error) alert('Error al guardar asistencia: ' + error.message)
    }
    setGuardandoAsistencia(false)
    setModalAsistencia(null)
  }

  if (cargando) return <p style={{ padding: '2rem', color: '#1a1a2e' }}>{textoCarga}</p>

  return (
    <div style={{ maxWidth: '1000px', paddingBottom: '3rem', color: '#1a1a2e' }}>
      {/* MODAL CONFIGURAR CARPETA DRIVE */}
      {modalDrive && (
        <div style={estiloBackdrop}>
          <div style={{ backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '480px', border: '1px solid #c8c5b8', overflow: 'hidden' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e8e6e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fafaf8' }}>
              <h2 style={{ fontSize: '17px', color: '#1a1a2e', margin: 0, fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FolderOpen size={18} color="#CDA434" /> Carpeta Drive — {titulo}
              </h2>
              <button onClick={() => setModalDrive(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={guardarDriveUrl} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <p style={{ fontSize: '13px', color: '#666', margin: 0, lineHeight: '1.5' }}>
                Pegá el enlace compartido de la carpeta de Google Drive donde se guardan las planchas de <strong>{titulo}</strong>. Los Vigilantes podrán abrirla con un clic desde acá.
              </p>
              <div>
                <label style={estiloLabel}>Enlace de la carpeta de Google Drive</label>
                <input
                  type="url"
                  value={inputDriveUrl}
                  onChange={(e) => setInputDriveUrl(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  style={estiloInput}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => setModalDrive(false)}
                  style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #c8c5b8', backgroundColor: '#fff', color: '#666', fontWeight: '500', cursor: 'pointer', fontSize: '13px' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoDrive}
                  style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', backgroundColor: '#1a1a2e', color: '#CDA434', fontWeight: '600', cursor: guardandoDrive ? 'not-allowed' : 'pointer', fontSize: '13px' }}
                >
                  {guardandoDrive ? 'Guardando...' : 'Guardar enlace'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ESTADO DE TRAZADOS */}
      {modalObrero && (
        <div style={estiloBackdrop}>
          <div style={{ backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #c8c5b8' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e8e6e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fafaf8' }}>
              <div>
                <h2 style={{ fontSize: '18px', color: '#1a1a2e', margin: 0, fontWeight: '600' }}>
                  Estado de Trazados — {modalObrero.nombre} {modalObrero.apellido}
                </h2>
                <p style={{ fontSize: '12px', color: '#777', margin: '2px 0 0' }}>
                  Cargá nuevos trazados, actualizá su estado y adjuntá el enlace al documento.
                </p>
              </div>
              <button
                onClick={() => {
                  setModalObrero(null)
                  setEditandoEnlaceId(null)
                }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}
              >
                <X size={22} />
              </button>
            </div>

            <div style={{ padding: '1.5rem' }}>
              {/* Formulario Nuevo Trazado */}
              <form
                onSubmit={agregarPlancha}
                style={{ marginBottom: '1.5rem', backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', borderRadius: '10px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <p style={{ margin: 0, fontSize: '11px', fontWeight: '700', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Cargar nuevo trazado
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px' }}>
                  <input
                    type="text"
                    required
                    value={nuevaPlancha}
                    onChange={(e) => setNuevaPlancha(e.target.value)}
                    placeholder="Título del trazado..."
                    style={estiloInput}
                  />
                  <select
                    value={nuevoEstadoPlancha}
                    onChange={(e) => setNuevoEstadoPlancha(e.target.value)}
                    aria-label="Estado inicial del trazado"
                    style={{ ...estiloInput, width: 'auto', minWidth: '150px', cursor: 'pointer' }}
                  >
                    <option value="presentada">Para ser leída</option>
                    <option value="bajo_mallete">Bajo Mallete</option>
                    <option value="leida">Leída</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <input
                    type="url"
                    value={nuevoEnlacePlancha}
                    onChange={(e) => setNuevoEnlacePlancha(e.target.value)}
                    placeholder="Enlace al documento (Google Drive / URL — opcional)"
                    style={{ ...estiloInput, flex: '1 1 260px' }}
                  />
                  <button
                    type="submit"
                    disabled={guardandoPlancha}
                    style={{ backgroundColor: '#1a1a2e', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: '8px', cursor: guardandoPlancha ? 'not-allowed' : 'pointer', fontWeight: '600', fontSize: '13px', whiteSpace: 'nowrap' }}
                  >
                    {guardandoPlancha ? 'Guardando...' : 'Cargar trazado'}
                  </button>
                </div>
              </form>

              {/* Lista de Trazados */}
              {(!modalObrero.planchas || modalObrero.planchas.length === 0) ? (
                <p style={{ fontSize: '13px', color: '#888', textAlign: 'center', padding: '1.5rem 0', margin: 0 }}>
                  Todavía no hay trazados registrados para este hermano.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {modalObrero.planchas.map((p) => {
                    const editandoEste = editandoEnlaceId === p.id
                    return (
                      <div key={p.id} style={{ border: '1px solid #e8e6e0', borderRadius: '10px', padding: '12px 14px', backgroundColor: '#fff', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                          <div style={{ flex: '1 1 220px' }}>
                            <span style={{ fontSize: '14px', color: '#1a1a2e', fontWeight: '600', display: 'block' }}>{p.titulo}</span>
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '3px', fontSize: '11px', color: '#777' }}>
                              {p.fecha_lectura ? (
                                <span style={{ color: '#3B6D11', fontWeight: '600' }}>
                                  Leída el {formatearFecha(p.fecha_lectura)}
                                </span>
                              ) : p.fecha_presentacion ? (
                                <span>Cargada el {formatearFecha(p.fecha_presentacion)}</span>
                              ) : null}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <select
                              value={p.estado || 'presentada'}
                              onChange={(e) => cambiarEstadoPlancha(p.id, e.target.value)}
                              aria-label={`Estado de ${p.titulo}`}
                              style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', border: '1px solid #c8c5b8', outline: 'none', cursor: 'pointer', backgroundColor: '#fafaf8', color: '#1a1a2e' }}
                            >
                              <option value="presentada">Para ser leída</option>
                              <option value="bajo_mallete">Bajo Mallete</option>
                              <option value="leida">Leída</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => eliminarPlancha(p)}
                              title="Eliminar trazado"
                              aria-label={`Eliminar ${p.titulo}`}
                              style={{ background: 'none', border: '1px solid #f0dede', color: '#A32D2D', borderRadius: '6px', padding: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Enlace al documento */}
                        {editandoEste ? (
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #f0efe9' }}>
                            <input
                              type="url"
                              value={valorEnlaceEdicion}
                              onChange={(e) => setValorEnlaceEdicion(e.target.value)}
                              placeholder="https://drive.google.com/..."
                              style={{ ...estiloInput, flex: '1 1 220px', padding: '7px 10px', fontSize: '12px' }}
                            />
                            <button
                              type="button"
                              disabled={guardandoEnlace}
                              onClick={() => guardarEnlacePlancha(p.id)}
                              style={{ padding: '7px 12px', borderRadius: '6px', border: 'none', backgroundColor: '#3B6D11', color: '#fff', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                            >
                              {guardandoEnlace ? '...' : 'Guardar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditandoEnlaceId(null)
                                setValorEnlaceEdicion('')
                              }}
                              style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid #c8c5b8', backgroundColor: '#fff', color: '#666', fontSize: '12px', cursor: 'pointer' }}
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '6px', borderTop: '1px solid #f0efe9' }}>
                            {p.url_documento ? (
                              <a
                                href={p.url_documento}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '600', color: '#1a1a2e', textDecoration: 'none', backgroundColor: '#f5f4f0', border: '1px solid #d5d2c8', padding: '4px 10px', borderRadius: '6px' }}
                              >
                                <FileText size={13} color="#CDA434" /> Ver documento <ExternalLink size={12} color="#666" />
                              </a>
                            ) : (
                              <span style={{ fontSize: '11px', color: '#999' }}>Sin enlace de documento adjunto</span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditandoEnlaceId(p.id)
                                setValorEnlaceEdicion(p.url_documento || '')
                              }}
                              style={{ background: 'none', border: 'none', color: '#854F0B', cursor: 'pointer', fontSize: '12px', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: 0 }}
                            >
                              <Link2 size={13} /> {p.url_documento ? 'Editar enlace' : 'Agregar enlace'}
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL NUEVA INSTRUCCIÓN */}
      {modalInstruccion && (
        <div style={estiloBackdrop}>
          <div style={{ backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '450px', border: '1px solid #c8c5b8' }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid #e8e6e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '18px', color: '#1a1a2e', margin: 0, fontWeight: '600' }}>Programar Instrucción</h2>
              <button onClick={() => setModalInstruccion(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}>
                <X size={24} />
              </button>
            </div>
            <form onSubmit={agregarInstruccion} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div>
                <label style={estiloLabel}>Tema / Título</label>
                <input
                  type="text"
                  required
                  value={formInstruccion.titulo}
                  onChange={(e) => setFormInstruccion({ ...formInstruccion, titulo: e.target.value })}
                  style={estiloInput}
                  placeholder="Ej: Simbolismo de las Herramientas"
                />
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ flex: 1 }}>
                  <label style={estiloLabel}>Fecha</label>
                  <input
                    type="date"
                    required
                    value={formInstruccion.fecha}
                    onChange={(e) => setFormInstruccion({ ...formInstruccion, fecha: e.target.value })}
                    style={estiloInput}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={estiloLabel}>Horario</label>
                  <input
                    type="time"
                    required
                    value={formInstruccion.horario}
                    onChange={(e) => setFormInstruccion({ ...formInstruccion, horario: e.target.value })}
                    style={estiloInput}
                  />
                </div>
              </div>
              <div>
                <label style={estiloLabel}>Modalidad</label>
                <select
                  value={formInstruccion.modalidad}
                  onChange={(e) => setFormInstruccion({ ...formInstruccion, modalidad: e.target.value })}
                  style={estiloInput}
                >
                  <option value="presencial">Presencial (Templo)</option>
                  <option value="virtual">Virtual (Zoom/Meet)</option>
                </select>
              </div>
              <div>
                <label style={estiloLabel}>
                  {formInstruccion.modalidad === 'virtual' ? 'Enlace de Reunión' : 'Lugar / Sala'}
                </label>
                <input
                  type="text"
                  value={formInstruccion.ubicacion_o_link}
                  onChange={(e) => setFormInstruccion({ ...formInstruccion, ubicacion_o_link: e.target.value })}
                  style={estiloInput}
                  placeholder={formInstruccion.modalidad === 'virtual' ? 'https://zoom.us/...' : 'Sala de Pasos Perdidos'}
                />
              </div>
              <button
                type="submit"
                disabled={guardandoInstruccion}
                style={{ backgroundColor: '#3B6D11', color: '#fff', border: 'none', padding: '12px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', marginTop: '10px' }}
              >
                {guardandoInstruccion ? 'Guardando...' : 'Programar Clase'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ASISTENCIA */}
      {modalAsistencia && (
        <div style={estiloBackdrop}>
          <div style={{ backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '450px', border: '1px solid #c8c5b8' }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid #e8e6e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fafaf8' }}>
              <h2 style={{ fontSize: '18px', color: '#1a1a2e', margin: 0, fontWeight: '600' }}>Tomar Asistencia</h2>
              <button onClick={() => setModalAsistencia(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}>
                <X size={24} />
              </button>
            </div>
            <div style={{ padding: '1.5rem', maxHeight: '50vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {obreros.map((o) => (
                  <div
                    key={o.id}
                    onClick={() => toggleAsistencia(o.id)}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', border: '1px solid #e8e6e0', borderRadius: '8px', cursor: 'pointer', backgroundColor: estadoAsistencia[o.id] ? '#EAF3DE' : '#FCEBEB' }}
                  >
                    <span style={{ fontSize: '14px', fontWeight: '600' }}>{o.apellido}, {o.nombre}</span>
                    <span style={{ fontSize: '11px', fontWeight: 'bold' }}>{estadoAsistencia[o.id] ? 'PRESENTE' : 'AUSENTE'}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ padding: '1.5rem', borderTop: '1px solid #e8e6e0', textAlign: 'right' }}>
              <button
                onClick={guardarAsistencia}
                disabled={guardandoAsistencia}
                style={{ backgroundColor: '#3B6D11', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}
              >
                {guardandoAsistencia ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TÍTULO Y ACCESO A CARPETA DRIVE */}
      <div style={{ marginBottom: '2rem', borderBottom: '1px solid #e8e6e0', paddingBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: '600', color: '#1a1a2e', margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Users color="#CDA434" size={28} /> {titulo}
          </h1>
          <p style={{ fontSize: '14px', color: '#666', margin: 0 }}>{subtitulo}</p>
        </div>

        {driveClave && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {driveUrl ? (
              <>
                <a
                  href={driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: '#1a1a2e', color: '#CDA434', border: '1px solid #CDA434', padding: '9px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: '600', textDecoration: 'none' }}
                >
                  <FolderOpen size={16} /> Carpeta Drive <ExternalLink size={14} />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setInputDriveUrl(driveUrl)
                    setModalDrive(true)
                  }}
                  title="Cambiar enlace de la carpeta Drive"
                  aria-label="Cambiar enlace de la carpeta Drive"
                  style={{ backgroundColor: '#fff', color: '#666', border: '1px solid #c8c5b8', padding: '9px', borderRadius: '8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                >
                  <Settings size={16} />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setInputDriveUrl('')
                  setModalDrive(true)
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: '#fff', color: '#1a1a2e', border: '1px dashed #c8c5b8', padding: '9px 15px', borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}
              >
                <FolderOpen size={16} color="#CDA434" /> Configurar carpeta Drive
              </button>
            )}
          </div>
        )}
      </div>

      {/* GRILLA OBREROS */}
      {obreros.length === 0 ? (
        <div style={{ backgroundColor: '#fff', border: '1px dashed #c8c5b8', borderRadius: '12px', padding: '2rem', textAlign: 'center', marginBottom: '2.5rem', color: '#888', fontSize: '13px' }}>
          No hay hermanos activos registrados actualmente en esta columna.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '3rem' }}>
          {obreros.map((obrero) => {
            const fechaAntiguedad =
              grado === 2
                ? obrero.fecha_aumento || obrero.fecha_iniciacion || obrero.created_at
                : obrero.fecha_iniciacion || obrero.created_at
            const progreso = calcularProgreso(fechaAntiguedad)
            return (
              <div key={obrero.id} style={{ backgroundColor: '#fff', border: '1px solid #e8e6e0', borderRadius: '12px', overflow: 'hidden' }}>
                <div style={{ padding: '1.5rem', borderBottom: '1px solid #f0efe9' }}>
                  <h3 style={{ margin: '0 0 4px', fontSize: '18px', color: '#1a1a2e', fontWeight: '600' }}>
                    {obrero.apellido}, {obrero.nombre}
                  </h3>
                  <p style={{ fontSize: '12px', color: '#888', margin: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} /> {etiquetaFecha}: {formatearFecha(fechaAntiguedad)}
                  </p>
                </div>
                <div style={{ padding: '1.25rem 1.5rem', backgroundColor: '#fafaf8' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '8px', fontWeight: '600' }}>
                    <span>Progreso Anual</span>
                    <span style={{ color: progreso.cumplido ? '#3B6D11' : '#CDA434' }}>{progreso.meses} MESES</span>
                  </div>
                  <div style={{ width: '100%', backgroundColor: '#e8e6e0', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${progreso.porcentaje}%`, backgroundColor: progreso.cumplido ? '#3B6D11' : '#CDA434', height: '100%' }} />
                  </div>
                </div>
                <div style={{ padding: '1.5rem' }}>
                  <button
                    onClick={() => {
                      setModalObrero(obrero)
                      setEditandoEnlaceId(null)
                    }}
                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #c8c5b8', backgroundColor: '#fff', color: '#1a1a2e', cursor: 'pointer', fontSize: '13px', fontWeight: '600' }}
                  >
                    Estado de Trazados ({obrero.planchas?.length || 0})
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* PLAN DE INSTRUCCIÓN */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '18px', color: '#1a1a2e', fontWeight: '600', margin: 0 }}>Plan de Instrucción</h2>
        <button
          onClick={() => setModalInstruccion(true)}
          style={{ backgroundColor: '#1a1a2e', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
        >
          + Programar Clase
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {instrucciones.map((inst) => (
          <div key={inst.id} style={{ backgroundColor: '#fff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h4 style={{ fontSize: '16px', color: '#1a1a2e', fontWeight: '600', margin: '0 0 6px' }}>{inst.titulo}</h4>
              <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: '#666', flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={14} />
                  {formatearFecha(inst.fecha)} a las {inst.horario} hs
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {inst.modalidad === 'virtual' ? <Video size={14} /> : <MapPin size={14} />}
                  {inst.modalidad === 'virtual' ? 'Virtual' : 'Presencial'} ({inst.ubicacion_o_link || 'Ubicación pendiente'})
                </span>
              </div>
            </div>
            <button
              onClick={() => abrirModalAsistencia(inst)}
              style={{ backgroundColor: '#f5f4f0', color: '#1a1a2e', border: '1px solid #c8c5b8', padding: '8px 16px', borderRadius: '8px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
            >
              Tomar Asistencia
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

const estiloBackdrop = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0,0,0,0.6)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 100,
  padding: '1rem',
}
const estiloInput = {
  width: '100%',
  padding: '10px 12px',
  fontSize: '14px',
  border: '1px solid #c8c5b8',
  borderRadius: '8px',
  color: '#1a1a2e',
  backgroundColor: '#fff',
  outline: 'none',
  boxSizing: 'border-box',
}
const estiloLabel = {
  display: 'block',
  fontSize: '11px',
  color: '#666',
  marginBottom: '4px',
  textTransform: 'uppercase',
  fontWeight: '600',
}

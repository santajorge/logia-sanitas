'use client'

import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import { UserPlus, Eye, Mail, CreditCard, Shield, Activity, Search, Download, KeyRound } from 'lucide-react'

export default function HermanosPage() {
  const [hermanos, setHermanos] = useState([])
  const [rol, setRol] = useState(null)
  const [cargando, setCargando] = useState(true)

  // Filtros y búsqueda
  const [busqueda, setBusqueda] = useState('')
  const [filtroGrado, setFiltroGrado] = useState('todos')
  const [filtroFinanciero, setFiltroFinanciero] = useState('todos')

  useEffect(() => {
    async function cargarDatos() {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const { data: perfil } = await supabase
          .from('hermanos')
          .select('rol_oficial')
          .eq('user_id', user.id)
          .single()
        if (perfil) setRol(perfil.rol_oficial)
      }

      const { data, error } = await supabase
        .from('hermanos')
        .select(`
          id, nombre, apellido, grado, rol_oficial, saldo, activo, estado, exento,
          email, telefono, user_id, tipos_cuota (nombre)
        `)
        .order('apellido')

      if (!error && data) {
        setHermanos(data)
      }
      setCargando(false)
    }

    cargarDatos()
  }, [])

  const veFinanzas = rol === 'Tesorero' || rol === 'Venerable Maestro' || rol === 'Administrador'
  const veContacto = rol === 'Secretario' || rol === 'Venerable Maestro' || rol === 'Administrador'

  const { activosTotales, inactivosTotales, activosSinCuenta, activosFiltrados, inactivosFiltrados } = useMemo(() => {
    const q = busqueda.trim().toLowerCase()

    const coincide = (h) => {
      if (q) {
        const texto = `${h.apellido || ''} ${h.nombre || ''} ${h.email || ''} ${h.rol_oficial || ''}`.toLowerCase()
        if (!texto.includes(q)) return false
      }
      if (filtroGrado !== 'todos' && String(h.grado) !== filtroGrado) {
        return false
      }
      if (veFinanzas && filtroFinanciero !== 'todos') {
        if (filtroFinanciero === 'exento' && !h.exento) return false
        if (filtroFinanciero === 'deuda' && (h.exento || Number(h.saldo) >= 0)) return false
        if (filtroFinanciero === 'aplomo' && (h.exento || Number(h.saldo) < 0)) return false
      }
      return true
    }

    const activosAll = hermanos.filter((h) => h.activo && h.estado === 'activo')
    const inactivosAll = hermanos.filter((h) => !h.activo || h.estado !== 'activo')

    return {
      activosTotales: activosAll.length,
      inactivosTotales: inactivosAll.length,
      activosSinCuenta: activosAll.filter((h) => !h.user_id).length,
      activosFiltrados: activosAll.filter(coincide),
      inactivosFiltrados: inactivosAll.filter(coincide),
    }
  }, [hermanos, busqueda, filtroGrado, filtroFinanciero, veFinanzas])

  const exportarCSV = () => {
    const escapar = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const columnas = ['Apellido', 'Nombre', 'Grado', 'Cargo', 'Estado']
    if (veContacto) columnas.push('Email', 'Telefono', 'Acceso Area Reservada')
    if (veFinanzas) columnas.push('Cuota', 'Saldo', 'Situacion Financiera')

    const filas = [...activosFiltrados, ...inactivosFiltrados].map((h) => {
      const esActivo = h.activo && h.estado === 'activo'
      const estadoFin = !esActivo
        ? h.estado
        : h.exento
          ? 'Exento'
          : Number(h.saldo) >= 0
            ? 'A plomo'
            : 'En deuda'
      const estadoAccesoCsv = !esActivo
        ? h.user_id
          ? 'Bloqueado'
          : 'Sin cuenta'
        : h.user_id
          ? 'Con cuenta'
          : 'Sin cuenta'

      const row = [
        h.apellido,
        h.nombre,
        `${h.grado}°`,
        h.rol_oficial || '',
        esActivo ? 'Activo' : h.estado || 'Inactivo',
      ]
      if (veContacto) row.push(h.email || '', h.telefono || '', estadoAccesoCsv)
      if (veFinanzas) row.push(h.tipos_cuota?.nombre || '', Number(h.saldo) || 0, estadoFin)
      return row.map(escapar).join(',')
    })

    const csv = '\uFEFF' + [columnas.map(escapar).join(','), ...filas].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `cuadro-logico-${new Date().toISOString().split('T')[0]}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  if (cargando) {
    return <p style={{ fontSize: '13px', color: '#888', padding: '2rem' }}>Cargando Cuadro Lógico...</p>
  }

  return (
    <div style={{ maxWidth: '1100px' }}>
      {/* CABECERA */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '600', color: '#1a1a2e', marginBottom: '4px' }}>
            Cuadro Lógico
          </h1>
          <p style={{ fontSize: '14px', color: '#888', margin: 0 }}>
            <span style={{ color: '#3B6D11', fontWeight: '500' }}>{activosTotales} activos</span> · <span style={{ color: '#A32D2D' }}>{inactivosTotales} inactivos</span>
            {veContacto && activosSinCuenta > 0 && (
              <> · <span style={{ color: '#854F0B', fontWeight: '500' }}>{activosSinCuenta} sin cuenta de acceso</span></>
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {(veFinanzas || veContacto) && (
            <>
              <button type="button" onClick={exportarCSV} style={estiloBotonSecundario}>
                <Download size={15} /> Exportar CSV
              </button>
              <Link href="/panel/tesoreria/hermanos/nuevo" style={estiloBotonPrimario}>
                <UserPlus size={16} /> Agregar Hermano
              </Link>
            </>
          )}
        </div>
      </div>

      {/* BARRA DE BÚSQUEDA Y FILTROS */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1rem', marginBottom: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
          <Search size={15} color="#888" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, apellido, cargo o email..."
            aria-label="Buscar hermano en el Cuadro Lógico"
            style={{
              width: '100%',
              padding: '8px 12px 8px 34px',
              fontSize: '13px',
              borderRadius: '8px',
              border: '1px solid #d5d2c8',
              backgroundColor: '#fafaf8',
              color: '#1a1a2e',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            value={filtroGrado}
            onChange={(e) => setFiltroGrado(e.target.value)}
            aria-label="Filtrar por grado"
            style={{ padding: '7px 10px', fontSize: '12px', borderRadius: '8px', border: '1px solid #d5d2c8', backgroundColor: '#fff', color: '#1a1a2e', cursor: 'pointer' }}
          >
            <option value="todos">Todos los grados</option>
            <option value="1">1° — Aprendiz</option>
            <option value="2">2° — Compañero</option>
            <option value="3">3° — Maestro</option>
          </select>

          {veFinanzas && (
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              {[
                { id: 'todos', label: 'Todos' },
                { id: 'deuda', label: 'En deuda' },
                { id: 'aplomo', label: 'A plomo' },
                { id: 'exento', label: 'Exentos' },
              ].map((op) => {
                const activo = filtroFinanciero === op.id
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setFiltroFinanciero(op.id)}
                    style={{
                      padding: '6px 10px',
                      fontSize: '12px',
                      fontWeight: activo ? '600' : '500',
                      borderRadius: '7px',
                      border: '1px solid',
                      borderColor: activo ? '#1a1a2e' : '#d5d2c8',
                      backgroundColor: activo ? '#1a1a2e' : '#fff',
                      color: activo ? '#fff' : '#555',
                      cursor: 'pointer',
                    }}
                  >
                    {op.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ACTIVOS */}
      <div style={estiloSeccion}>
        <p style={estiloTituloSeccion}>
          <Activity size={16} style={{ marginRight: '6px' }} /> Hermanos Activos ({activosFiltrados.length})
        </p>
        <TablaHermanos hermanos={activosFiltrados} veFinanzas={veFinanzas} veContacto={veContacto} />
      </div>

      {/* INACTIVOS */}
      {inactivosFiltrados.length > 0 && (
        <div style={{ ...estiloSeccion, opacity: 0.88 }}>
          <p style={estiloTituloSeccion}>
            <Shield size={16} style={{ marginRight: '6px' }} /> En Sueños / Inactivos / Bajas ({inactivosFiltrados.length})
          </p>
          <TablaHermanos hermanos={inactivosFiltrados} veFinanzas={veFinanzas} veContacto={veContacto} />
        </div>
      )}
    </div>
  )
}

function TablaHermanos({ hermanos, veFinanzas, veContacto }) {
  if (hermanos.length === 0) {
    return <p style={{ fontSize: '13px', color: '#888', padding: '1.25rem', margin: 0 }}>No hay hermanos que coincidan con el filtro aplicado.</p>
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', minWidth: '700px', borderCollapse: 'collapse', fontSize: '13px' }}>
        <thead>
          <tr>
            <th style={estiloTh}>Hermano</th>
            <th style={estiloTh}>Grado</th>

            {veContacto && (
              <th style={estiloTh}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Mail size={14} /> Contacto</div>
              </th>
            )}
            {veContacto && (
              <th style={estiloTh}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><KeyRound size={14} /> Acceso</div>
              </th>
            )}

            {veFinanzas && <th style={estiloTh}>Cuota</th>}
            {veFinanzas && (
              <th style={estiloTh}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><CreditCard size={14} /> Saldo</div>
              </th>
            )}
            {veFinanzas && <th style={estiloTh}>Estado Fin.</th>}

            <th style={{ ...estiloTh, textAlign: 'right' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {hermanos.map((h, i) => (
            <tr key={h.id} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#fafaf8', transition: 'background-color 0.2s' }}>
              <td style={estiloTd}>
                <span style={{ fontWeight: '600', color: '#1a1a2e', fontSize: '14px' }}>{h.apellido}</span>, <span style={{ color: '#1a1a2e', fontWeight: '500' }}>{h.nombre}</span>
                {h.rol_oficial && !['Maestro', 'Compañero', 'Aprendiz'].includes(h.rol_oficial) && (
                  <span style={{ display: 'block', fontSize: '11px', color: '#9c7816', fontWeight: '600', marginTop: '2px' }}>
                    {h.rol_oficial}
                  </span>
                )}
              </td>

              <td style={{ ...estiloTd, color: '#666' }}>{h.grado}°</td>

              {veContacto && (
                <td style={{ ...estiloTd, fontSize: '12px', color: '#666' }}>
                  {h.email || <span style={{ color: '#ccc' }}>Sin correo</span>}<br />
                  {h.telefono || <span style={{ color: '#ccc' }}>Sin teléfono</span>}
                </td>
              )}
              {veContacto && (
                <td style={estiloTd}>
                  <BadgeAcceso hermano={h} />
                </td>
              )}

              {veFinanzas && <td style={{ ...estiloTd, color: '#666' }}>{h.tipos_cuota?.nombre || '—'}</td>}
              {veFinanzas && (
                <td style={estiloTd}>
                  <span style={{ color: h.exento ? '#854F0B' : h.saldo >= 0 ? '#3B6D11' : '#A32D2D', fontWeight: '600' }}>
                    {h.exento ? 'Exento' : formatPesos(h.saldo)}
                  </span>
                </td>
              )}
              {veFinanzas && <td style={estiloTd}><Badge hermano={h} /></td>}

              <td style={{ ...estiloTd, textAlign: 'right' }}>
                <Link href={`/panel/tesoreria/hermanos/${h.id}`} style={estiloBotonAccion}>
                  <Eye size={14} /> Abrir Ficha
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function BadgeAcceso({ hermano }) {
  const esActivo = hermano.activo && hermano.estado === 'activo'
  if (!esActivo) {
    return (
      <span style={{ ...estiloBadge, background: '#F1EFE8', color: '#666', border: '1px solid #e8e6e0' }}>
        {hermano.user_id ? 'Bloqueado' : 'Sin cuenta'}
      </span>
    )
  }
  if (hermano.user_id) {
    return (
      <span style={{ ...estiloBadge, background: '#EAF3DE', color: '#27500A', border: '1px solid #D4EAB6' }}>
        Con cuenta
      </span>
    )
  }
  return (
    <span
      title="Abrí la ficha para crearle la cuenta y enviar el acceso por correo"
      style={{ ...estiloBadge, background: '#FAEEDA', color: '#854F0B', border: '1px solid #F3DDBA' }}
    >
      Sin cuenta
    </span>
  )
}

function Badge({ hermano }) {
  if (!hermano.activo || hermano.estado !== 'activo') {
    const labels = {
      suspendido_201: 'Art. 201',
      en_suenos: 'En sueños',
      renunciado: 'Renuncia',
      baja: 'Baja',
    }
    return (
      <span style={{ ...estiloBadge, background: '#F1EFE8', color: '#666', border: '1px solid #e8e6e0' }}>
        {labels[hermano.estado] || 'Inactivo'}
      </span>
    )
  }
  if (hermano.exento) return <span style={{ ...estiloBadge, background: '#FAEEDA', color: '#854F0B', border: '1px solid #F3DDBA' }}>Exento</span>
  if (hermano.saldo >= 0) return <span style={{ ...estiloBadge, background: '#EAF3DE', color: '#27500A', border: '1px solid #D4EAB6' }}>A plomo</span>

  return <span style={{ ...estiloBadge, background: '#FCEBEB', color: '#A32D2D', border: '1px solid #F8D7D7' }}>En deuda</span>
}

function formatPesos(monto) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(monto)
}

const estiloSeccion = { backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '0', overflow: 'hidden', marginBottom: '1.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.02)' }
const estiloTituloSeccion = { display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: '600', color: '#1a1a2e', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0, padding: '1.25rem', backgroundColor: '#fafaf8', borderBottom: '1px solid #e8e6e0' }
const estiloTh = { textAlign: 'left', padding: '12px 16px', fontWeight: '600', color: '#888', borderBottom: '1px solid #e8e6e0', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }
const estiloTd = { padding: '12px 16px', borderBottom: '1px solid #f0efe9', verticalAlign: 'middle', whiteSpace: 'nowrap' }
const estiloBadge = { display: 'inline-block', fontSize: '11px', padding: '4px 10px', borderRadius: '20px', fontWeight: '600', letterSpacing: '0.02em' }
const estiloBotonPrimario = { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '500', padding: '10px 18px', borderRadius: '8px', border: 'none', backgroundColor: '#1a1a2e', color: '#ffffff', textDecoration: 'none', cursor: 'pointer', transition: 'background-color 0.2s' }
const estiloBotonSecundario = { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '500', padding: '10px 16px', borderRadius: '8px', border: '1px solid #c8c5b8', backgroundColor: '#ffffff', color: '#1a1a2e', cursor: 'pointer' }
const estiloBotonAccion = { display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '500', padding: '6px 12px', borderRadius: '6px', border: '1px solid #c8c5b8', backgroundColor: '#ffffff', color: '#1a1a2e', textDecoration: 'none', transition: 'all 0.2s', cursor: 'pointer' }

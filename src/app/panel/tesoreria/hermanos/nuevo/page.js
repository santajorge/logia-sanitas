'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'

export default function NuevoHermanoPage() {
  const router = useRouter()
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)
  const [tiposCuota, setTiposCuota] = useState([])
  const [esSecretarioOVM, setEsSecretarioOVM] = useState(false)

  // Datos del formulario
  const [form, setForm] = useState({
    nombre: '',
    apellido: '',
    email: '',
    telefono: '',
    grado: '1',
    tipo_cuota_id: '',
    activo: true,
    exento: false,
    exento_hasta: '',
    exento_motivo: '',
    saldo: '0',
    enviar_acceso: true,
  })

  // Al cargar la página, traemos los tipos de cuota disponibles y el rol del usuario
  useEffect(() => {
    async function cargarInicial() {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const { data: perfil } = await supabase
          .from('hermanos')
          .select('rol_oficial')
          .eq('user_id', user.id)
          .single()
        const r = perfil?.rol_oficial?.trim().toLowerCase() || ''
        if (r === 'secretario' || r === 'venerable maestro' || r === 'administrador') {
          setEsSecretarioOVM(true)
        }
      }

      const { data } = await supabase
        .from('tipos_cuota')
        .select('id, nombre')
        .eq('activo', true)
        .order('nombre')
      if (data) {
        setTiposCuota(data)
        // Preseleccionamos el primer tipo por defecto
        if (data.length > 0) {
          setForm(f => ({ ...f, tipo_cuota_id: data[0].id }))
        }
      }
    }
    cargarInicial()
  }, [])

  // Actualiza el campo correspondiente cuando el usuario escribe
  function handleChange(e) {
    const { name, value, type, checked } = e.target
    setForm(f => ({
      ...f,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  // Guarda el hermano en Supabase
  async function handleSubmit(e) {
    e.preventDefault()
    setCargando(true)
    setError(null)

    // Validaciones básicas
    if (!form.nombre.trim() || !form.apellido.trim()) {
      setError('El nombre y apellido son obligatorios.')
      setCargando(false)
      return
    }
    if (!form.tipo_cuota_id) {
      setError('Seleccioná un tipo de cuota.')
      setCargando(false)
      return
    }

    const datos = {
      nombre: form.nombre.trim(),
      apellido: form.apellido.trim(),
      email: form.email.trim() || null,
      telefono: form.telefono.trim() || null,
      grado: parseInt(form.grado),
      tipo_cuota_id: form.tipo_cuota_id,
      activo: form.activo,
      estado: form.activo ? 'activo' : 'baja',
      exento: form.exento,
      exento_hasta: form.exento && form.exento_hasta ? form.exento_hasta : null,
      exento_motivo: form.exento && form.exento_motivo ? form.exento_motivo.trim() : null,
      saldo: parseFloat(form.saldo) || 0,
    }

    const { data: nuevoHermano, error: err } = await supabase
      .from('hermanos')
      .insert(datos)
      .select('id')
      .single()

    if (err) {
      setError('Ocurrió un error al guardar. Intentá de nuevo.')
      console.error(err)
      setCargando(false)
      return
    }

    // Si existe un candidato activo en el tablero con el mismo email, lo archivamos automáticamente como 'iniciado'
    if (nuevoHermano?.id && datos.email) {
      const { data: candCoincidente } = await supabase
        .from('candidatos')
        .select('id, fecha_iniciacion')
        .ilike('email', datos.email)
        .in('estado', ['contacto', 'circulacion', 'aplomacion', 'aprobado'])
        .limit(1)

      if (candCoincidente && candCoincidente.length > 0) {
        const cand = candCoincidente[0]
        await supabase
          .from('candidatos')
          .update({
            estado: 'iniciado',
            hermano_id: nuevoHermano.id,
            fecha_iniciacion: cand.fecha_iniciacion || new Date().toISOString().split('T')[0],
          })
          .eq('id', cand.id)
      }
    }

    // Si es Secretario o VM y marcó enviar acceso, creamos su cuenta Auth y enviamos correo vía Resend
    if (esSecretarioOVM && form.enviar_acceso && datos.activo && datos.email && nuevoHermano?.id) {
      try {
        const resAcceso = await fetch('/api/secretaria/acceso-hermano', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hermano_id: nuevoHermano.id,
            accion: 'habilitar',
          }),
        })
        const dataAcceso = await resAcceso.json()
        if (!resAcceso.ok || !dataAcceso.ok) {
          alert(
            `El hermano fue dado de alta en el Cuadro Lógico, pero no se pudo enviar su acceso automáticamente: ${dataAcceso.error || 'Error desconocido'}. Podés reintentarlo desde su ficha.`
          )
        }
      } catch (errAcceso) {
        console.error('Error al enviar acceso automático:', errAcceso)
        alert(
          'El hermano fue dado de alta en el Cuadro Lógico, pero hubo un error de conexión al enviar su correo de acceso. Podés enviarlo desde su ficha.'
        )
      }
    }

    // Si todo salió bien, volvemos al panel principal
    router.push('/panel/tesoreria/hermanos')
    router.refresh()
  }

  return (
    <div style={{ maxWidth: '600px' }}>

      {/* Encabezado */}
      <Link href="/panel/tesoreria/hermanos" style={{ fontSize: '12px', color: '#666', textDecoration: 'none', marginBottom: '8px', display: 'inline-block' }}>
        ← Volver al Cuadro Lógico
      </Link>

      <h1 style={{ fontSize: '22px', fontWeight: '500', color: '#1a1a2e', marginBottom: '0.25rem' }}>
        Nuevo hermano
      </h1>
      <p style={{ fontSize: '13px', color: '#888', marginBottom: '1.5rem' }}>
        Completá los datos del hermano. El saldo inicial permite cargar su situación actual con el tesoro.
      </p>

      {/* Mensaje de error */}
      {error && (
        <div style={{
          backgroundColor: '#FCEBEB',
          color: '#791F1F',
          padding: '0.75rem 1rem',
          borderRadius: '8px',
          fontSize: '13px',
          marginBottom: '1rem'
        }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>

        {/* SECCIÓN: Datos personales */}
        <Seccion titulo="Datos personales">

          <Fila>
            <Campo label="Nombre *">
              <input
                name="nombre"
                value={form.nombre}
                onChange={handleChange}
                placeholder="Ej: Juan"
                style={estiloInput}
              />
            </Campo>
            <Campo label="Apellido *">
              <input
                name="apellido"
                value={form.apellido}
                onChange={handleChange}
                placeholder="Ej: García"
                style={estiloInput}
              />
            </Campo>
          </Fila>

          <Fila>
            <Campo label="Email">
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="correo@ejemplo.com"
                style={estiloInput}
              />
            </Campo>
            <Campo label="Teléfono">
              <input
                name="telefono"
                value={form.telefono}
                onChange={handleChange}
                placeholder="Ej: 3414000001"
                style={estiloInput}
              />
            </Campo>
          </Fila>

        </Seccion>

        {/* SECCIÓN: Datos masónicos */}
        <Seccion titulo="Datos masónicos">

          <Fila>
            <Campo label="Grado">
              <select name="grado" value={form.grado} onChange={handleChange} style={estiloInput}>
                <option value="1">1° — Aprendiz</option>
                <option value="2">2° — Compañero</option>
                <option value="3">3° — Maestro</option>
              </select>
            </Campo>
            <Campo label="Tipo de cuota *">
              <select name="tipo_cuota_id" value={form.tipo_cuota_id} onChange={handleChange} style={estiloInput}>
                {tiposCuota.map(t => (
                  <option key={t.id} value={t.id}>{t.nombre}</option>
                ))}
              </select>
            </Campo>
          </Fila>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '0.5rem' }}>
            <input
              type="checkbox"
              name="activo"
              id="activo"
              checked={form.activo}
              onChange={handleChange}
              style={{ width: '16px', height: '16px' }}
            />
            <label htmlFor="activo" style={{ fontSize: '13px', color: '#444' }}>
              Hermano activo en el taller
            </label>
          </div>

          {esSecretarioOVM && (
            <div style={{ marginTop: '1rem', padding: '12px', backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', borderRadius: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <input
                  type="checkbox"
                  name="enviar_acceso"
                  id="enviar_acceso"
                  checked={form.enviar_acceso && form.activo && Boolean(form.email.trim())}
                  disabled={!form.activo || !form.email.trim()}
                  onChange={handleChange}
                  style={{ width: '16px', height: '16px', marginTop: '2px' }}
                />
                <label htmlFor="enviar_acceso" style={{ fontSize: '13px', color: '#1a1a2e', lineHeight: '1.4' }}>
                  <strong>Crear cuenta en el Área Reservada y enviar acceso por correo</strong>
                  <span style={{ display: 'block', fontSize: '11px', color: '#666', marginTop: '2px' }}>
                    {!form.activo
                      ? 'Solo disponible para hermanos activos en el Cuadro Lógico.'
                      : !form.email.trim()
                        ? 'Cargá un correo electrónico arriba para habilitar el envío automático del enlace de bienvenida.'
                        : `Se enviará a ${form.email.trim()} un enlace seguro para que el hermano elija su propia contraseña.`}
                  </span>
                </label>
              </div>
            </div>
          )}

        </Seccion>

        {/* SECCIÓN: Estado con el tesoro */}
        <Seccion titulo="Estado con el tesoro">

          <Campo label="Saldo inicial">
            <input
              name="saldo"
              type="number"
              value={form.saldo}
              onChange={handleChange}
              style={estiloInput}
            />
            <p style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>
              Positivo = tiene crédito a favor · Negativo = tiene deuda · 0 = a plomo
            </p>
          </Campo>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '1rem 0 0.5rem' }}>
            <input
              type="checkbox"
              name="exento"
              id="exento"
              checked={form.exento}
              onChange={handleChange}
              style={{ width: '16px', height: '16px' }}
            />
            <label htmlFor="exento" style={{ fontSize: '13px', color: '#444' }}>
              Hermano exento de capita temporalmente
            </label>
          </div>

          {form.exento && (
            <Fila>
              <Campo label="Exento hasta">
                <input
                  name="exento_hasta"
                  type="date"
                  value={form.exento_hasta}
                  onChange={handleChange}
                  style={estiloInput}
                />
              </Campo>
              <Campo label="Motivo de la exención">
                <input
                  name="exento_motivo"
                  value={form.exento_motivo}
                  onChange={handleChange}
                  placeholder="Ej: Situación económica transitoria"
                  style={estiloInput}
                />
              </Campo>
            </Fila>
          )}

        </Seccion>

        {/* Botones */}
        <div style={{ display: 'flex', gap: '8px', marginTop: '1.5rem' }}>
          <button
            type="submit"
            disabled={cargando}
            style={{
              ...estiloBotonPrimario,
              opacity: cargando ? 0.6 : 1,
              cursor: cargando ? 'not-allowed' : 'pointer'
            }}
          >
            {cargando ? 'Guardando...' : 'Guardar hermano'}
          </button>
          <Link href="/panel/tesoreria/hermanos" style={estiloBoton}>
            Cancelar
          </Link>
        </div>

      </form>
    </div>
  )
}

// ─── Componentes auxiliares del formulario ────────────────────

function Seccion({ titulo, children }) {
  return (
    <div style={{
      backgroundColor: '#ffffff',
      border: '0.5px solid #e8e6e0',
      borderRadius: '12px',
      padding: '1.25rem',
      marginBottom: '1rem'
    }}>
      <p style={{ fontSize: '13px', fontWeight: '500', color: '#888', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {titulo}
      </p>
      {children}
    </div>
  )
}

function Fila({ children }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
      {children}
    </div>
  )
}

function Campo({ label, children }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '4px' }}>
        {label}
      </label>
      {children}
    </div>
  )
}

// ─── Estilos ──────────────────────────────────────────────────

const estiloInput = {
  width: '100%',
  padding: '8px 10px',
  fontSize: '13px',
  border: '0.5px solid #c8c5b8',
  borderRadius: '8px',
  backgroundColor: '#fafaf8',
  color: '#1a1a2e',
  boxSizing: 'border-box'
}

const estiloBotonPrimario = {
  fontSize: '13px',
  padding: '8px 20px',
  borderRadius: '8px',
  border: 'none',
  backgroundColor: '#1a1a2e',
  color: '#ffffff',
  textDecoration: 'none',
  cursor: 'pointer'
}

const estiloBoton = {
  fontSize: '13px',
  padding: '8px 20px',
  borderRadius: '8px',
  border: '0.5px solid #c8c5b8',
  backgroundColor: 'transparent',
  color: '#1a1a2e',
  textDecoration: 'none',
  cursor: 'pointer',
  display: 'inline-block'
}
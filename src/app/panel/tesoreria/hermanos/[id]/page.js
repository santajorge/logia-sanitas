'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import {
  Mail,
  Phone,
  Edit,
  CreditCard,
  ShieldAlert,
  ArrowLeft,
  PlusCircle,
  Receipt,
  Trash2,
  RotateCcw,
  BookOpen,
  X,
  KeyRound,
  Send,
  Lock,
  Unlock
} from 'lucide-react'

const CONCEPTOS_CARGO = [
  'Pasaporte masónico',
  'Ágape / Cena',
  'Tarjeta para evento',
  'Saco especial',
  'Medalla del taller',
  'Afiliación al taller',
  'Otro concepto'
]

const OPCIONES_BAJA = [
  {
    key: 'renunciado',
    label: 'Renuncia / Plancha de Quite',
    estado: 'renunciado',
    tipo_registro: 'Hermano Renunciado / En Sueños'
  },
  {
    key: 'en_suenos',
    label: 'Pase a Sueños (Retiro temporal)',
    estado: 'en_suenos',
    tipo_registro: 'Hermano Renunciado / En Sueños'
  },
  {
    key: 'baja',
    label: 'Baja Administrativa',
    estado: 'baja',
    tipo_registro: 'Hermano Baja Administrativa'
  },
  {
    key: 'suspendido_201',
    label: 'Suspensión Art. 201',
    estado: 'suspendido_201',
    tipo_registro: 'Hermano Sancionado'
  },
  {
    key: 'radiacion',
    label: 'Radiación / Expulsión',
    estado: 'baja',
    tipo_registro: 'Hermano Radiado'
  }
]

const ROLES_OFICIALES = [
  'Administrador',
  'Venerable Maestro',
  '1er Vigilante',
  '2do Vigilante',
  'Secretario',
  'Tesorero',
  'Hospitalario',
  'Maestro',
  'Compañero',
  'Aprendiz'
]

const ETIQUETAS_ESTADO = {
  activo: 'Activo',
  renunciado: 'Renuncia',
  en_suenos: 'En sueños',
  suspendido_201: 'Suspensión Art. 201',
  baja: 'Baja'
}

export default function SuperDetalleHermano() {
  const params = useParams()
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id
  const router = useRouter()
  
  const [usuarioActual, setUsuarioActual] = useState(null)
  const [hermano, setHermano] = useState(null)
  const [pagos, setPagos] = useState([])
  const [movimientos, setMovimientos] = useState([])
  const [filtroHistorial, setFiltroHistorial] = useState('todos') // 'todos', 'pagos', 'cargos'
  const [cargando, setCargando] = useState(true)

  // Estados de Contacto
  const [editandoContacto, setEditandoContacto] = useState(false)
  const [formContacto, setFormContacto] = useState({ email: '', telefono: '' })
  const [guardandoContacto, setGuardandoContacto] = useState(false)

  // Modal de Baja / Libro Negro
  const [mostrarModalBaja, setMostrarModalBaja] = useState(false)
  const [soloRegistroHistorico, setSoloRegistroHistorico] = useState(false)
  const [guardandoBaja, setGuardandoBaja] = useState(false)
  const [reactivando, setReactivando] = useState(false)
  const [tieneRegistroHistorico, setTieneRegistroHistorico] = useState(false)
  const [expedienteAdmision, setExpedienteAdmision] = useState(null)
  const [aplomadoresExpediente, setAplomadoresExpediente] = useState([])
  const [tiposCuota, setTiposCuota] = useState([])
  const [editandoAdmin, setEditandoAdmin] = useState(false)
  const [guardandoAdmin, setGuardandoAdmin] = useState(false)
  const [formAdmin, setFormAdmin] = useState({
    grado: '1',
    rol_oficial: 'Aprendiz',
    tipo_cuota_id: '',
    exento: false,
    exento_hasta: '',
    exento_motivo: ''
  })
  const [formBaja, setFormBaja] = useState({
    opcionKey: 'renunciado',
    fecha_resolucion: new Date().toISOString().split('T')[0],
    acta_nro: '',
    motivo: ''
  })

  // Modal de Anulación de Cápita / Cargo Extraordinario
  const [movimientoAAnular, setMovimientoAAnular] = useState(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [anulandoMovimiento, setAnulandoMovimiento] = useState(false)

  // Gestión de Acceso al Área Reservada (Supabase Auth + Resend)
  const [estadoAcceso, setEstadoAcceso] = useState(null)
  const [procesandoAcceso, setProcesandoAcceso] = useState(false)

  // Modal de Cargo / Débito Extraordinario
  const [mostrarModalCargo, setMostrarModalCargo] = useState(false)
  const [guardandoCargo, setGuardandoCargo] = useState(false)
  const [formCargo, setFormCargo] = useState({
    concepto: 'Pasaporte masónico',
    otroConcepto: '',
    monto: '',
    fecha: new Date().toISOString().split('T')[0],
    notas: '',
    registrado_por: 'Tesorero'
  })

  const cargarMovimientos = useCallback(async (hermanoId) => {
    try {
      const res = await fetch(`/api/tesoreria/cargo?hermano_id=${hermanoId}`)
      const data = await res.json()
      if (data.ok) {
        setMovimientos(data.movimientos || [])
      }
    } catch (e) {
      console.error('Error al cargar movimientos de auditoría:', e)
    }
  }, [])

  const cargarEstadoAcceso = useCallback(async (hermanoId) => {
    try {
      const res = await fetch(`/api/secretaria/acceso-hermano?hermano_id=${hermanoId}`)
      const data = await res.json()
      if (res.ok && data.ok) {
        setEstadoAcceso(data)
      }
    } catch (e) {
      console.error('Error al consultar estado de acceso:', e)
    }
  }, [])

  useEffect(() => {
    async function cargarFicha() {
      if (!id) return

      const { data: { session } } = await supabase.auth.getSession()
      let rolPerfil = ''
      if (session?.user) {
        const { data: userProfile } = await supabase
          .from('hermanos')
          .select('rol_oficial, nombre, apellido')
          .eq('user_id', session.user.id)
          .single()
        setUsuarioActual(userProfile)
        rolPerfil = userProfile?.rol_oficial?.trim().toLowerCase() || ''
        if (userProfile?.nombre) {
          setFormCargo(fc => ({ ...fc, registrado_por: `${userProfile.nombre} ${userProfile.apellido || ''}`.trim() }))
        }
      }

      const { data: datosHermano } = await supabase
        .from('hermanos')
        .select('*, tipos_cuota(nombre)')
        .eq('id', id)
        .single()
      
      setHermano(datosHermano)
      if (datosHermano) {
        setFormContacto({ email: datosHermano.email || '', telefono: datosHermano.telefono || '' })
        setFormAdmin({
          grado: String(datosHermano.grado || 1),
          rol_oficial: datosHermano.rol_oficial || 'Aprendiz',
          tipo_cuota_id: datosHermano.tipo_cuota_id || '',
          exento: Boolean(datosHermano.exento),
          exento_hasta: datosHermano.exento_hasta || '',
          exento_motivo: datosHermano.exento_motivo || ''
        })
      }

      const { data: tiposData } = await supabase
        .from('tipos_cuota')
        .select('id, nombre')
        .eq('activo', true)
        .order('nombre')
      setTiposCuota(tiposData || [])

      const { data: historialPagos } = await supabase
        .from('pagos')
        .select('id, fecha, monto, notas, registrado_por')
        .eq('hermano_id', id)
        .order('fecha', { ascending: false })
        .limit(20)
      setPagos(historialPagos || [])

      const { data: registrosLibro } = await supabase
        .from('libro_negro')
        .select('id')
        .eq('hermano_id', id)
        .limit(1)
      setTieneRegistroHistorico((registrosLibro?.length || 0) > 0)

      // Buscar si existe un expediente de admisión vinculado a este hermano
      const { data: expData } = await supabase
        .from('candidatos')
        .select('id, boletin_nro, fecha_boletin, fecha_iniciacion, aplomador_1_id, estado_aplomo_1, aplomador_2_id, estado_aplomo_2, aplomador_3_id, estado_aplomo_3, aplomador_4_id, estado_aplomo_4')
        .eq('hermano_id', id)
        .limit(1)

      if (expData && expData.length > 0) {
        const exp = expData[0]
        setExpedienteAdmision(exp)
        const idsAplomadores = [exp.aplomador_1_id, exp.aplomador_2_id, exp.aplomador_3_id, exp.aplomador_4_id].filter(Boolean)
        if (idsAplomadores.length > 0) {
          const { data: aploms } = await supabase
            .from('hermanos')
            .select('id, nombre, apellido')
            .in('id', idsAplomadores)
          const mapa = {}
          ;(aploms || []).forEach((a) => {
            mapa[a.id] = `${a.apellido}, ${a.nombre}`
          })
          const lista = [1, 2, 3, 4]
            .map((n) => ({
              num: n,
              nombre: exp[`aplomador_${n}_id`] ? mapa[exp[`aplomador_${n}_id`]] || 'Hermano registrado' : null,
              dictamen: exp[`estado_aplomo_${n}`]
            }))
            .filter((item) => item.nombre)
          setAplomadoresExpediente(lista)
        }
      }

      await cargarMovimientos(id)
      if (rolPerfil === 'secretario' || rolPerfil === 'venerable maestro' || rolPerfil === 'administrador') {
        await cargarEstadoAcceso(id)
      }
      
      setCargando(false)
    }

    cargarFicha()
  }, [id, cargarMovimientos, cargarEstadoAcceso])

  const handleGuardarContacto = async () => {
    setGuardandoContacto(true)
    const { error } = await supabase
      .from('hermanos')
      .update({ email: formContacto.email.trim(), telefono: formContacto.telefono.trim() })
      .eq('id', id)

    if (!error) {
      setHermano(prev => ({ ...prev, email: formContacto.email.trim(), telefono: formContacto.telefono.trim() }))
      setEditandoContacto(false)
    }
    setGuardandoContacto(false)
  }

  const handleGuardarAdmin = async (e) => {
    e.preventDefault()
    setGuardandoAdmin(true)

    const payload = {}
    if (esSecretarioOVM) {
      payload.grado = parseInt(formAdmin.grado)
      payload.rol_oficial = formAdmin.rol_oficial || null
    }
    if (esTesorero || esVenerable) {
      payload.tipo_cuota_id = formAdmin.tipo_cuota_id || null
      payload.exento = Boolean(formAdmin.exento)
      payload.exento_hasta = formAdmin.exento && formAdmin.exento_hasta ? formAdmin.exento_hasta : null
      payload.exento_motivo = formAdmin.exento && formAdmin.exento_motivo.trim() ? formAdmin.exento_motivo.trim() : null
    }

    const { error } = await supabase
      .from('hermanos')
      .update(payload)
      .eq('id', id)

    if (!error) {
      const cuotaNombre = tiposCuota.find((t) => t.id === payload.tipo_cuota_id)?.nombre
      setHermano((prev) => ({
        ...prev,
        ...payload,
        tipos_cuota: cuotaNombre ? { nombre: cuotaNombre } : prev.tipos_cuota
      }))
      setEditandoAdmin(false)
    } else {
      console.error('Error al actualizar datos administrativos:', error)
      alert(`No se pudieron guardar los cambios: ${error.message}`)
    }
    setGuardandoAdmin(false)
  }

  const handleActualizarCampo = async (campo, valor) => {
    const { error } = await supabase
      .from('hermanos')
      .update({ [campo]: valor || null })
      .eq('id', id)

    if (!error) {
      setHermano(prev => ({ ...prev, [campo]: valor }))
    } else {
      console.error(`Error al guardar ${campo}:`, error)
      alert("Hubo un error al guardar.")
    }
  }

  // Modal de Baja / Regularización al Registro Histórico
  const abrirModalBaja = (soloHistorial = false) => {
    const defaultKey =
      OPCIONES_BAJA.find(o => o.estado === hermano?.estado)?.key || 'renunciado'
    setSoloRegistroHistorico(soloHistorial)
    setFormBaja({
      opcionKey: soloHistorial ? defaultKey : 'renunciado',
      fecha_resolucion: hermano?.estado_desde || new Date().toISOString().split('T')[0],
      acta_nro: '',
      motivo: soloHistorial ? (hermano?.estado_motivo || '') : ''
    })
    setMostrarModalBaja(true)
  }

  const handleConfirmarBaja = async (e) => {
    e.preventDefault()
    setGuardandoBaja(true)

    const opcion = OPCIONES_BAJA.find(o => o.key === formBaja.opcionKey) || OPCIONES_BAJA[0]
    const fechaResolucion = formBaja.fecha_resolucion || new Date().toISOString().split('T')[0]
    const motivoLimpio = formBaja.motivo.trim()

    const estadoPrevio = {
      activo: hermano.activo,
      estado: hermano.estado,
      estado_desde: hermano.estado_desde || null,
      estado_motivo: hermano.estado_motivo || null
    }

    let hermanoActualizado = false

    try {
      if (!soloRegistroHistorico) {
        const { error: errorHermano } = await supabase
          .from('hermanos')
          .update({
            activo: false,
            estado: opcion.estado,
            estado_desde: fechaResolucion,
            estado_motivo: motivoLimpio
          })
          .eq('id', id)

        if (errorHermano) throw errorHermano
        hermanoActualizado = true
      }

      const { error: errorLibro } = await supabase
        .from('libro_negro')
        .insert({
          tipo_registro: opcion.tipo_registro,
          hermano_id: id,
          fecha_resolucion: fechaResolucion,
          acta_nro: formBaja.acta_nro.trim() || null,
          motivo: `${opcion.label} — Q.·.H.·. ${hermano.nombre} ${hermano.apellido}.\n${motivoLimpio}`
        })

      if (errorLibro) throw errorLibro

      let notaAcceso = ''
      if (!soloRegistroHistorico && hermano.user_id) {
        try {
          const resRev = await fetch('/api/secretaria/acceso-hermano', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              hermano_id: id,
              accion: 'revocar',
              motivo: opcion.label
            })
          })
          const dataRev = await resRev.json()
          if (resRev.ok && dataRev.ok) {
            notaAcceso = ' Su acceso al Área Reservada fue revocado automáticamente.'
          } else {
            notaAcceso = ` Advertencia: no se pudo revocar su cuenta en Auth (${dataRev.error || 'error'}).`
          }
        } catch (errRev) {
          console.error('Error al revocar acceso en baja:', errRev)
          notaAcceso = ' Advertencia: no se pudo revocar su cuenta en Auth automáticamente.'
        }
      }

      setHermano(prev => ({
        ...prev,
        activo: false,
        estado: soloRegistroHistorico ? prev.estado : opcion.estado,
        estado_desde: soloRegistroHistorico ? prev.estado_desde : fechaResolucion,
        estado_motivo: soloRegistroHistorico ? prev.estado_motivo : motivoLimpio
      }))
      setTieneRegistroHistorico(true)
      setMostrarModalBaja(false)

      if (soloRegistroHistorico) {
        alert('Resolución asentada correctamente en el Registro Histórico.')
      } else {
        alert(`Baja procesada y asentada en el Registro Histórico correctamente.${notaAcceso}`)
        router.push('/panel/tesoreria/hermanos')
        router.refresh()
      }
    } catch (error) {
      console.error('Error al procesar la baja / registro histórico:', error)
      // Rollback si se alcanzó a actualizar 'hermanos' pero falló 'libro_negro'
      if (hermanoActualizado) {
        await supabase.from('hermanos').update(estadoPrevio).eq('id', id)
      }
      alert(`Error al procesar la resolución: ${error.message || 'Verificá los datos e intentá nuevamente.'}`)
    } finally {
      setGuardandoBaja(false)
    }
  }

  // Reactivar Hermano al Cuadro Lógico activo
  const handleReactivarHermano = async () => {
    const confirmar = window.confirm(
      `¿Confirmás reincorporar a ${hermano.nombre} ${hermano.apellido} al Cuadro Lógico activo? Volverá a incluirse en los devengamientos mensuales de cápita.`
    )
    if (!confirmar) return

    setReactivando(true)
    try {
      const { error } = await supabase
        .from('hermanos')
        .update({
          activo: true,
          estado: 'activo',
          estado_desde: null,
          estado_motivo: null
        })
        .eq('id', id)

      if (error) throw error

      let notaAcceso = ''
      if (hermano.user_id) {
        try {
          const resReh = await fetch('/api/secretaria/acceso-hermano', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hermano_id: id, accion: 'rehabilitar' })
          })
          const dataReh = await resReh.json()
          if (resReh.ok && dataReh.ok) {
            notaAcceso = ' Su acceso al Área Reservada fue rehabilitado automáticamente.'
          }
        } catch (errReh) {
          console.error('Error al rehabilitar acceso:', errReh)
        }
        await cargarEstadoAcceso(id)
      }

      setHermano(prev => ({
        ...prev,
        activo: true,
        estado: 'activo',
        estado_desde: null,
        estado_motivo: null
      }))
      alert(`Hermano reincorporado al Cuadro Lógico activo.${notaAcceso}`)
      router.refresh()
    } catch (error) {
      console.error('Error al reactivar hermano:', error)
      alert('No se pudo reactivar al hermano.')
    } finally {
      setReactivando(false)
    }
  }

  // Gestión manual de cuenta en el Área Reservada (Crear, Reenviar, Revocar, Rehabilitar)
  const handleAccionAcceso = async (accion) => {
    const confirmaciones = {
      habilitar: `¿Crear cuenta en el Área Reservada para ${hermano.nombre} ${hermano.apellido} y enviarle el enlace de acceso a ${hermano.email}?`,
      reenviar: `¿Enviar un nuevo enlace para configurar contraseña a ${hermano.email}?`,
      revocar: `¿Revocar inmediatamente el acceso de ${hermano.nombre} ${hermano.apellido} al Área Reservada? No podrá volver a iniciar sesión hasta que lo rehabilites.`,
      rehabilitar: `¿Rehabilitar el acceso de ${hermano.nombre} ${hermano.apellido} al Área Reservada?`
    }
    if (!window.confirm(confirmaciones[accion] || '¿Confirmás esta acción?')) return

    setProcesandoAcceso(true)
    try {
      const res = await fetch('/api/secretaria/acceso-hermano', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hermano_id: id, accion })
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        alert(`No se pudo completar la operación: ${data.error || 'Error desconocido'}`)
        return
      }
      if (data.userId) {
        setHermano((prev) => ({ ...prev, user_id: data.userId }))
      }
      await cargarEstadoAcceso(id)
      alert(data.mensaje || 'Operación completada correctamente.')
    } catch (err) {
      console.error('Error al gestionar acceso:', err)
      alert('Error de conexión al gestionar el acceso.')
    } finally {
      setProcesandoAcceso(false)
    }
  }

  // Anular Cápita Devengada o Cargo Extraordinario
  const handleConfirmarAnulacionMovimiento = async (e) => {
    e.preventDefault()
    if (!movimientoAAnular) return
    setAnulandoMovimiento(true)

    try {
      const responsable = usuarioActual?.nombre
        ? `${usuarioActual.nombre} ${usuarioActual.apellido || ''}`.trim()
        : 'Tesorero'

      const res = await fetch('/api/tesoreria/cargo', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movimiento_id: movimientoAAnular.id,
          motivo: motivoAnulacion.trim(),
          anulado_por: responsable
        })
      })

      const data = await res.json()
      if (!res.ok || !data.ok) {
        alert(`No se pudo anular el movimiento: ${data.error || 'Error desconocido'}`)
        return
      }

      setHermano(prev => ({ ...prev, saldo: data.nuevoSaldo }))
      setMovimientoAAnular(null)
      setMotivoAnulacion('')
      await cargarMovimientos(id)
      alert(data.mensaje || 'Movimiento anulado y saldo restituido correctamente.')
    } catch (err) {
      console.error('Error al anular cargo/cápita:', err)
      alert('Error de conexión al anular el movimiento.')
    } finally {
      setAnulandoMovimiento(false)
    }
  }

  // Registrar Cargo Extraordinario (Pasaporte, Ágape, Medalla, etc.)
  const handleGuardarCargo = async (e) => {
    e.preventDefault()
    setGuardandoCargo(true)

    const conceptoFinal = formCargo.concepto === 'Otro concepto' 
      ? formCargo.otroConcepto.trim() 
      : formCargo.concepto

    if (!conceptoFinal || !formCargo.monto || parseFloat(formCargo.monto) <= 0) {
      alert('Por favor completá el concepto y un monto válido.')
      setGuardandoCargo(false)
      return
    }

    try {
      const res = await fetch('/api/tesoreria/cargo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hermano_id: id,
          concepto: conceptoFinal,
          monto: parseFloat(formCargo.monto),
          fecha: formCargo.fecha,
          notas: formCargo.notas.trim(),
          registrado_por: formCargo.registrado_por.trim() || 'Tesorero'
        })
      })

      const data = await res.json()
      if (data.ok) {
        setHermano(prev => ({ ...prev, saldo: data.nuevoSaldo }))
        setMostrarModalCargo(false)
        setFormCargo({
          concepto: 'Pasaporte masónico',
          otroConcepto: '',
          monto: '',
          fecha: new Date().toISOString().split('T')[0],
          notas: '',
          registrado_por: formCargo.registrado_por
        })
        await cargarMovimientos(id)
        alert('Cargo extraordinario aplicado correctamente a la cuenta.')
      } else {
        alert(`Error al registrar el cargo: ${data.error}`)
      }
    } catch (err) {
      console.error(err)
      alert('Error de conexión al registrar el cargo.')
    } finally {
      setGuardandoCargo(false)
    }
  }

  // Anular Pago
  const handleAnularPago = async (pagoId, monto) => {
    const confirmar = window.confirm(`¿Estás seguro de que querés anular este pago por $${Number(monto).toLocaleString('es-AR')}? Se restará dicho monto del saldo del hermano.`)
    if (!confirmar) return

    try {
      // 1. Borrar el pago de la tabla 'pagos'
      const { error: errorPago } = await supabase
        .from('pagos')
        .delete()
        .eq('id', pagoId)

      if (errorPago) throw errorPago

      // 2. Descontar el saldo del hermano
      const nuevoSaldo = Number(hermano.saldo) - Number(monto)
      const { error: errUpdate } = await supabase
        .from('hermanos')
        .update({ saldo: nuevoSaldo })
        .eq('id', id)

      if (errUpdate) throw errUpdate

      // 3. Asentar en auditoría
      await supabase.from('auditoria').insert({
        accion: 'pago_anulado',
        hermano_id: id,
        monto: Number(monto),
        detalle: `Pago de $${Number(monto).toLocaleString('es-AR')} anulado por ${usuarioActual?.nombre || 'Tesorero'}. Saldo nuevo: $${nuevoSaldo}.`,
        usuario: usuarioActual?.nombre ? `${usuarioActual.nombre} ${usuarioActual.apellido || ''}` : 'Tesorero'
      })

      setHermano(prev => ({ ...prev, saldo: nuevoSaldo }))
      setPagos(prev => prev.filter(p => p.id !== pagoId))
      await cargarMovimientos(id)
      alert('Pago anulado y saldo ajustado correctamente.')

    } catch (error) {
      console.error('Error al anular el pago:', error)
      alert('Hubo un error al anular el pago.')
    }
  }

  if (cargando) return <p style={{ padding: '2rem', color: '#888' }}>Cargando Ficha del Hermano...</p>
  if (!hermano) return <p style={{ padding: '2rem', color: '#A32D2D' }}>Hermano no encontrado.</p>

  const rol = usuarioActual?.rol_oficial?.trim().toLowerCase() || ''
  const esTesorero = rol === 'tesorero'
  const esVenerable = rol === 'venerable maestro' || rol === 'administrador'
  const esSecretarioOVM = rol === 'secretario' || esVenerable
  const puedeCargarPagos = esTesorero || esSecretarioOVM
  const puedeAnularFinanzas = esTesorero || esVenerable

  const gradoTexto = Number(hermano.grado) === 3 ? 'Maestro' : Number(hermano.grado) === 2 ? 'Compañero' : 'Aprendiz'
  const formatPesos = (val) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(val)

  return (
    <div style={{ maxWidth: '850px', position: 'relative' }}>
      
      {/* MODAL DE CARGO EXTRAORDINARIO (Pasaporte, Ágape, Medalla, etc.) */}
      {mostrarModalCargo && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 110, padding: '1rem' }}>
          <div style={{ backgroundColor: '#fff', padding: '1.75rem', borderRadius: '12px', width: '100%', maxWidth: '520px', boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #f0efe9', paddingBottom: '10px' }}>
              <h2 style={{ fontSize: '17px', color: '#1a1a2e', display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontWeight: '600' }}>
                <Receipt size={20} color="#CDA434" /> Asignar Cargo / Débito Extraordinario
              </h2>
              <button onClick={() => setMostrarModalCargo(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}>
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '13px', color: '#666', marginBottom: '1.25rem' }}>
              Este cargo se descontará del saldo de <strong>{hermano.nombre} {hermano.apellido}</strong> (generando la deuda a cobrar) y quedará registrado en su legajo.
            </p>

            <form onSubmit={handleGuardarCargo}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={estiloLabelModal}>Concepto del Cargo *</label>
                <select 
                  value={formCargo.concepto} 
                  onChange={e => setFormCargo({ ...formCargo, concepto: e.target.value })} 
                  style={estiloInputModal}
                  required
                >
                  {CONCEPTOS_CARGO.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {formCargo.concepto === 'Otro concepto' && (
                  <input
                    type="text"
                    placeholder="Especificar nombre del concepto..."
                    value={formCargo.otroConcepto}
                    onChange={e => setFormCargo({ ...formCargo, otroConcepto: e.target.value })}
                    style={{ ...estiloInputModal, marginTop: '6px' }}
                    required
                  />
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '1rem' }}>
                <div>
                  <label style={estiloLabelModal}>Monto a cobrar ($) *</label>
                  <input 
                    type="number" 
                    step="any"
                    min="0"
                    placeholder="Ej: 15000" 
                    value={formCargo.monto} 
                    onChange={e => setFormCargo({ ...formCargo, monto: e.target.value })} 
                    style={estiloInputModal} 
                    required 
                  />
                </div>
                <div>
                  <label style={estiloLabelModal}>Fecha *</label>
                  <input 
                    type="date" 
                    value={formCargo.fecha} 
                    onChange={e => setFormCargo({ ...formCargo, fecha: e.target.value })} 
                    style={estiloInputModal} 
                    required 
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={estiloLabelModal}>Registrado por</label>
                <input 
                  type="text" 
                  value={formCargo.registrado_por} 
                  onChange={e => setFormCargo({ ...formCargo, registrado_por: e.target.value })} 
                  style={estiloInputModal} 
                  required 
                />
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={estiloLabelModal}>Observaciones / Detalle</label>
                <textarea 
                  value={formCargo.notas} 
                  onChange={e => setFormCargo({ ...formCargo, notas: e.target.value })} 
                  placeholder="Ej: Pasaporte para viaje al Oriente de Córdoba / Talle L..." 
                  style={{ ...estiloInputModal, minHeight: '65px', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setMostrarModalCargo(false)} style={{ padding: '9px 16px', borderRadius: '7px', border: '1px solid #c8c5b8', backgroundColor: '#fff', color: '#666', fontWeight: '500', cursor: 'pointer' }}>
                  Cancelar
                </button>
                <button type="submit" disabled={guardandoCargo} style={{ padding: '9px 18px', borderRadius: '7px', border: 'none', backgroundColor: '#1a1a2e', color: '#CDA434', fontWeight: '600', cursor: guardandoCargo ? 'not-allowed' : 'pointer', opacity: guardandoCargo ? 0.7 : 1 }}>
                  {guardandoCargo ? 'Asentando...' : 'Confirmar e Imputar Cargo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE ANULACIÓN DE CÁPITA / CARGO EXTRAORDINARIO */}
      {movimientoAAnular && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '1rem' }}>
          <div style={{ backgroundColor: '#fff', padding: '1.75rem', borderRadius: '12px', width: '100%', maxWidth: '480px', boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #f0efe9', paddingBottom: '10px' }}>
              <h2 style={{ fontSize: '17px', color: '#A32D2D', display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontWeight: '600' }}>
                <Trash2 size={18} /> Anular {movimientoAAnular.accion === 'devengamiento_cuota' ? 'Cápita Devengada' : 'Cargo Extraordinario'}
              </h2>
              <button onClick={() => { setMovimientoAAnular(null); setMotivoAnulacion('') }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', borderRadius: '8px', padding: '12px', marginBottom: '1rem', fontSize: '13px', color: '#1a1a2e' }}>
              <p style={{ margin: '0 0 6px', fontWeight: '600', color: '#A32D2D' }}>
                Monto a restituir: +{formatPesos(movimientoAAnular.monto || 0)}
              </p>
              <p style={{ margin: 0, fontSize: '12px', color: '#555', lineHeight: '1.5' }}>
                {movimientoAAnular.detalle}
              </p>
            </div>

            <p style={{ fontSize: '12px', color: '#666', marginBottom: '1rem', lineHeight: '1.5' }}>
              Esta acción eliminará el débito erróneo, sumará <strong>{formatPesos(movimientoAAnular.monto || 0)}</strong> al saldo de <strong>{hermano.nombre} {hermano.apellido}</strong> y dejará constancia en la auditoría.
            </p>

            <form onSubmit={handleConfirmarAnulacionMovimiento}>
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={estiloLabelModal}>Motivo de la anulación (Opcional)</label>
                <input
                  type="text"
                  value={motivoAnulacion}
                  onChange={e => setMotivoAnulacion(e.target.value)}
                  placeholder="Ej: Cargado por error / Hermano dado de baja / Duplicado"
                  style={estiloInputModal}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => { setMovimientoAAnular(null); setMotivoAnulacion('') }}
                  disabled={anulandoMovimiento}
                  style={{ padding: '9px 16px', borderRadius: '7px', border: '1px solid #c8c5b8', backgroundColor: '#fff', color: '#666', fontWeight: '500', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={anulandoMovimiento}
                  style={{ padding: '9px 18px', borderRadius: '7px', border: 'none', backgroundColor: '#A32D2D', color: '#fff', fontWeight: '600', cursor: anulandoMovimiento ? 'not-allowed' : 'pointer', opacity: anulandoMovimiento ? 0.7 : 1 }}
                >
                  {anulandoMovimiento ? 'Anulando...' : 'Confirmar Anulación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE BAJA / REGISTRO HISTÓRICO */}
      {mostrarModalBaja && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
          <div style={{ backgroundColor: '#fff', padding: '2rem', borderRadius: '12px', width: '90%', maxWidth: '500px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            <h2 style={{ fontSize: '18px', color: '#A32D2D', display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 1rem' }}>
              <ShieldAlert size={20} /> {soloRegistroHistorico ? 'Asentar en Registro Histórico' : 'Registrar Baja / Cambio de Estado'}
            </h2>
            <p style={{ fontSize: '13px', color: '#666', marginBottom: '1.5rem' }}>
              {soloRegistroHistorico ? (
                <>Estás por dejar constancia de la situación de <strong>{hermano.nombre} {hermano.apellido}</strong> en el <strong>Registro Histórico</strong>.</>
              ) : (
                <>Estás por cambiar el estado de <strong>{hermano.nombre} {hermano.apellido}</strong> a inactivo (no se le volverán a devengar cápitas, se revocará automáticamente su acceso al Área Reservada) y asentar la resolución en el <strong>Registro Histórico</strong>.</>
              )}
            </p>

            <form onSubmit={handleConfirmarBaja}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={estiloLabelModal}>Tipo de Resolución *</label>
                <select 
                  value={formBaja.opcionKey} 
                  onChange={e => setFormBaja({...formBaja, opcionKey: e.target.value})} 
                  style={estiloInputModal}
                  required
                >
                  {OPCIONES_BAJA.map(op => (
                    <option key={op.key} value={op.key}>{op.label}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '1rem' }}>
                <div>
                  <label style={estiloLabelModal}>Fecha de Resolución *</label>
                  <input
                    type="date"
                    value={formBaja.fecha_resolucion}
                    onChange={e => setFormBaja({...formBaja, fecha_resolucion: e.target.value})}
                    style={estiloInputModal}
                    required
                  />
                </div>
                <div>
                  <label style={estiloLabelModal}>Número de Acta (Opcional)</label>
                  <input
                    type="text"
                    value={formBaja.acta_nro}
                    onChange={e => setFormBaja({...formBaja, acta_nro: e.target.value})}
                    placeholder="Ej: 145"
                    style={estiloInputModal}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={estiloLabelModal}>Fundamentos / Observaciones *</label>
                <textarea 
                  value={formBaja.motivo} 
                  onChange={e => setFormBaja({...formBaja, motivo: e.target.value})} 
                  placeholder="Detallar los motivos para el archivo histórico..." 
                  style={{ ...estiloInputModal, minHeight: '80px', resize: 'vertical' }}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setMostrarModalBaja(false)} style={{ padding: '10px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#f0efe9', color: '#666', fontWeight: '500', cursor: 'pointer' }}>
                  Cancelar
                </button>
                <button type="submit" disabled={guardandoBaja} style={{ padding: '10px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#A32D2D', color: '#fff', fontWeight: '600', cursor: guardandoBaja ? 'not-allowed' : 'pointer', opacity: guardandoBaja ? 0.7 : 1 }}>
                  {guardandoBaja ? 'Procesando...' : 'Confirmar Resolución'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CABECERA Y BOTONES SUPERIORES */}
      <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <Link href="/panel/tesoreria/hermanos" style={{ color: '#666', fontSize: '12px', textDecoration: 'none', marginBottom: '8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <ArrowLeft size={14} /> Volver al Cuadro Lógico
          </Link>
          <h1 style={{ fontSize: '26px', fontWeight: '600', color: '#1a1a2e', margin: '0 0 4px' }}>
            {hermano.apellido}, {hermano.nombre}
          </h1>
          <p style={{ fontSize: '14px', color: '#888', margin: 0 }}>
            {gradoTexto} {hermano.rol_oficial && hermano.rol_oficial !== 'Ninguno' ? `| ${hermano.rol_oficial}` : ''}
          </p>
        </div>

        {/* Botones de Estado / Baja / Reactivación */}
        {esSecretarioOVM && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {hermano.activo ? (
              <button onClick={() => abrirModalBaja(false)} style={{ backgroundColor: '#FCEBEB', color: '#791F1F', border: '1px solid #F8D7D7', padding: '8px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', transition: 'all 0.2s' }}>
                <ShieldAlert size={16} /> Modificar Estado / Baja
              </button>
            ) : (
              <>
                {!tieneRegistroHistorico && (
                  <button onClick={() => abrirModalBaja(true)} style={{ backgroundColor: '#FEF3D6', color: '#854F0B', border: '1px solid #F3DDBA', padding: '8px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                    <BookOpen size={15} /> Asentar en Registro Histórico
                  </button>
                )}
                <button onClick={handleReactivarHermano} disabled={reactivando} style={{ backgroundColor: '#EAF3DE', color: '#27500A', border: '1px solid #C8E3A8', padding: '8px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px', cursor: reactivando ? 'not-allowed' : 'pointer', opacity: reactivando ? 0.7 : 1 }}>
                  <RotateCcw size={15} /> {reactivando ? 'Reactivando...' : 'Reactivar en Cuadro Lógico'}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* AVISO SI EL HERMANO ESTÁ FUERA DEL CUADRO LÓGICO ACTIVO */}
      {(!hermano.activo || hermano.estado !== 'activo') && (
        <div style={{ backgroundColor: '#F6F5F0', border: '1px solid #dcd9ce', borderRadius: '10px', padding: '12px 16px', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: '13px', color: '#444' }}>
            <strong style={{ color: '#1a1a2e' }}>Situación administrativa: {ETIQUETAS_ESTADO[hermano.estado] || 'Inactivo'}</strong>
            {hermano.estado_desde && (
              <span style={{ color: '#666' }}> · Desde el {new Date(hermano.estado_desde + 'T00:00:00').toLocaleDateString('es-AR')}</span>
            )}
            {hermano.estado_motivo && (
              <span style={{ display: 'block', fontSize: '12px', color: '#666', marginTop: '2px' }}>{hermano.estado_motivo}</span>
            )}
          </div>
          <span style={{ fontSize: '11px', fontWeight: '600', padding: '4px 10px', borderRadius: '12px', backgroundColor: tieneRegistroHistorico ? '#EAF3DE' : '#FEF3D6', color: tieneRegistroHistorico ? '#27500A' : '#854F0B' }}>
            {tieneRegistroHistorico ? 'Asentado en Registro Histórico' : 'Sin asiento en Registro Histórico'}
          </span>
        </div>
      )}

      {/* TARJETA DE SITUACIÓN CON EL TESORO */}
      {(esTesorero || esSecretarioOVM) && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.02)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <p style={{ margin: 0, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#888', fontWeight: '600' }}>
                Situación con el Tesoro del Taller
              </p>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', marginTop: '4px' }}>
                <span style={{ fontSize: '28px', fontWeight: '700', color: hermano.exento ? '#854F0B' : hermano.saldo >= 0 ? '#3B6D11' : '#A32D2D' }}>
                  {hermano.exento ? 'Exento' : formatPesos(hermano.saldo)}
                </span>
                <span style={{
                  fontSize: '12px',
                  fontWeight: '600',
                  padding: '3px 10px',
                  borderRadius: '12px',
                  backgroundColor: hermano.exento ? '#FEF3D6' : hermano.saldo >= 0 ? '#EAF3DE' : '#FCEBEB',
                  color: hermano.exento ? '#854F0B' : hermano.saldo >= 0 ? '#27500A' : '#791F1F'
                }}>
                  {hermano.exento ? 'Exención Vigente' : hermano.saldo >= 0 ? 'A Plomo' : 'En Deuda'}
                </span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#666' }}>
                Categoría de cápita: <strong>{hermano.tipos_cuota?.nombre || 'Cuota general'}</strong>
              </p>
            </div>

            {/* Acciones Rápidas */}
            {puedeCargarPagos && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <Link 
                  href={`/panel/tesoreria/hermanos/${id}/pago`}
                  style={{
                    backgroundColor: '#3B6D11',
                    color: '#ffffff',
                    padding: '9px 16px',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    fontWeight: '600',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <PlusCircle size={15} /> Registrar Pago
                </Link>

                <button 
                  onClick={() => setMostrarModalCargo(true)}
                  style={{
                    backgroundColor: '#1a1a2e',
                    color: '#CDA434',
                    padding: '9px 16px',
                    borderRadius: '8px',
                    border: '1px solid #CDA434',
                    fontWeight: '600',
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Receipt size={15} /> Asignar Cargo / Cobro
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GRID DE DATOS (CONTACTO Y CARRERA) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        
        {/* TARJETA DE CONTACTO */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.5rem', position: 'relative' }}>
          <h3 style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 1rem', borderBottom: '1px solid #f0efe9', paddingBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
            Datos de Contacto
            {!editandoContacto && esSecretarioOVM && (
              <button onClick={() => setEditandoContacto(true)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#CDA434', padding: 0 }}>
                <Edit size={16} />
              </button>
            )}
          </h3>
          
          {editandoContacto ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input type="email" value={formContacto.email} onChange={e => setFormContacto({...formContacto, email: e.target.value})} style={estiloInputEdicion} placeholder="Correo electrónico" />
              <input type="text" value={formContacto.telefono} onChange={e => setFormContacto({...formContacto, telefono: e.target.value})} style={estiloInputEdicion} placeholder="Teléfono" />
              <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <button onClick={handleGuardarContacto} disabled={guardandoContacto} style={{ flex: 1, backgroundColor: '#3B6D11', color: '#fff', border: 'none', padding: '8px', borderRadius: '6px', fontSize: '12px', fontWeight: '500', cursor: 'pointer' }}>
                  {guardandoContacto ? '...' : 'Guardar'}
                </button>
                <button onClick={() => { setEditandoContacto(false); setFormContacto({ email: hermano.email || '', telefono: hermano.telefono || '' }) }} style={{ flex: 1, backgroundColor: '#f0efe9', color: '#666', border: 'none', padding: '8px', borderRadius: '6px', fontSize: '12px', fontWeight: '500', cursor: 'pointer' }}>
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#1a1a2e' }}><Mail size={16} color="#888" /> {hermano.email || 'No registrado'}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#1a1a2e' }}><Phone size={16} color="#888" /> {hermano.telefono || 'No registrado'}</div>
            </div>
          )}
        </div>

        {/* TARJETA DE CARRERA MASÓNICA */}
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.5rem' }}>
          <h3 style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 1rem', borderBottom: '1px solid #f0efe9', paddingBottom: '8px' }}>
            Carrera Masónica
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '3px' }}>FECHA DE INICIACIÓN</label>
              <input 
                type="date" 
                defaultValue={hermano.fecha_iniciacion || ''} 
                onBlur={(e) => handleActualizarCampo('fecha_iniciacion', e.target.value)}
                style={estiloInputEdicion}
              />
            </div>
            
            {Number(hermano.grado) >= 2 && (
              <div>
                <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '3px' }}>FECHA DE AUMENTO DE SALARIO</label>
                <input 
                  type="date" 
                  defaultValue={hermano.fecha_aumento || ''} 
                  onBlur={(e) => handleActualizarCampo('fecha_aumento', e.target.value)}
                  style={estiloInputEdicion}
                />
              </div>
            )}

            {Number(hermano.grado) === 3 && (
              <div>
                <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '3px' }}>FECHA DE EXALTACIÓN</label>
                <input 
                  type="date" 
                  defaultValue={hermano.fecha_exaltacion || ''} 
                  onBlur={(e) => handleActualizarCampo('fecha_exaltacion', e.target.value)}
                  style={estiloInputEdicion}
                />
              </div>
            )}
          </div>
        </div>

      </div>

      {/* TARJETA DE ACCESO AL ÁREA RESERVADA (Solo Secretario y VM) */}
      {esSecretarioOVM && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '1rem', borderBottom: '1px solid #f0efe9', paddingBottom: '8px' }}>
            <h3 style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <KeyRound size={15} color="#CDA434" /> Acceso al Área Reservada
            </h3>
            {estadoAcceso ? (
              <span style={{
                fontSize: '11px',
                fontWeight: '600',
                padding: '3px 10px',
                borderRadius: '12px',
                backgroundColor: !estadoAcceso.tieneCuenta
                  ? '#FAEEDA'
                  : estadoAcceso.bloqueado
                    ? '#FCEBEB'
                    : '#EAF3DE',
                color: !estadoAcceso.tieneCuenta
                  ? '#854F0B'
                  : estadoAcceso.bloqueado
                    ? '#791F1F'
                    : '#27500A'
              }}>
                {!estadoAcceso.tieneCuenta
                  ? 'Sin cuenta creada'
                  : estadoAcceso.bloqueado
                    ? 'Acceso revocado / bloqueado'
                    : 'Acceso activo'}
              </span>
            ) : (
              <span style={{ fontSize: '11px', color: '#999' }}>Consultando...</span>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ fontSize: '13px', color: '#444', flex: '1 1 280px' }}>
              {!estadoAcceso ? (
                <p style={{ margin: 0, color: '#888' }}>Verificando estado de la cuenta en el sistema...</p>
              ) : !estadoAcceso.tieneCuenta ? (
                <p style={{ margin: 0, lineHeight: '1.5' }}>
                  {!hermano.activo || hermano.estado !== 'activo'
                    ? 'El hermano no integra el Cuadro Lógico activo y no posee cuenta en el Área Reservada.'
                    : hermano.email
                      ? <>Aún no tiene cuenta creada. Al habilitarla se enviará a <strong>{hermano.email}</strong> un correo con enlace seguro para que elija su propia contraseña.</>
                      : <>Cargá primero un <strong>correo electrónico</strong> en <em>Datos de Contacto</em> para poder crear su cuenta y enviarle el acceso.</>}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <p style={{ margin: 0 }}>
                    Usuario de ingreso: <strong style={{ color: '#1a1a2e' }}>{estadoAcceso.emailAuth || hermano.email || '—'}</strong>
                  </p>
                  <p style={{ margin: 0, fontSize: '12px', color: '#777' }}>
                    {estadoAcceso.ultimoIngreso
                      ? `Último ingreso registrado: ${new Date(estadoAcceso.ultimoIngreso).toLocaleString('es-AR')}`
                      : 'Aún no registró su primer inicio de sesión.'}
                  </p>
                  {estadoAcceso.emailAuth && hermano.email && estadoAcceso.emailAuth.toLowerCase() !== hermano.email.toLowerCase() && (
                    <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#854F0B' }}>
                      El correo de contacto ({hermano.email}) difiere del usuario Auth. Usá «Reenviar enlace» para sincronizarlo.
                    </p>
                  )}
                  {(!hermano.activo || hermano.estado !== 'activo') && (
                    <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#791F1F' }}>
                      El hermano está fuera del Cuadro Lógico activo.
                    </p>
                  )}
                </div>
              )}
            </div>

            {estadoAcceso && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {!estadoAcceso.tieneCuenta && hermano.activo && hermano.estado === 'activo' && (
                  <button
                    type="button"
                    disabled={procesandoAcceso || !hermano.email}
                    onClick={() => handleAccionAcceso('habilitar')}
                    style={{
                      backgroundColor: hermano.email ? '#1a1a2e' : '#d5d2c8',
                      color: hermano.email ? '#CDA434' : '#777',
                      border: 'none',
                      padding: '9px 15px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: procesandoAcceso || !hermano.email ? 'not-allowed' : 'pointer',
                      opacity: procesandoAcceso ? 0.7 : 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Send size={14} /> {procesandoAcceso ? 'Enviando...' : 'Crear cuenta y enviar acceso'}
                  </button>
                )}

                {estadoAcceso.tieneCuenta && !estadoAcceso.bloqueado && hermano.activo && hermano.estado === 'activo' && (
                  <>
                    <button
                      type="button"
                      disabled={procesandoAcceso || !hermano.email}
                      onClick={() => handleAccionAcceso('reenviar')}
                      style={{
                        backgroundColor: '#ffffff',
                        color: '#1a1a2e',
                        border: '1px solid #c8c5b8',
                        padding: '8px 14px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: procesandoAcceso || !hermano.email ? 'not-allowed' : 'pointer',
                        opacity: procesandoAcceso ? 0.7 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <Send size={14} /> {procesandoAcceso ? 'Enviando...' : 'Reenviar enlace'}
                    </button>
                    <button
                      type="button"
                      disabled={procesandoAcceso}
                      onClick={() => handleAccionAcceso('revocar')}
                      style={{
                        backgroundColor: '#FCEBEB',
                        color: '#791F1F',
                        border: '1px solid #F8D7D7',
                        padding: '8px 14px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: procesandoAcceso ? 'not-allowed' : 'pointer',
                        opacity: procesandoAcceso ? 0.7 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <Lock size={14} /> Revocar acceso
                    </button>
                  </>
                )}

                {estadoAcceso.tieneCuenta && estadoAcceso.bloqueado && hermano.activo && hermano.estado === 'activo' && (
                  <button
                    type="button"
                    disabled={procesandoAcceso}
                    onClick={() => handleAccionAcceso('rehabilitar')}
                    style={{
                      backgroundColor: '#EAF3DE',
                      color: '#27500A',
                      border: '1px solid #C8E3A8',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: procesandoAcceso ? 'not-allowed' : 'pointer',
                      opacity: procesandoAcceso ? 0.7 : 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Unlock size={14} /> {procesandoAcceso ? 'Procesando...' : 'Rehabilitar acceso'}
                  </button>
                )}

                {estadoAcceso.tieneCuenta && !estadoAcceso.bloqueado && (!hermano.activo || hermano.estado !== 'activo') && (
                  <button
                    type="button"
                    disabled={procesandoAcceso}
                    onClick={() => handleAccionAcceso('revocar')}
                    style={{
                      backgroundColor: '#A32D2D',
                      color: '#ffffff',
                      border: 'none',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: procesandoAcceso ? 'not-allowed' : 'pointer',
                      opacity: procesandoAcceso ? 0.7 : 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Lock size={14} /> Bloquear cuenta en Auth
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TARJETA DE DATOS ADMINISTRATIVOS, CUOTA Y EXENCIÓN */}
      {(esSecretarioOVM || esTesorero) && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #f0efe9', paddingBottom: '8px' }}>
            <h3 style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
              Cargo Oficial, Categoría de Cápita y Exención
            </h3>
            {!editandoAdmin && (
              <button
                type="button"
                onClick={() => setEditandoAdmin(true)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#CDA434', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: '600', padding: 0 }}
              >
                <Edit size={15} /> Editar
              </button>
            )}
          </div>

          {editandoAdmin ? (
            <form onSubmit={handleGuardarAdmin}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '1rem' }}>
                {esSecretarioOVM && (
                  <>
                    <div>
                      <label style={estiloLabelModal}>Grado</label>
                      <select
                        value={formAdmin.grado}
                        onChange={(e) => setFormAdmin({ ...formAdmin, grado: e.target.value })}
                        style={estiloInputEdicion}
                      >
                        <option value="1">1° — Aprendiz</option>
                        <option value="2">2° — Compañero</option>
                        <option value="3">3° — Maestro</option>
                      </select>
                    </div>
                    <div>
                      <label style={estiloLabelModal}>Cargo / Rol Oficial</label>
                      <select
                        value={formAdmin.rol_oficial}
                        onChange={(e) => setFormAdmin({ ...formAdmin, rol_oficial: e.target.value })}
                        style={estiloInputEdicion}
                      >
                        {ROLES_OFICIALES.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {(esTesorero || esVenerable) && (
                  <div>
                    <label style={estiloLabelModal}>Tipo de Cápita</label>
                    <select
                      value={formAdmin.tipo_cuota_id}
                      onChange={(e) => setFormAdmin({ ...formAdmin, tipo_cuota_id: e.target.value })}
                      style={estiloInputEdicion}
                    >
                      <option value="">-- Seleccionar --</option>
                      {tiposCuota.map((t) => (
                        <option key={t.id} value={t.id}>{t.nombre}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {(esTesorero || esVenerable) && (
                <div style={{ backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', borderRadius: '8px', padding: '12px', marginBottom: '1rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '500', color: '#1a1a2e', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formAdmin.exento}
                      onChange={(e) => setFormAdmin({ ...formAdmin, exento: e.target.checked })}
                    />
                    Hermano exento de cápita temporalmente
                  </label>

                  {formAdmin.exento && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginTop: '10px' }}>
                      <div>
                        <label style={estiloLabelModal}>Exento hasta (opcional)</label>
                        <input
                          type="date"
                          value={formAdmin.exento_hasta}
                          onChange={(e) => setFormAdmin({ ...formAdmin, exento_hasta: e.target.value })}
                          style={estiloInputEdicion}
                        />
                      </div>
                      <div>
                        <label style={estiloLabelModal}>Motivo de exención</label>
                        <input
                          type="text"
                          value={formAdmin.exento_motivo}
                          onChange={(e) => setFormAdmin({ ...formAdmin, exento_motivo: e.target.value })}
                          placeholder="Ej: Situación económica transitoria"
                          style={estiloInputEdicion}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => {
                    setEditandoAdmin(false)
                    setFormAdmin({
                      grado: String(hermano.grado || 1),
                      rol_oficial: hermano.rol_oficial || 'Aprendiz',
                      tipo_cuota_id: hermano.tipo_cuota_id || '',
                      exento: Boolean(hermano.exento),
                      exento_hasta: hermano.exento_hasta || '',
                      exento_motivo: hermano.exento_motivo || ''
                    })
                  }}
                  style={{ backgroundColor: '#f0efe9', color: '#666', border: 'none', padding: '8px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoAdmin}
                  style={{ backgroundColor: '#3B6D11', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: guardandoAdmin ? 'not-allowed' : 'pointer', opacity: guardandoAdmin ? 0.7 : 1 }}
                >
                  {guardandoAdmin ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', fontSize: '13px', color: '#1a1a2e' }}>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Grado</span>
                <strong>{hermano.grado}° — {gradoTexto}</strong>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Rol Oficial</span>
                <strong>{hermano.rol_oficial || 'Sin cargo asignado'}</strong>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Tipo de Cápita</span>
                <strong>{hermano.tipos_cuota?.nombre || 'Cuota general'}</strong>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Exención</span>
                <strong>
                  {hermano.exento
                    ? `Vigente${hermano.exento_hasta ? ` hasta ${new Date(hermano.exento_hasta + 'T00:00:00').toLocaleDateString('es-AR')}` : ' (sin vencimiento)'}`
                    : 'No exento'}
                </strong>
                {hermano.exento && hermano.exento_motivo && (
                  <span style={{ display: 'block', fontSize: '11px', color: '#666' }}>{hermano.exento_motivo}</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ANTECEDENTES DE ADMISIÓN (Solo si existe expediente vinculado y el usuario es Secretario o VM) */}
      {esSecretarioOVM && expedienteAdmision && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.25rem 1.5rem', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '0.85rem', borderBottom: '1px solid #f0efe9', paddingBottom: '8px' }}>
            <h3 style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BookOpen size={15} color="#CDA434" /> Antecedentes de Admisión (Expediente Histórico)
            </h3>
            <Link
              href={`/panel/secretaria/candidatos/${expedienteAdmision.id}`}
              style={{ fontSize: '12px', color: '#1a1a2e', textDecoration: 'none', backgroundColor: '#f5f4f0', border: '1px solid #d5d2c8', padding: '4px 10px', borderRadius: '6px', fontWeight: '500' }}
            >
              Ver Expediente Completo
            </Link>
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '13px', color: '#444', marginBottom: aplomadoresExpediente.length > 0 ? '0.85rem' : 0 }}>
            {expedienteAdmision.boletin_nro && (
              <span>Boletín Gran Secretaría: <strong>N° {expedienteAdmision.boletin_nro}</strong></span>
            )}
            {expedienteAdmision.fecha_boletin && (
              <span>Publicación: <strong>{new Date(expedienteAdmision.fecha_boletin + 'T00:00:00').toLocaleDateString('es-AR')}</strong></span>
            )}
          </div>
          {aplomadoresExpediente.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {aplomadoresExpediente.map((ap) => (
                <span key={ap.num} style={{ fontSize: '12px', backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', borderRadius: '6px', padding: '4px 10px', color: '#1a1a2e' }}>
                  Aplomador {ap.num}°: <strong>{ap.nombre}</strong>
                  {ap.dictamen && ap.dictamen !== 'pendiente' ? ` (${ap.dictamen})` : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VISTA DE HISTORIAL DE TESORERÍA INTEGRADO */}
      {(esTesorero || esSecretarioOVM) && (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', overflow: 'hidden', marginBottom: '2rem' }}>
          
          <div style={{ padding: '1.25rem', borderBottom: '1px solid #e8e6e0', backgroundColor: '#fafaf8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <h3 style={{ fontSize: '14px', margin: 0, color: '#1a1a2e', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CreditCard size={18} color="#CDA434" /> Historial de Tesorería y Movimientos
            </h3>

            {/* Filtros de Historial */}
            <div style={{ display: 'flex', gap: '6px' }}>
              <button 
                onClick={() => setFiltroHistorial('todos')}
                style={{ padding: '4px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid', borderColor: filtroHistorial === 'todos' ? '#1a1a2e' : '#c8c5b8', backgroundColor: filtroHistorial === 'todos' ? '#1a1a2e' : '#fff', color: filtroHistorial === 'todos' ? '#fff' : '#666', cursor: 'pointer' }}
              >
                Todos
              </button>
              <button 
                onClick={() => setFiltroHistorial('pagos')}
                style={{ padding: '4px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid', borderColor: filtroHistorial === 'pagos' ? '#3B6D11' : '#c8c5b8', backgroundColor: filtroHistorial === 'pagos' ? '#EAF3DE' : '#fff', color: filtroHistorial === 'pagos' ? '#27500A' : '#666', cursor: 'pointer' }}
              >
                Pagos
              </button>
              <button 
                onClick={() => setFiltroHistorial('cargos')}
                style={{ padding: '4px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid', borderColor: filtroHistorial === 'cargos' ? '#A32D2D' : '#c8c5b8', backgroundColor: filtroHistorial === 'cargos' ? '#FCEBEB' : '#fff', color: filtroHistorial === 'cargos' ? '#791F1F' : '#666', cursor: 'pointer' }}
              >
                Cargos y Cápitas
              </button>
            </div>
          </div>

          <div style={{ padding: '1rem', overflowX: 'auto' }}>
            {filtroHistorial === 'pagos' ? (
              // TABLA SOLO PAGOS
              pagos.length === 0 ? (
                <p style={{ fontSize: '13px', color: '#888', margin: 0, padding: '1rem' }}>No hay pagos registrados.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e8e6e0', textAlign: 'left', color: '#888', fontSize: '11px', textTransform: 'uppercase' }}>
                      <th style={{ padding: '8px' }}>Fecha</th>
                      <th style={{ padding: '8px' }}>Monto</th>
                      <th style={{ padding: '8px' }}>Desglose / Notas</th>
                      <th style={{ padding: '8px' }}>Registrado por</th>
                      {puedeAnularFinanzas && <th style={{ padding: '8px', textAlign: 'right' }}>Acción</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {pagos.map(p => (
                      <tr key={p.id} style={{ borderBottom: '1px solid #f0efe9' }}>
                        <td style={{ padding: '10px 8px', color: '#666' }}>{new Date(p.fecha + 'T00:00:00').toLocaleDateString('es-AR')}</td>
                        <td style={{ padding: '10px 8px', color: '#3B6D11', fontWeight: '600' }}>+{formatPesos(p.monto)}</td>
                        <td style={{ padding: '10px 8px', color: '#1a1a2e' }}>{p.notas || '—'}</td>
                        <td style={{ padding: '10px 8px', color: '#888' }}>{p.registrado_por || '—'}</td>
                        {puedeAnularFinanzas && (
                          <td style={{ padding: '10px 8px', textAlign: 'right' }}>
                            <button 
                              onClick={() => handleAnularPago(p.id, p.monto)}
                              style={{ background: 'none', border: 'none', color: '#A32D2D', cursor: 'pointer', fontSize: '12px', textDecoration: 'underline', fontWeight: '600' }}
                            >
                              Anular
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : filtroHistorial === 'cargos' ? (
              // TABLA SOLO CARGOS Y DEVENGAMIENTOS VIGENTES
              movimientos.filter(m => ['cargo_extraordinario', 'devengamiento_cuota'].includes(m.accion)).length === 0 ? (
                <p style={{ fontSize: '13px', color: '#888', margin: 0, padding: '1rem' }}>No hay cargos ni devengamientos registrados.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e8e6e0', textAlign: 'left', color: '#888', fontSize: '11px', textTransform: 'uppercase' }}>
                      <th style={{ padding: '8px' }}>Fecha</th>
                      <th style={{ padding: '8px' }}>Tipo</th>
                      <th style={{ padding: '8px' }}>Monto</th>
                      <th style={{ padding: '8px' }}>Detalle</th>
                      <th style={{ padding: '8px' }}>Usuario</th>
                      {puedeAnularFinanzas && <th style={{ padding: '8px', textAlign: 'right' }}>Acción</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {movimientos.filter(m => ['cargo_extraordinario', 'devengamiento_cuota'].includes(m.accion)).map(m => (
                      <tr key={m.id} style={{ borderBottom: '1px solid #f0efe9' }}>
                        <td style={{ padding: '10px 8px', color: '#666' }}>{new Date(m.created_at).toLocaleDateString('es-AR')}</td>
                        <td style={{ padding: '10px 8px' }}>
                          <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '10px', backgroundColor: m.accion === 'cargo_extraordinario' ? '#FEF3D6' : '#FCEBEB', color: m.accion === 'cargo_extraordinario' ? '#854F0B' : '#791F1F' }}>
                            {m.accion === 'cargo_extraordinario' ? 'Cargo Extraordinario' : 'Cápita / Devengamiento'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 8px', color: '#A32D2D', fontWeight: '600' }}>-{formatPesos(m.monto || 0)}</td>
                        <td style={{ padding: '10px 8px', color: '#1a1a2e' }}>{m.detalle}</td>
                        <td style={{ padding: '10px 8px', color: '#888' }}>{m.usuario}</td>
                        {puedeAnularFinanzas && (
                          <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button
                              onClick={() => { setMovimientoAAnular(m); setMotivoAnulacion('') }}
                              style={{ background: 'none', border: 'none', color: '#A32D2D', cursor: 'pointer', fontSize: '12px', textDecoration: 'underline', fontWeight: '600' }}
                            >
                              Anular
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : (
              // TABLA COMBINADA DE TODOS LOS MOVIMIENTOS
              movimientos.length === 0 ? (
                <p style={{ fontSize: '13px', color: '#888', margin: 0, padding: '1rem' }}>No hay movimientos financieros recientes en el legajo.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e8e6e0', textAlign: 'left', color: '#888', fontSize: '11px', textTransform: 'uppercase' }}>
                      <th style={{ padding: '8px' }}>Fecha</th>
                      <th style={{ padding: '8px' }}>Tipo</th>
                      <th style={{ padding: '8px' }}>Monto</th>
                      <th style={{ padding: '8px' }}>Detalle / Concepto</th>
                      <th style={{ padding: '8px' }}>Registrado por</th>
                      {puedeAnularFinanzas && <th style={{ padding: '8px', textAlign: 'right' }}>Acción</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {movimientos.map(m => {
                      const esPago = m.accion === 'pago_registrado'
                      const esCargo = m.accion === 'cargo_extraordinario'
                      const esDevengamiento = m.accion === 'devengamiento_cuota'
                      const esAnulacionCargo = m.accion === 'cargo_anulado' || m.accion === 'devengamiento_anulado'
                      const esAnulacionPago = m.accion === 'pago_anulado'
                      const esAnulable = esCargo || esDevengamiento

                      let badgeBg = '#FCEBEB'
                      let badgeColor = '#791F1F'
                      let badgeTexto = 'Cápita / Devengamiento'
                      if (esPago) {
                        badgeBg = '#EAF3DE'; badgeColor = '#27500A'; badgeTexto = 'Pago'
                      } else if (esCargo) {
                        badgeBg = '#FEF3D6'; badgeColor = '#854F0B'; badgeTexto = 'Cargo Extraordinario'
                      } else if (esAnulacionCargo) {
                        badgeBg = '#F1EFE8'; badgeColor = '#555'; badgeTexto = m.accion === 'devengamiento_anulado' ? 'Cápita Anulada' : 'Cargo Anulado'
                      } else if (esAnulacionPago) {
                        badgeBg = '#F1EFE8'; badgeColor = '#555'; badgeTexto = 'Pago Anulado'
                      }

                      const signo = (esPago || esAnulacionCargo) ? '+' : '-'
                      const montoColor = esPago ? '#3B6D11' : esAnulacionCargo ? '#555' : esAnulacionPago ? '#888' : '#A32D2D'

                      return (
                        <tr key={m.id} style={{ borderBottom: '1px solid #f0efe9', opacity: (esAnulacionCargo || esAnulacionPago) ? 0.8 : 1 }}>
                          <td style={{ padding: '10px 8px', color: '#666' }}>{new Date(m.created_at).toLocaleDateString('es-AR')}</td>
                          <td style={{ padding: '10px 8px' }}>
                            <span style={{
                              fontSize: '11px',
                              fontWeight: '600',
                              padding: '2px 8px',
                              borderRadius: '10px',
                              backgroundColor: badgeBg,
                              color: badgeColor,
                              whiteSpace: 'nowrap'
                            }}>
                              {badgeTexto}
                            </span>
                          </td>
                          <td style={{ padding: '10px 8px', fontWeight: '600', color: montoColor, whiteSpace: 'nowrap' }}>
                            {signo}{formatPesos(m.monto || 0)}
                          </td>
                          <td style={{ padding: '10px 8px', color: '#1a1a2e' }}>{m.detalle}</td>
                          <td style={{ padding: '10px 8px', color: '#888' }}>{m.usuario}</td>
                          {puedeAnularFinanzas && (
                            <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              {esAnulable ? (
                                <button
                                  onClick={() => { setMovimientoAAnular(m); setMotivoAnulacion('') }}
                                  style={{ background: 'none', border: 'none', color: '#A32D2D', cursor: 'pointer', fontSize: '12px', textDecoration: 'underline', fontWeight: '600' }}
                                >
                                  Anular
                                </button>
                              ) : (
                                <span style={{ color: '#ccc', fontSize: '12px' }}>—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )
            )}
          </div>
        </div>
      )}

    </div>
  )
}

const estiloInputEdicion = { width: '100%', padding: '8px 10px', fontSize: '13px', border: '1px solid #c8c5b8', borderRadius: '6px', backgroundColor: '#fafaf8', color: '#1a1a2e', outline: 'none', boxSizing: 'border-box' }
const estiloLabelModal = { display: 'block', fontSize: '12px', fontWeight: '600', color: '#444', marginBottom: '6px' }
const estiloInputModal = { width: '100%', padding: '9px 12px', fontSize: '13px', border: '1px solid #d1d0c8', borderRadius: '8px', backgroundColor: '#fff', color: '#1a1a2e', outline: 'none', boxSizing: 'border-box' }
'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { Plus, Trash2, ArrowLeft, CheckCircle2, AlertCircle, Calculator } from 'lucide-react'

const CONCEPTOS_PREDEFINIDOS = [
  'Cápita mensual',
  'Pasaporte masónico',
  'Ágape / Cena',
  'Tarjeta para evento',
  'Saco especial',
  'Medalla del taller',
  'Afiliación al taller',
  'Otro'
]

export default function NuevoPagoPage() {
  const params = useParams()
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id
  const router = useRouter()
  const { usuario } = useAuth()

  const [hermano, setHermano] = useState(null)
  const [cuotaVigente, setCuotaVigente] = useState(0)
  const [cargandoInicial, setCargandoInicial] = useState(true)

  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(false)

  // Desglose de ítems
  const [items, setItems] = useState([
    { id: 1, concepto: 'Cápita mensual', otroConcepto: '', monto: '', detalle: '' }
  ])

  // Opción para registrar cargos simultáneos por ítems no devengados
  const [autoAsentarCargos, setAutoAsentarCargos] = useState(true)

  const nombreUsuario = usuario?.nombre
    ? `${usuario.nombre} ${usuario.apellido || ''}`.trim()
    : 'Tesorero'

  const [form, setForm] = useState({
    fecha: new Date().toISOString().split('T')[0],
    notas: '',
    registrado_por: null,
  })

  const registradoPorValor = form.registrado_por ?? nombreUsuario

  useEffect(() => {
    async function cargarDatos() {
      if (!id) return
      
      const { data: herm } = await supabase
        .from('hermanos')
        .select('id, nombre, apellido, saldo, tipo_cuota_id')
        .eq('id', id)
        .single()

      if (herm) {
        setHermano(herm)
        if (herm.tipo_cuota_id) {
          const { data: cuota } = await supabase
            .from('cuotas')
            .select('importe')
            .eq('tipo_cuota_id', herm.tipo_cuota_id)
            .order('vigencia_desde', { ascending: false })
            .limit(1)
            .single()

          if (cuota) {
            setCuotaVigente(cuota.importe)
            setItems([
              { id: 1, concepto: 'Cápita mensual', otroConcepto: '', monto: String(cuota.importe), detalle: '' }
            ])
          }
        }
      }
      setCargandoInicial(false)
    }

    cargarDatos()
  }, [id])

  const volverAlDetalle = (e) => {
    e?.preventDefault()
    router.push(`/panel/tesoreria/hermanos/${id}`)
  }

  const handleItemChange = (itemId, campo, valor) => {
    setItems(prev => prev.map(it => it.id === itemId ? { ...it, [campo]: valor } : it))
  }

  const handleAgregarItem = () => {
    const nuevoId = Date.now()
    setItems(prev => [
      ...prev,
      { id: nuevoId, concepto: 'Pasaporte masónico', otroConcepto: '', monto: '', detalle: '' }
    ])
  }

  const handleEliminarItem = (itemId) => {
    if (items.length <= 1) return
    setItems(prev => prev.filter(it => it.id !== itemId))
  }

  // Cálculo del monto total
  const totalMonto = items.reduce((acc, it) => acc + (parseFloat(it.monto) || 0), 0)

  // Identificar si hay conceptos distintos a la cápita
  const itemsExtraordinarios = items.filter(it => {
    const conceptoFinal = it.concepto === 'Otro' ? it.otroConcepto.trim() : it.concepto
    return conceptoFinal.toLowerCase() !== 'cápita mensual' && (parseFloat(it.monto) || 0) > 0
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setCargando(true)
    setError(null)
    setExito(false)

    if (totalMonto <= 0) {
      setError('El monto total del pago debe ser mayor a cero.')
      setCargando(false)
      return
    }

    if (!registradoPorValor.trim()) {
      setError('Indicá quién está registrando el pago.')
      setCargando(false)
      return
    }

    // Armar el desglose legible para las notas del pago
    const resumenItemsTexto = items.map(it => {
      const nombre = it.concepto === 'Otro' ? (it.otroConcepto.trim() || 'Otro concepto') : it.concepto
      const monto = parseFloat(it.monto) || 0
      const det = it.detalle.trim() ? ` (${it.detalle.trim()})` : ''
      return `${nombre}: $${monto.toLocaleString('es-AR')}${det}`
    }).join(' + ')

    const notasCompletas = form.notas.trim()
      ? `[Desglose: ${resumenItemsTexto}] — Observaciones: ${form.notas.trim()}`
      : `[Desglose: ${resumenItemsTexto}]`

    // 1. Insertar el pago en la tabla 'pagos' (el trigger suma el totalMonto al saldo del hermano)
    const { error: errPago } = await supabase.from('pagos').insert({
      hermano_id: id,
      monto: totalMonto,
      fecha: form.fecha,
      notas: notasCompletas,
      registrado_por: registradoPorValor.trim(),
    })

    if (errPago) {
      setError('Error al registrar el pago en la base de datos.')
      console.error(errPago)
      setCargando(false)
      return
    }

    // 2. Si hay ítems extraordinarios y el tesorero eligió asentar el cargo correspondiente:
    if (autoAsentarCargos && itemsExtraordinarios.length > 0) {
      for (const extra of itemsExtraordinarios) {
        const conceptoFinal = extra.concepto === 'Otro' ? (extra.otroConcepto.trim() || 'Concepto extraordinario') : extra.concepto
        try {
          await fetch('/api/tesoreria/cargo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              hermano_id: id,
              concepto: conceptoFinal,
              monto: parseFloat(extra.monto),
              fecha: form.fecha,
              notas: `Asentado simultáneamente con el pago. ${extra.detalle || ''}`.trim(),
              registrado_por: registradoPorValor.trim()
            })
          })
        } catch (errCargo) {
          console.error(`Aviso: Error registrando cargo extraordinario para ${conceptoFinal}:`, errCargo)
        }
      }
    }

    setExito(true)
    setCargando(false)
    
    setTimeout(() => {
      router.push(`/panel/tesoreria/hermanos/${id}`)
      router.refresh()
    }, 1200)
  }

  const formatPesos = (val) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(val)

  if (cargandoInicial) return <p style={{ fontSize: '13px', color: '#888', padding: '2rem' }}>Cargando datos de tesorería...</p>

  return (
    <div style={{ maxWidth: '680px' }}>
      
      {/* Botón de regreso */}
      <div style={{ marginBottom: '1.5rem' }}>
        <button 
          onClick={volverAlDetalle}
          style={{ 
            background: 'none', 
            border: 'none', 
            color: '#666', 
            fontSize: '12px', 
            cursor: 'pointer', 
            padding: 0,
            marginBottom: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <ArrowLeft size={14} /> Volver al legajo de {hermano?.nombre}
        </button>
        <h1 style={{ fontSize: '22px', fontWeight: '600', color: '#1a1a2e', marginBottom: '4px' }}>
          Registrar Pago
        </h1>
        <p style={{ fontSize: '13px', color: '#888', margin: 0 }}>
          Asentando cobro para <strong style={{ color: '#1a1a2e' }}>{hermano?.nombre} {hermano?.apellido}</strong>.
          {hermano?.saldo !== undefined && (
            <span style={{ marginLeft: '8px', fontWeight: '500', color: hermano.saldo >= 0 ? '#3B6D11' : '#A32D2D' }}>
              (Saldo actual: {formatPesos(hermano.saldo)})
            </span>
          )}
        </p>
      </div>

      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e8e6e0', borderRadius: '12px', padding: '1.75rem', boxShadow: '0 4px 10px rgba(0,0,0,0.02)' }}>
        <form onSubmit={handleSubmit}>

          {error && (
            <div style={{ backgroundColor: '#FCEBEB', color: '#791F1F', border: '1px solid #F8D7D7', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '13px', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={16} /> {error}
            </div>
          )}

          {exito && (
            <div style={{ backgroundColor: '#EAF3DE', color: '#27500A', border: '1px solid #C8E3A8', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '13px', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} /> ¡Pago registrado exitosamente! Redirigiendo a la ficha...
            </div>
          )}

          {/* SECCIÓN: DESGLOSE DE CONCEPTOS / ÍTEMS */}
          <div style={{ marginBottom: '1.5rem', backgroundColor: '#fafaf8', padding: '1.25rem', borderRadius: '10px', border: '1px solid #e8e6e0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <p style={{ margin: 0, fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#1a1a2e' }}>
                  Desglose de Ítems / Conceptos
                </p>
                <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#888' }}>
                  Podés sumar cápitas, pasaporte masónico, ágapes, tarjetas de eventos, medallas u otros conceptos.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAgregarItem}
                style={{
                  backgroundColor: '#ffffff',
                  color: '#1a1a2e',
                  border: '1px solid #c8c5b8',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Plus size={14} /> Agregar ítem
              </button>
            </div>

            {/* Lista de Ítems */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {items.map((it, idx) => (
                <div key={it.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, 1.5fr) minmax(100px, 1fr) minmax(120px, 1.5fr) auto', gap: '8px', alignItems: 'center', backgroundColor: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e8e6e0' }}>
                  
                  {/* Selector o entrada de concepto */}
                  <div>
                    <select
                      value={it.concepto}
                      onChange={(e) => handleItemChange(it.id, 'concepto', e.target.value)}
                      style={{ ...estiloInput, padding: '7px 8px', fontSize: '12px' }}
                    >
                      {CONCEPTOS_PREDEFINIDOS.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    {it.concepto === 'Otro' && (
                      <input 
                        type="text"
                        placeholder="Nombre del concepto..."
                        value={it.otroConcepto}
                        onChange={(e) => handleItemChange(it.id, 'otroConcepto', e.target.value)}
                        style={{ ...estiloInput, marginTop: '4px', padding: '6px 8px', fontSize: '11px' }}
                      />
                    )}
                  </div>

                  {/* Monto */}
                  <div>
                    <input
                      type="number"
                      placeholder="Monto $"
                      min="0"
                      step="any"
                      value={it.monto}
                      onChange={(e) => handleItemChange(it.id, 'monto', e.target.value)}
                      style={{ ...estiloInput, padding: '7px 8px', fontSize: '13px', fontWeight: '500' }}
                    />
                  </div>

                  {/* Detalle opcional */}
                  <div>
                    <input
                      type="text"
                      placeholder="Detalle (ej: Octubre / Talle)"
                      value={it.detalle}
                      onChange={(e) => handleItemChange(it.id, 'detalle', e.target.value)}
                      style={{ ...estiloInput, padding: '7px 8px', fontSize: '11px' }}
                    />
                  </div>

                  {/* Botón eliminar fila */}
                  <div>
                    <button
                      type="button"
                      onClick={() => handleEliminarItem(it.id)}
                      disabled={items.length <= 1}
                      title="Eliminar este ítem"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: items.length > 1 ? '#A32D2D' : '#ccc',
                        cursor: items.length > 1 ? 'pointer' : 'not-allowed',
                        padding: '4px'
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                </div>
              ))}
            </div>

            {/* Caja de Total Calculado */}
            <div style={{ marginTop: '1rem', backgroundColor: '#EAF3DE', border: '1px solid #C8E3A8', borderRadius: '8px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calculator size={18} color="#27500A" />
                <span style={{ fontSize: '13px', fontWeight: '600', color: '#27500A' }}>
                  Total a abonar ({items.length} {items.length === 1 ? 'concepto' : 'conceptos'}):
                </span>
              </div>
              <span style={{ fontSize: '20px', fontWeight: '700', color: '#27500A' }}>
                {formatPesos(totalMonto)}
              </span>
            </div>

            {/* Checkbox inteligente si hay ítems extraordinarios */}
            {itemsExtraordinarios.length > 0 && (
              <div style={{ marginTop: '12px', padding: '10px 12px', backgroundColor: '#FEF3D6', border: '1px solid #F8DCA3', borderRadius: '8px' }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: '#633D07', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={autoAsentarCargos}
                    onChange={(e) => setAutoAsentarCargos(e.target.checked)}
                    style={{ marginTop: '2px', cursor: 'pointer' }}
                  />
                  <span>
                    <strong>Imputar automáticamente los cargos extraordinarios correspondientes</strong> ({itemsExtraordinarios.map(i => i.concepto === 'Otro' ? i.otroConcepto : i.concepto).join(', ')}).
                    <span style={{ display: 'block', color: '#854F0B', marginTop: '2px', fontSize: '11px' }}>
                      Recomendado: evita que el dinero de estos ítems quede erróneamente acumulado como saldo a favor de cápitas mensuales.
                    </span>
                  </span>
                </label>
              </div>
            )}

          </div>

          {/* DATOS GENERALES DEL PAGO */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={estiloLabel}>Fecha del Pago *</label>
              <input 
                name="fecha" 
                type="date" 
                value={form.fecha} 
                onChange={(e) => setForm(f => ({ ...f, fecha: e.target.value }))} 
                style={estiloInput} 
                required 
              />
            </div>
            <div>
              <label style={estiloLabel}>Registrado por *</label>
              <input 
                name="registrado_por" 
                value={registradoPorValor} 
                onChange={(e) => setForm(f => ({ ...f, registrado_por: e.target.value }))} 
                placeholder="Nombre del tesorero" 
                style={estiloInput} 
                required 
              />
            </div>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={estiloLabel}>Observaciones / Notas generales</label>
            <input 
              name="notas" 
              value={form.notas} 
              onChange={(e) => setForm(f => ({ ...f, notas: e.target.value }))} 
              placeholder="Ej: Transferencia al alias de Lemon, comprobante adjunto vía WhatsApp" 
              style={estiloInput} 
            />
          </div>

          <button
            type="submit"
            disabled={cargando || totalMonto <= 0}
            style={{ 
              fontSize: '14px', 
              padding: '12px 20px', 
              borderRadius: '8px', 
              border: 'none', 
              backgroundColor: '#3B6D11', 
              color: '#ffffff', 
              cursor: cargando || totalMonto <= 0 ? 'not-allowed' : 'pointer', 
              opacity: cargando || totalMonto <= 0 ? 0.6 : 1, 
              width: '100%', 
              fontWeight: '600',
              transition: 'background-color 0.2s'
            }}
          >
            {cargando ? 'Procesando ingreso...' : `Confirmar ingreso al Tesoro (${formatPesos(totalMonto)})`}
          </button>
        </form>
      </div>
    </div>
  )
}

const estiloLabel = { display: 'block', fontSize: '12px', fontWeight: '500', color: '#555', marginBottom: '4px' }
const estiloInput = { width: '100%', padding: '9px 12px', fontSize: '13px', border: '1px solid #c8c5b8', borderRadius: '7px', backgroundColor: '#fafaf8', color: '#1a1a2e', boxSizing: 'border-box', outline: 'none' }
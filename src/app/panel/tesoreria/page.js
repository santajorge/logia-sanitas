'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Send, CalendarClock, AlertCircle, CheckCircle2, RefreshCw, X, ShieldAlert } from 'lucide-react'

export default function DashboardTesoro() {
  // --- LÓGICA DE NOTIFICACIONES ---
  const [enviando, setEnviando] = useState(false)

  const handleEnviarRecordatorios = async () => {
    if (!window.confirm('¿Estás seguro de enviar el Estado de Cuenta actual a TODOS los hermanos activos?')) return;
    
    setEnviando(true)
    try {
      const response = await fetch('/api/tesoreria/notificar', { method: 'POST' })
      const data = await response.json()
      
      if (data.ok) {
        alert(`¡Excelente! Se enviaron ${data.enviados} correos exitosamente.`)
      } else {
        alert(`Hubo un problema: ${data.error}`)
      }
    } catch (error) {
      alert('Error de conexión al intentar enviar las notificaciones.')
    } finally {
      setEnviando(false)
    }
  }

  // --- LÓGICA DE DEVENGAMIENTO MANUAL ---
  const [modalDevengar, setModalDevengar] = useState(false)
  const [mesDevengar, setMesDevengar] = useState(new Date().getMonth() + 1)
  const [anioDevengar, setAnioDevengar] = useState(new Date().getFullYear())
  const [enviarEmailsDevengar, setEnviarEmailsDevengar] = useState(true)
  const [forzarDevengar, setForzarDevengar] = useState(false)
  const [cargandoPreview, setCargandoPreview] = useState(false)
  const [previewInfo, setPreviewInfo] = useState(null)
  const [ejecutandoDevengado, setEjecutandoDevengado] = useState(false)
  const [resultadoDevengar, setResultadoDevengar] = useState(null)

  const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
  const mesActual = meses[new Date().getMonth()]

  // Cargar previsualización del mes a devengar
  const cargarPreviewDevengar = async (m, a) => {
    setCargandoPreview(true)
    try {
      const res = await fetch(`/api/tesoreria/devengar?preview=true&mes=${m}&anio=${a}`)
      const data = await res.json()
      if (data.ok) {
        setPreviewInfo(data)
      }
    } catch (e) {
      console.error('Error cargando preview de devengamiento:', e)
    } finally {
      setCargandoPreview(false)
    }
  }

  const abrirModalDevengar = () => {
    const m = new Date().getMonth() + 1
    const a = new Date().getFullYear()
    setMesDevengar(m)
    setAnioDevengar(a)
    setForzarDevengar(false)
    setResultadoDevengar(null)
    setModalDevengar(true)
    cargarPreviewDevengar(m, a)
  }

  const handleEjecutarDevengamiento = async () => {
    setEjecutandoDevengado(true)
    setResultadoDevengar(null)
    try {
      const res = await fetch('/api/tesoreria/devengar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mes: mesDevengar,
          anio: anioDevengar,
          enviar_emails: enviarEmailsDevengar,
          forzar: forzarDevengar
        })
      })
      const data = await res.json()
      setResultadoDevengar(data)
      if (data.ok) {
        // Refrescar datos del dashboard
        cargarDatos()
        cargarPreviewDevengar(mesDevengar, anioDevengar)
      }
    } catch (e) {
      setResultadoDevengar({ ok: false, error: 'Error de conexión al procesar el devengamiento.' })
    } finally {
      setEjecutandoDevengado(false)
    }
  }

  // --------------------------------
  // Sumamos balanceHistorico al estado inicial
  const [stats, setStats] = useState({ activos: 0, deudaTotal: 0, deudaInactivos: 0, ingresosMes: 0, egresosMes: 0, balanceHistorico: 0 })
  const [ultimosIngresos, setUltimosIngresos] = useState([])
  const [ultimosEgresos, setUltimosEgresos] = useState([])
  const [ultimosPagos, setUltimosPagos] = useState([])
  const [cargando, setCargando] = useState(true)

  async function cargarDatos() {
    // 1. Stats Generales (Hermanos)
    const { data: hermanos } = await supabase.from('hermanos').select('saldo, activo, estado')
    let activos = 0, deudaTotal = 0, deudaInactivos = 0
    if (hermanos) {
      const hermanosActivos = hermanos.filter(h => h.activo && h.estado === 'activo')
      const hermanosInactivos = hermanos.filter(h => !h.activo || h.estado !== 'activo')
      activos = hermanosActivos.length
      deudaTotal = hermanosActivos.reduce((acc, h) => (h.saldo < 0 ? acc + Math.abs(h.saldo) : acc), 0)
      deudaInactivos = hermanosInactivos.reduce((acc, h) => (h.saldo < 0 ? acc + Math.abs(h.saldo) : acc), 0)
    }

    // 2. Lógica Financiera (Histórica y Mensual)
    const hoy = new Date()
    const inicioMes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`

    // Traemos TODO el historial (solo monto y fecha para que sea súper rápido)
    const { data: todosPagos } = await supabase.from('pagos').select('monto, fecha')
    const { data: todosIngresosV } = await supabase.from('ingresos_varios').select('monto, fecha')
    const { data: todosEgresos } = await supabase.from('egresos').select('monto, fecha')

    // A) Calculamos el Fondo Total (Caja Histórica)
    const historicoPagos = todosPagos?.reduce((acc, p) => acc + Number(p.monto), 0) || 0
    const historicoIngresosV = todosIngresosV?.reduce((acc, i) => acc + Number(i.monto), 0) || 0
    const historicoEgresos = todosEgresos?.reduce((acc, e) => acc + Number(e.monto), 0) || 0
    const balanceHistorico = (historicoPagos + historicoIngresosV) - historicoEgresos

    // B) Filtramos para calcular solo lo del Mes Actual
    const pagosMes = todosPagos?.filter(p => p.fecha >= inicioMes).reduce((acc, p) => acc + Number(p.monto), 0) || 0
    const ingresosVMes = todosIngresosV?.filter(i => i.fecha >= inicioMes).reduce((acc, i) => acc + Number(i.monto), 0) || 0
    const egresosMes = todosEgresos?.filter(e => e.fecha >= inicioMes).reduce((acc, e) => acc + Number(e.monto), 0) || 0
    
    setStats({ 
      activos, 
      deudaTotal,
      deudaInactivos,
      ingresosMes: pagosMes + ingresosVMes, 
      egresosMes,
      balanceHistorico 
    })

    // 3. Tablas de actividad reciente (Últimos 5)
    const { data: recientesIngresos } = await supabase.from('ingresos_varios').select('*').order('fecha', { ascending: false }).limit(5)
    const { data: recientesEgresos } = await supabase.from('egresos').select('*').order('fecha', { ascending: false }).limit(5)
    const { data: recientesPagos } = await supabase.from('pagos').select('id, fecha, monto, hermanos(nombre, apellido)').order('fecha', { ascending: false }).limit(5)
    
    setUltimosIngresos(recientesIngresos || [])
    setUltimosEgresos(recientesEgresos || [])
    setUltimosPagos(recientesPagos || [])
    setCargando(false)
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  const formatPesos = (monto) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(monto)
  const formatFecha = (fecha) => new Date(fecha + 'T00:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })

  if (cargando) return <p style={{ fontSize: '13px', color: '#888' }}>Calculando finanzas...</p>

  const balanceMensual = stats.ingresosMes - stats.egresosMes;

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '22px', fontWeight: '500', color: '#1a1a2e', marginBottom: '4px' }}>Dashboard de Tesorería</h1>
        <p style={{ fontSize: '13px', color: '#888' }}>Resumen financiero de {mesActual} (E.·. V.·.) y estado general del Taller.</p>
      </div>

      {/* BOTONES DE ACCIÓN DE TESORERÍA */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '2.5rem' }}>
        
        {/* BOTÓN: DEVENGAMIENTO MANUAL DE CÁPITA */}
        <button 
          onClick={abrirModalDevengar}
          style={{ 
            backgroundColor: '#1a1a2e', 
            color: '#CDA434', 
            padding: '10px 20px', 
            borderRadius: '8px', 
            border: '1px solid #CDA434', 
            cursor: 'pointer', 
            fontWeight: '600', 
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s',
            boxShadow: '0 2px 5px rgba(0,0,0,0.05)'
          }}
        >
          <CalendarClock size={16} />
          Devengamiento Manual de Cápita
        </button>

        {/* BOTÓN: NOTIFICAR ESTADOS DE CUENTA */}
        <button 
          onClick={handleEnviarRecordatorios} 
          disabled={enviando} 
          style={{ 
            backgroundColor: '#ffffff', 
            color: '#1a1a2e', 
            padding: '10px 20px', 
            borderRadius: '8px', 
            border: '1px solid #c8c5b8', 
            cursor: enviando ? 'not-allowed' : 'pointer', 
            fontWeight: '600', 
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            opacity: enviando ? 0.7 : 1,
            transition: 'all 0.2s'
          }}
        >
          <Send size={16} color="#888" />
          {enviando ? 'Enviando correos...' : 'Notificar Estados de Cuenta'}
        </button>

      </div>

      {/* MODAL DE DEVENGAMIENTO MANUAL */}
      {modalDevengar && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.65)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            maxWidth: '560px',
            width: '100%',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: '1.75rem',
            boxShadow: '0 15px 35px rgba(0,0,0,0.25)',
            position: 'relative'
          }}>
            
            {/* Header del Modal */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', borderBottom: '1px solid #f0efe9', paddingBottom: '12px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#1a1a2e', margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CalendarClock size={20} color="#CDA434" /> Devengamiento Manual de Cápita
                </h2>
                <p style={{ fontSize: '12px', color: '#666', margin: 0 }}>
                  Aplica el descuento de la cuota mensual a los hermanos activos del Cuadro Lógico.
                </p>
              </div>
              <button 
                onClick={() => setModalDevengar(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Selector de Período */}
            <div style={{ backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', borderRadius: '8px', padding: '12px 16px', marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: '600', color: '#666', marginBottom: '8px' }}>
                Período a procesar
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                <select 
                  value={mesDevengar}
                  onChange={(e) => {
                    const m = parseInt(e.target.value)
                    setMesDevengar(m)
                    cargarPreviewDevengar(m, anioDevengar)
                  }}
                  style={{ padding: '8px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid #c8c5b8', backgroundColor: '#fff', color: '#1a1a2e', outline: 'none' }}
                >
                  {meses.map((nombre, idx) => (
                    <option key={idx + 1} value={idx + 1}>{nombre}</option>
                  ))}
                </select>
                <input 
                  type="number"
                  value={anioDevengar}
                  onChange={(e) => {
                    const a = parseInt(e.target.value) || new Date().getFullYear()
                    setAnioDevengar(a)
                    cargarPreviewDevengar(mesDevengar, a)
                  }}
                  style={{ padding: '8px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid #c8c5b8', backgroundColor: '#fff', color: '#1a1a2e', outline: 'none' }}
                />
              </div>
            </div>

            {/* Estado y Diagnóstico del Mes */}
            <div style={{ marginBottom: '1.25rem' }}>
              {cargandoPreview ? (
                <div style={{ padding: '15px', textAlign: 'center', fontSize: '12px', color: '#888' }}>
                  <RefreshCw size={14} className="animate-spin" style={{ display: 'inline', marginRight: '6px' }} />
                  Verificando estado de devengamientos...
                </div>
              ) : previewInfo ? (
                <div>
                  {/* Badge de situación */}
                  {previewInfo.yaDevengados === 0 ? (
                    <div style={{ backgroundColor: '#FEF3D6', border: '1px solid #F8DCA3', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <AlertCircle size={18} color="#854F0B" />
                      <div>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: '600', color: '#854F0B' }}>
                          Mes pendiente de devengar
                        </p>
                        <p style={{ margin: 0, fontSize: '12px', color: '#633D07' }}>
                          Ningún hermano activo ha sido procesado aún para {previewInfo.nombreMes} {previewInfo.anio}.
                        </p>
                      </div>
                    </div>
                  ) : previewInfo.pendientes === 0 ? (
                    <div style={{ backgroundColor: '#EAF3DE', border: '1px solid #C8E3A8', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <CheckCircle2 size={18} color="#27500A" />
                      <div>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: '600', color: '#27500A' }}>
                          Mes ya devengado
                        </p>
                        <p style={{ margin: 0, fontSize: '12px', color: '#325C13' }}>
                          Los {previewInfo.yaDevengados} hermanos ya fueron devengados para este período.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div style={{ backgroundColor: '#E6F1FB', border: '1px solid #B5D4F4', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <AlertCircle size={18} color="#185FA5" />
                      <div>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: '600', color: '#185FA5' }}>
                          Devengamiento parcial
                        </p>
                        <p style={{ margin: 0, fontSize: '12px', color: '#0C447C' }}>
                          {previewInfo.yaDevengados} ya procesados, restan {previewInfo.pendientes} por devengar.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Resumen de números */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', textAlign: 'center' }}>
                    <div style={{ backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', padding: '8px', borderRadius: '6px' }}>
                      <p style={{ margin: 0, fontSize: '11px', color: '#888' }}>Activos</p>
                      <p style={{ margin: '4px 0 0', fontSize: '15px', fontWeight: '600', color: '#1a1a2e' }}>{previewInfo.totalActivos}</p>
                    </div>
                    <div style={{ backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', padding: '8px', borderRadius: '6px' }}>
                      <p style={{ margin: 0, fontSize: '11px', color: '#888' }}>Exentos</p>
                      <p style={{ margin: '4px 0 0', fontSize: '15px', fontWeight: '600', color: '#854F0B' }}>{previewInfo.exentos}</p>
                    </div>
                    <div style={{ backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', padding: '8px', borderRadius: '6px' }}>
                      <p style={{ margin: 0, fontSize: '11px', color: '#888' }}>Ya Procesados</p>
                      <p style={{ margin: '4px 0 0', fontSize: '15px', fontWeight: '600', color: '#3B6D11' }}>{previewInfo.yaDevengados}</p>
                    </div>
                    <div style={{ backgroundColor: '#fafaf8', border: '1px solid #e8e6e0', padding: '8px', borderRadius: '6px' }}>
                      <p style={{ margin: 0, fontSize: '11px', color: '#888' }}>A Devengar</p>
                      <p style={{ margin: '4px 0 0', fontSize: '15px', fontWeight: '600', color: '#A32D2D' }}>{forzarDevengar ? (previewInfo.totalActivos - previewInfo.exentos) : previewInfo.pendientes}</p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Opciones Adicionales */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '1.5rem', padding: '12px 14px', backgroundColor: '#fafaf8', borderRadius: '8px', border: '1px solid #e8e6e0' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#1a1a2e', cursor: 'pointer' }}>
                <input 
                  type="checkbox"
                  checked={enviarEmailsDevengar}
                  onChange={(e) => setEnviarEmailsDevengar(e.target.checked)}
                  style={{ cursor: 'pointer' }}
                />
                <span>Enviar aviso por correo a cada hermano con email registrado</span>
              </label>

              {previewInfo?.yaDevengados > 0 && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#A32D2D', cursor: 'pointer', fontWeight: '500' }}>
                  <input 
                    type="checkbox"
                    checked={forzarDevengar}
                    onChange={(e) => setForzarDevengar(e.target.checked)}
                    style={{ cursor: 'pointer' }}
                  />
                  <span>Forzar re-devengamiento (procesar incluso a los ya devengados)</span>
                </label>
              )}
            </div>

            {/* Resultado si se acaba de ejecutar */}
            {resultadoDevengar && (
              <div style={{ 
                backgroundColor: resultadoDevengar.ok ? '#EAF3DE' : '#FCEBEB', 
                color: resultadoDevengar.ok ? '#27500A' : '#791F1F',
                border: `1px solid ${resultadoDevengar.ok ? '#C8E3A8' : '#F8D7D7'}`,
                padding: '12px 16px',
                borderRadius: '8px',
                fontSize: '13px',
                marginBottom: '1.25rem'
              }}>
                <p style={{ margin: '0 0 6px', fontWeight: '600' }}>
                  {resultadoDevengar.ok ? '¡Operación finalizada con éxito!' : 'Error al procesar devengamiento'}
                </p>
                <p style={{ margin: 0 }}>
                  {resultadoDevengar.mensaje || resultadoDevengar.error}
                </p>
                {resultadoDevengar.errores?.length > 0 && (
                  <ul style={{ margin: '8px 0 0', paddingLeft: '20px', fontSize: '12px' }}>
                    {resultadoDevengar.errores.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Botones de Acción */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setModalDevengar(false)}
                disabled={ejecutandoDevengado}
                style={{
                  padding: '9px 18px',
                  borderRadius: '6px',
                  border: '1px solid #c8c5b8',
                  backgroundColor: '#ffffff',
                  color: '#666',
                  fontSize: '13px',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                Cerrar
              </button>

              <button
                type="button"
                onClick={handleEjecutarDevengamiento}
                disabled={ejecutandoDevengado || (previewInfo && !forzarDevengar && previewInfo.pendientes === 0)}
                style={{
                  padding: '9px 20px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: '#1a1a2e',
                  color: '#CDA434',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: ejecutandoDevengado || (previewInfo && !forzarDevengar && previewInfo.pendientes === 0) ? 'not-allowed' : 'pointer',
                  opacity: ejecutandoDevengado || (previewInfo && !forzarDevengar && previewInfo.pendientes === 0) ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <CalendarClock size={16} />
                {ejecutandoDevengado ? 'Devengando cápitas...' : 'Confirmar y Devengar'}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* GRID DE TARJETAS ACTUALIZADO CON FONDO TOTAL */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <Tarjeta label="Fondo en Caja (Total)" valor={formatPesos(stats.balanceHistorico)} color="#1a1a2e" />
        <Tarjeta label="Hermanos Activos" valor={stats.activos} color="#1a1a2e" />
        <Tarjeta
          label="Deuda a Recuperar"
          valor={formatPesos(stats.deudaTotal)}
          color="#A32D2D"
          subtitulo={stats.deudaInactivos > 0 ? `+ ${formatPesos(stats.deudaInactivos)} en bajas/inactivos` : null}
        />
        <Tarjeta label="Ingresos del Mes" valor={formatPesos(stats.ingresosMes)} color="#3B6D11" />
        <Tarjeta label="Egresos del Mes" valor={formatPesos(stats.egresosMes)} color="#A32D2D" />
        <Tarjeta label="Balance del Mes" valor={formatPesos(balanceMensual)} color={balanceMensual >= 0 ? '#3B6D11' : '#A32D2D'} />
      </div>

      {/* BLOQUE DE ACTIVIDAD RECIENTE */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
        
        {/* TABLA: Últimos Pagos de Cápitas */}
        <div style={{ backgroundColor: '#ffffff', border: '0.5px solid #e8e6e0', borderRadius: '12px', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem', marginTop: 0 }}>Últimos Pagos de Cápitas</h3>
          {ultimosPagos.length === 0 ? (
            <p style={{ fontSize: '12px', color: '#aaa' }}>Sin movimientos recientes.</p>
          ) : (
            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
              <tbody>
                {ultimosPagos.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '0.5px solid #f0efe9' }}>
                    <td style={{ padding: '8px 0', color: '#888', width: '40px' }}>{formatFecha(p.fecha)}</td>
                    <td style={{ padding: '8px', color: '#1a1a2e', fontWeight: '500' }}>{p.hermanos?.apellido}, {p.hermanos?.nombre}</td>
                    <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: '600', color: '#3B6D11' }}>{formatPesos(p.monto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* TABLA: Últimos Ingresos Varios */}
        <div style={{ backgroundColor: '#ffffff', border: '0.5px solid #e8e6e0', borderRadius: '12px', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem', marginTop: 0 }}>Últimos Ingresos Varios</h3>
          {ultimosIngresos.length === 0 ? (
            <p style={{ fontSize: '12px', color: '#aaa' }}>Sin movimientos recientes.</p>
          ) : (
            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
              <tbody>
                {ultimosIngresos.map((i) => (
                  <tr key={i.id} style={{ borderBottom: '0.5px solid #f0efe9' }}>
                    <td style={{ padding: '8px 0', color: '#888', width: '40px' }}>{formatFecha(i.fecha)}</td>
                    <td style={{ padding: '8px', color: '#1a1a2e' }}>{i.descripcion}</td>
                    <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: '600', color: '#3B6D11' }}>{formatPesos(i.monto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* TABLA: Últimos Egresos */}
        <div style={{ backgroundColor: '#ffffff', border: '0.5px solid #e8e6e0', borderRadius: '12px', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem', marginTop: 0 }}>Últimos Egresos</h3>
          {ultimosEgresos.length === 0 ? (
            <p style={{ fontSize: '12px', color: '#aaa' }}>Sin movimientos recientes.</p>
          ) : (
            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
              <tbody>
                {ultimosEgresos.map((e) => (
                  <tr key={e.id} style={{ borderBottom: '0.5px solid #f0efe9' }}>
                    <td style={{ padding: '8px 0', color: '#888', width: '40px' }}>{formatFecha(e.fecha)}</td>
                    <td style={{ padding: '8px', color: '#1a1a2e' }}>{e.descripcion}</td>
                    <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: '600', color: '#A32D2D' }}>- {formatPesos(e.monto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

      </div>
    </div>
  )
}

function Tarjeta({ label, valor, color, subtitulo = null }) {
  return (
    <div style={{ backgroundColor: '#ffffff', border: '0.5px solid #e8e6e0', borderRadius: '12px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <p style={{ fontSize: '12px', color: '#888', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>{label}</p>
      <p style={{ fontSize: '24px', fontWeight: '600', color: color, margin: 0 }}>{valor}</p>
      {subtitulo && <p style={{ fontSize: '11px', color: '#888', margin: 0 }}>{subtitulo}</p>}
    </div>
  )
}
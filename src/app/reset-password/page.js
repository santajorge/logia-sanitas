'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

export default function ResetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setExito('')

    if (password.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (password !== confirmar) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setCargando(true)
    const { error: errUpdate } = await supabase.auth.updateUser({ password })

    if (errUpdate) {
      setError('El enlace venció o es inválido. Solicitá uno nuevo desde el ingreso.')
      setCargando(false)
      return
    }

    setExito('¡Contraseña actualizada correctamente! Redirigiendo al ingreso...')
    await supabase.auth.signOut()
    setTimeout(() => {
      router.push('/login')
    }, 1500)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#1C1C1C', padding: '1.5rem', fontFamily: 'var(--font-montserrat), system-ui, sans-serif' }}>
      <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
        <Image
          src="/logo-sanitas.png"
          alt="Logo Logia Sanitas Sanitatum"
          width={110}
          height={110}
          style={{ objectFit: 'contain', marginBottom: '1rem', display: 'block', margin: '0 auto' }}
          priority
        />
        <p style={{ fontSize: '14px', color: '#F5F5F5', fontWeight: '500', margin: 0 }}>
          Restablecer Contraseña
        </p>
        <p style={{ fontSize: '12px', color: '#b5b2a6', margin: '6px 0 0' }}>
          Ingresá tu nueva contraseña para el Área Reservada
        </p>
      </div>

      <div style={{ backgroundColor: '#2a2a2a', padding: '2.25rem', borderRadius: '12px', width: '100%', maxWidth: '380px', border: '1px solid #CDA434', boxSizing: 'border-box' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {error && (
            <div role="alert" style={{ backgroundColor: '#3a1c1c', color: '#f3a4a4', padding: '0.75rem', borderRadius: '8px', fontSize: '13px', textAlign: 'center', border: '1px solid #e88e8e' }}>
              {error}
            </div>
          )}
          {exito && (
            <div role="status" style={{ backgroundColor: '#1d3317', color: '#bfe6a8', padding: '0.75rem', borderRadius: '8px', fontSize: '13px', textAlign: 'center', border: '1px solid #6ba34a' }}>
              {exito}
            </div>
          )}

          <div>
            <label htmlFor="new-password" style={{ display: 'block', fontSize: '12px', color: '#CDA434', marginBottom: '8px' }}>
              Nueva Contraseña (mín. 8 caracteres)
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #555', backgroundColor: '#1C1C1C', color: '#F5F5F5', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }}
              required
            />
          </div>

          <div>
            <label htmlFor="confirm-password" style={{ display: 'block', fontSize: '12px', color: '#CDA434', marginBottom: '8px' }}>
              Confirmar Contraseña
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
              placeholder="••••••••"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #555', backgroundColor: '#1C1C1C', color: '#F5F5F5', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }}
              required
            />
          </div>

          <button
            type="submit"
            disabled={cargando}
            style={{ backgroundColor: '#CDA434', color: '#1C1C1C', padding: '12px', borderRadius: '6px', border: 'none', fontSize: '14px', fontWeight: '600', cursor: cargando ? 'not-allowed' : 'pointer', opacity: cargando ? 0.7 : 1 }}
          >
            {cargando ? 'Actualizando...' : 'Guardar nueva contraseña'}
          </button>

          <Link href="/login" style={{ textAlign: 'center', fontSize: '12px', color: '#b5b2a6', textDecoration: 'underline' }}>
            Volver al ingreso
          </Link>
        </form>
      </div>
    </div>
  )
}

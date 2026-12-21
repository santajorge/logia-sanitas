'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Eye, EyeOff } from 'lucide-react'
import { supabase } from '@/lib/supabase'

function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tokenHash = searchParams.get('token_hash')
  const otpType = searchParams.get('type') || 'recovery'
  const code = searchParams.get('code')

  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [mostrarClave, setMostrarClave] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')

  // Si llega un ?code=... (flujo PKCE estándar de Supabase), intercambiamos la sesión
  useEffect(() => {
    if (!code) return
    supabase.auth.exchangeCodeForSession(code).then(({ error: errCode }) => {
      if (errCode) {
        setError('El enlace venció o ya fue utilizado. Solicitá uno nuevo desde el ingreso o a Secretaría.')
      }
    })
  }, [code])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setExito('')

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (password !== confirmar) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setCargando(true)

    try {
      // Si llegó por nuestro enlace de Resend (?token_hash=...), validamos el OTP recién al confirmar
      // (así los antivirus / pre-scanners de email nunca consumen el enlace antes que el hermano)
      if (tokenHash) {
        const { error: errOtp } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: otpType === 'invite' ? 'invite' : 'recovery',
        })

        if (errOtp) {
          setError('El enlace venció o ya fue utilizado. Pedí un nuevo enlace desde "¿Olvidaste tu contraseña?" o a Secretaría.')
          setCargando(false)
          return
        }
      }

      const { error: errUpdate } = await supabase.auth.updateUser({ password })

      if (errUpdate) {
        setError('No se pudo actualizar la contraseña. El enlace puede haber expirado; solicitá uno nuevo.')
        setCargando(false)
        return
      }

      setExito('¡Contraseña configurada correctamente! Redirigiendo al ingreso...')
      await supabase.auth.signOut()
      setTimeout(() => {
        router.push('/login')
      }, 1600)
    } catch {
      setError('Error de conexión al guardar la contraseña. Intentá nuevamente.')
      setCargando(false)
    }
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
        <p style={{ fontSize: '15px', color: '#F5F5F5', fontWeight: '600', margin: 0 }}>
          Configurar Contraseña
        </p>
        <p style={{ fontSize: '12px', color: '#b5b2a6', margin: '6px 0 0' }}>
          Elegí tu contraseña personal para el Área Reservada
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
            <div style={{ position: 'relative' }}>
              <input
                id="new-password"
                type={mostrarClave ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ width: '100%', padding: '10px 40px 10px 12px', borderRadius: '6px', border: '1px solid #555', backgroundColor: '#1C1C1C', color: '#F5F5F5', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }}
                required
              />
              <button
                type="button"
                onClick={() => setMostrarClave((v) => !v)}
                aria-label={mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#9e9b8e', cursor: 'pointer', padding: '4px', display: 'flex' }}
              >
                {mostrarClave ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirm-password" style={{ display: 'block', fontSize: '12px', color: '#CDA434', marginBottom: '8px' }}>
              Confirmar Contraseña
            </label>
            <input
              id="confirm-password"
              type={mostrarClave ? 'text' : 'password'}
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
            {cargando ? 'Guardando...' : 'Guardar contraseña'}
          </button>

          <Link href="/login" style={{ textAlign: 'center', fontSize: '12px', color: '#b5b2a6', textDecoration: 'underline' }}>
            Volver al ingreso
          </Link>
        </form>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', backgroundColor: '#1C1C1C' }} />}>
      <ResetPasswordForm />
    </Suspense>
  )
}

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Eye, EyeOff } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function Login() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mostrarPassword, setMostrarPassword] = useState(false)
  const [modoRecuperar, setModoRecuperar] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [cargando, setCargando] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setExito('')
    setCargando(true)

    if (modoRecuperar) {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      })

      if (resetError) {
        setError('No pudimos enviar el correo de recuperación. Verificá la dirección e intentá nuevamente.')
      } else {
        setExito('Te enviamos un enlace a tu correo electrónico para restablecer tu contraseña.')
      }
      setCargando(false)
      return
    }

    // 1. Supabase valida el email y la contraseña reales y establece las cookies SSR
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (authError || !authData?.user) {
      setError('Credenciales incorrectas. Verificá tu correo y contraseña.')
      setCargando(false)
      return
    }

    // 2. Verificamos que el hermano esté activo en el Cuadro Lógico
    const { data: hermano } = await supabase
      .from('hermanos')
      .select('activo, estado')
      .eq('user_id', authData.user.id)
      .single()

    if (!hermano || !hermano.activo || hermano.estado !== 'activo') {
      await supabase.auth.signOut()
      setError('Tu cuenta no se encuentra activa en el Cuadro Lógico. Consultá con Secretaría.')
      setCargando(false)
      return
    }

    // 3. Señalamos al panel que muestre la animación de las Puertas del Templo abriéndose
    try {
      window.sessionStorage.setItem('sanitas_mostrar_puertas', '1')
    } catch {
      // Ignorable si sessionStorage está restringido
    }

    router.push('/panel')
    router.refresh()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#1C1C1C', padding: '1.5rem', fontFamily: 'var(--font-montserrat), system-ui, sans-serif' }}>
      
      <div style={{ width: '100%', maxWidth: '380px', marginBottom: '1rem' }}>
        <Link href="/" style={{ fontSize: '12px', color: '#b5b2a6', textDecoration: 'none' }}>
          ← Volver a la web pública
        </Link>
      </div>

      <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
        <Image
          src="/logo-sanitas.png"
          alt="Logo Logia Sanitas Sanitatum"
          width={130}
          height={130}
          style={{ objectFit: 'contain', marginBottom: '1rem', display: 'block', margin: '0 auto' }}
          priority
        />
        <p style={{ fontSize: '11px', color: '#CDA434', letterSpacing: '0.2em', marginBottom: '4px' }}>
          A L.·.G.·.D.·.G.·.A.·.D.·.U.·.
        </p>
        <p style={{ fontSize: '14px', color: '#F5F5F5', fontWeight: '500', margin: 0 }}>
          Logia Sanitas Sanitatum N°763
        </p>
        <p style={{ fontSize: '11px', color: '#b5b2a6', margin: '4px 0 0' }}>
          {modoRecuperar ? 'Recuperación de acceso' : 'Área reservada'}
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
            <label htmlFor="login-email" style={{ display: 'block', fontSize: '12px', color: '#CDA434', marginBottom: '8px' }}>
              Correo Electrónico
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #555', backgroundColor: '#1C1C1C', color: '#F5F5F5', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }}
              required
            />
          </div>

          {!modoRecuperar && (
            <div>
              <label htmlFor="login-password" style={{ display: 'block', fontSize: '12px', color: '#CDA434', marginBottom: '8px' }}>
                Contraseña
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={mostrarPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ width: '100%', padding: '10px 40px 10px 12px', borderRadius: '6px', border: '1px solid #555', backgroundColor: '#1C1C1C', color: '#F5F5F5', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarPassword((v) => !v)}
                  aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#9e9b8e',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {mostrarPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            style={{ marginTop: '0.25rem', backgroundColor: '#CDA434', color: '#1C1C1C', padding: '12px', borderRadius: '6px', border: 'none', fontSize: '14px', fontWeight: '600', cursor: cargando ? 'not-allowed' : 'pointer', transition: 'background-color 0.2s', opacity: cargando ? 0.7 : 1 }}
          >
            {cargando
              ? modoRecuperar
                ? 'Enviando enlace...'
                : 'Autenticando...'
              : modoRecuperar
                ? 'Enviar enlace de recuperación'
                : 'Ingresar al Templo'}
          </button>

          <button
            type="button"
            onClick={() => {
              setModoRecuperar((v) => !v)
              setError('')
              setExito('')
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#b5b2a6',
              fontSize: '12px',
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: '4px 0 0',
            }}
          >
            {modoRecuperar ? '← Volver a iniciar sesión' : '¿Olvidaste tu contraseña?'}
          </button>
        </form>
      </div>
    </div>
  )
}

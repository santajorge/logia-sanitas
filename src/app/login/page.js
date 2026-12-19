'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

export default function Login() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setCargando(true)

    // 1. Supabase valida el email y la contraseña reales y establece las cookies SSR
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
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

    // 3. Redirigimos al panel central
    router.push('/panel')
    router.refresh()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#1C1C1C', fontFamily: "'Montserrat', sans-serif" }}>
      
      <div style={{ width: '100%', maxWidth: '360px', marginBottom: '1rem' }}>
        <Link href="/" style={{ fontSize: '12px', color: '#9e9b8e', textDecoration: 'none' }}>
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
        />
        <p style={{ fontSize: '11px', color: '#CDA434', letterSpacing: '0.2em', marginBottom: '4px' }}>
          A L.·.G.·.D.·.G.·.A.·.D.·.U.·.
        </p>
        <p style={{ fontSize: '14px', color: '#F5F5F5', fontWeight: '500', margin: 0 }}>
          Logia Sanitas Sanitatum N°763
        </p>
        <p style={{ fontSize: '11px', color: '#9e9b8e', margin: '4px 0 0' }}>
          Área reservada
        </p>
      </div>

      <div style={{ backgroundColor: '#2a2a2a', padding: '2.5rem', borderRadius: '12px', width: '100%', maxWidth: '360px', border: '1px solid #CDA434' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {error && (
            <div style={{ backgroundColor: '#3a1c1c', color: '#e88e8e', padding: '0.75rem', borderRadius: '8px', fontSize: '13px', textAlign: 'center', border: '1px solid #e88e8e' }}>
              {error}
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#CDA434', marginBottom: '8px' }}>Correo Electrónico</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #555', backgroundColor: '#1C1C1C', color: '#F5F5F5', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#CDA434', marginBottom: '8px' }}>Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #555', backgroundColor: '#1C1C1C', color: '#F5F5F5', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }}
              required
            />
          </div>

          <button
            type="submit"
            disabled={cargando}
            style={{ marginTop: '0.5rem', backgroundColor: '#CDA434', color: '#1C1C1C', padding: '12px', borderRadius: '6px', border: 'none', fontSize: '14px', fontWeight: '600', cursor: cargando ? 'not-allowed' : 'pointer', transition: 'background-color 0.2s', opacity: cargando ? 0.7 : 1 }}
          >
            {cargando ? 'Autenticando...' : 'Ingresar al Templo'}
          </button>
        </form>
      </div>
    </div>
  )
}
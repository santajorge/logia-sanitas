'use client'

import { createContext, useContext, useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [cargandoAuth, setCargandoAuth] = useState(true)
  const [mostrarPuertas, setMostrarPuertas] = useState(false)

  useEffect(() => {
    let mounted = true
    let timerId = null

    const desdeLogin =
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem('sanitas_mostrar_puertas') === '1'
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const animarPuertas = desdeLogin && !reduceMotion
    if (desdeLogin && typeof window !== 'undefined') {
      window.sessionStorage.removeItem('sanitas_mostrar_puertas')
    }

    async function cargarPerfil() {
      if (mounted && animarPuertas) {
        setMostrarPuertas(true)
      }

      const inicio = Date.now()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const { data: hermano } = await supabase
          .from('hermanos')
          .select('*')
          .eq('user_id', user.id)
          .single()

        if (mounted && hermano && hermano.activo && hermano.estado === 'activo') {
          setUsuario(hermano)
        } else if (mounted) {
          await supabase.auth.signOut()
          setUsuario(null)
        }
      }

      if (!mounted) return

      if (animarPuertas) {
        const transcurrido = Date.now() - inicio
        const restante = Math.max(0, 2600 - transcurrido)
        timerId = setTimeout(() => {
          if (mounted) {
            setCargandoAuth(false)
            setMostrarPuertas(false)
          }
        }, restante)
      } else {
        setCargandoAuth(false)
      }
    }

    cargarPerfil()

    return () => {
      mounted = false
      if (timerId) clearTimeout(timerId)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ usuario, cargandoAuth, mostrarPuertas }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

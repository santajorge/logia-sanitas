'use client'

import { createContext, useContext, useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [cargandoAuth, setCargandoAuth] = useState(true)

  useEffect(() => {
    let mounted = true

    async function cargarPerfil() {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        // Traemos todos los datos del hermano logueado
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
      
      // Mantenemos tu temporizador para que se vea la animación del Templo
      setTimeout(() => {
        if (mounted) setCargandoAuth(false)
      }, 2800)
    }

    cargarPerfil()

    return () => {
      mounted = false
    }
  }, [])

  return (
    <AuthContext.Provider value={{ usuario, cargandoAuth }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
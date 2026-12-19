'use client'

import { supabase } from '@/lib/supabase'

export default function BotonLogout() {
  async function handleLogout() {
    try {
      await supabase.auth.signOut()
    } catch (e) {
      console.error('Error al cerrar sesión local:', e)
    }
    await fetch('/api/auth/logout', { method: 'POST' })
    window.location.href = '/login'
  }

  return (
    <button 
      onClick={handleLogout} 
      style={{
        width: '100%', textAlign: 'left', padding: '0.6rem 1.25rem',
        fontSize: '14px', color: '#A32D2D', background: 'transparent',
        border: 'none', cursor: 'pointer', marginTop: '1rem'
      }}
    >
      Cerrar sesión
    </button>
  )
}

import { createBrowserClient } from '@supabase/ssr'

let browserClient = null

export function getSupabaseBrowserClient() {
  if (!browserClient) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    browserClient = createBrowserClient(supabaseUrl, supabaseKey)
  }
  return browserClient
}

export const supabase = new Proxy(
  {},
  {
    get(_target, prop) {
      const instance = getSupabaseBrowserClient()
      const value = instance[prop]
      return typeof value === 'function' ? value.bind(instance) : value
    },
  }
)

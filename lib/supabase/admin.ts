import { createClient, SupabaseClient } from '@supabase/supabase-js'

// ⚠️ SECURITY NOTICE:
// This file is strictly for server-side environments (API routes, Webhooks, Server Actions).
// It initializes the Supabase client with the privileged SUPABASE_SERVICE_ROLE_KEY.
// Under no circumstances should this client be exposed to client-side bundles.

let _cachedAdminClient: SupabaseClient | null = null

export function getSupabaseAdmin(): SupabaseClient {
  if (_cachedAdminClient) {
    return _cachedAdminClient
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL environment variable.')
  }

  if (!serviceKey) {
    // Fail safely: Never silently fall back to anon key for administrative tasks.
    // Allow stub instantiation during static build evaluation if invoked.
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      return createClient(url, 'stub-key-for-static-build-only')
    }
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY: Privileged operations cannot proceed.')
  }

  _cachedAdminClient = createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  return _cachedAdminClient
}

// Lazy proxy export to prevent crashes during static route collection while enforcing security
export const supabaseAdmin = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getSupabaseAdmin()
    const value = Reflect.get(client, prop)
    return typeof value === 'function' ? value.bind(client) : value
  },
})

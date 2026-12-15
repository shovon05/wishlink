import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'

let cachedBrowserClient: SupabaseClient | null = null

export function createClient(): SupabaseClient {
  if (typeof window !== 'undefined' && cachedBrowserClient) {
    return cachedBrowserClient
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      return createBrowserClient(
        'https://placeholder-project.supabase.co',
        'placeholder-anon-key'
      )
    }
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables.'
    )
  }

  const client = createBrowserClient(url, anonKey, {
    auth: {
      experimental: { passkey: true },
    },
  })

  if (typeof window !== 'undefined') {
    cachedBrowserClient = client
  }

  return client
}

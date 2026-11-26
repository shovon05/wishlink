import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const AUTH_TIMEOUT_MS = 3500
const MFA_TIMEOUT_MS = 2500

async function safeWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<{ value: T | null; failed: boolean }> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const wrapped = promise.then(
      (value) => ({ value, failed: false }),
      () => ({ value: null, failed: true })
    )
    const timeout = new Promise<{ value: null; failed: true }>((resolve) => {
      timer = setTimeout(() => resolve({ value: null, failed: true }), timeoutMs)
    })
    return await Promise.race([wrapped, timeout])
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer)
    }
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname.startsWith('/auth/')) {
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const isProtectedRoute =
    pathname.startsWith('/dashboard') || pathname.startsWith('/onboarding')
  const isAuthEntryRoute = pathname === '/' || pathname.startsWith('/login')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'))

  // Fast-path when env is unconfigured or the visitor has no Supabase session cookie
  if (!supabaseUrl || !supabaseAnonKey || !hasSupabaseCookie) {
    if (isProtectedRoute) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    return supabaseResponse
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  const userResult = await safeWithTimeout(supabase.auth.getUser(), AUTH_TIMEOUT_MS)

  if (userResult.failed) {
    if (isProtectedRoute) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    return supabaseResponse
  }

  const user = userResult.value?.data?.user ?? null

  if (!user) {
    if (isProtectedRoute) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    return supabaseResponse
  }

  if (isProtectedRoute || isAuthEntryRoute) {
    const mfaResult = await safeWithTimeout(
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      MFA_TIMEOUT_MS
    )
    const mfaData = mfaResult.value?.data
    const requiresMfa =
      mfaData?.nextLevel === 'aal2' && mfaData?.currentLevel !== 'aal2'

    if (isProtectedRoute) {
      if (requiresMfa) {
        const url = request.nextUrl.clone()
        url.pathname = '/mfa-challenge'
        return NextResponse.redirect(url)
      }
    } else if (isAuthEntryRoute) {
      const url = request.nextUrl.clone()
      url.pathname = requiresMfa ? '/mfa-challenge' : '/dashboard'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|icon\\.svg|sitemap\\.xml|robots\\.txt|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

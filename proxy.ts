import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { getSafeNextPath } from '@/lib/url-utils'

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

function buildLoginRedirectUrl(
  request: NextRequest,
  includeNext: boolean,
  errorCode?: string
): URL {
  const url = new URL('/login', request.url)
  if (includeNext) {
    const intendedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`
    if (intendedPath && intendedPath !== '/dashboard') {
      url.searchParams.set('next', intendedPath)
    }
  }
  if (errorCode) {
    url.searchParams.set('error', errorCode)
  }
  return url
}

function redirectWithSessionCookies(
  targetUrl: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(targetUrl)
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie)
  })
  return redirectResponse
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl

  if (pathname.startsWith('/auth/')) {
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const isProtectedRoute =
    pathname.startsWith('/dashboard') || pathname.startsWith('/onboarding')
  const allowSignedInHome = pathname === '/' && searchParams.get('home') === '1'
  const isAuthEntryRoute = (pathname === '/' && !allowSignedInHome) || pathname.startsWith('/login')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'))

  if (!supabaseUrl || !supabaseAnonKey || !hasSupabaseCookie) {
    if (isProtectedRoute) {
      return NextResponse.redirect(buildLoginRedirectUrl(request, true))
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
      return redirectWithSessionCookies(
        buildLoginRedirectUrl(request, true, 'session_timeout'),
        supabaseResponse
      )
    }
    return supabaseResponse
  }

  const user = userResult.value?.data?.user ?? null

  if (!user) {
    if (isProtectedRoute) {
      return redirectWithSessionCookies(buildLoginRedirectUrl(request, true), supabaseResponse)
    }
    return supabaseResponse
  }

  if (isProtectedRoute || isAuthEntryRoute) {
    const mfaResult = await safeWithTimeout(
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      MFA_TIMEOUT_MS
    )

    // Fail closed on MFA verification timeout/error
    if (mfaResult.failed || mfaResult.value?.error) {
      if (isProtectedRoute) {
        const challengeUrl = new URL('/mfa-challenge', request.url)
        const intended = `${pathname}${request.nextUrl.search}`
        if (intended && intended !== '/dashboard') {
          challengeUrl.searchParams.set('next', intended)
        }
        return redirectWithSessionCookies(challengeUrl, supabaseResponse)
      }
      return supabaseResponse
    }

    const mfaData = mfaResult.value?.data
    const requiresMfa =
      mfaData?.nextLevel === 'aal2' && mfaData?.currentLevel !== 'aal2'

    if (isProtectedRoute) {
      if (requiresMfa) {
        const url = new URL('/mfa-challenge', request.url)
        const intended = `${pathname}${request.nextUrl.search}`
        if (intended && intended !== '/dashboard') {
          url.searchParams.set('next', intended)
        }
        return redirectWithSessionCookies(url, supabaseResponse)
      }
    } else if (isAuthEntryRoute) {
      const targetNext = pathname.startsWith('/login')
        ? getSafeNextPath(searchParams.get('next'))
        : '/dashboard'
      const url = new URL(requiresMfa ? '/mfa-challenge' : targetNext, request.url)
      if (requiresMfa && targetNext !== '/dashboard') {
        url.searchParams.set('next', targetNext)
      }
      return redirectWithSessionCookies(url, supabaseResponse)
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|icon\\.svg|sitemap\\.xml|robots\\.txt|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

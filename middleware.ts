import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const isProtectedRoute =
    request.nextUrl.pathname.startsWith('/dashboard') ||
    request.nextUrl.pathname.startsWith('/onboarding')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    if (isProtectedRoute) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    return supabaseResponse
  }

  // Create Supabase Middleware Client
  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Verify current user session and MFA level
  const { data: { user } } = await supabase.auth.getUser()
  const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

  if (isProtectedRoute) {
    if (!user) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }

    if (mfaData?.nextLevel === 'aal2' && mfaData?.currentLevel !== 'aal2') {
      const url = request.nextUrl.clone()
      url.pathname = '/mfa-challenge'
      return NextResponse.redirect(url)
    }
  }

  if (user) {
    if (mfaData?.nextLevel === 'aal2' && mfaData?.currentLevel !== 'aal2') {
      if (request.nextUrl.pathname.startsWith('/login') || request.nextUrl.pathname === '/') {
        const url = request.nextUrl.clone()
        url.pathname = '/mfa-challenge'
        return NextResponse.redirect(url)
      }
    } else {
      if (request.nextUrl.pathname.startsWith('/login') || request.nextUrl.pathname === '/') {
        const url = request.nextUrl.clone()
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
      }
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

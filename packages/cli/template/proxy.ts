import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'
import { hasText } from './lib/text'

export function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request)

  if (!hasText(sessionCookie)) {
    return NextResponse.redirect(new URL('/admin/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/((?!login|signup|reset-password|two-factor|setup-2fa).*)'],
}

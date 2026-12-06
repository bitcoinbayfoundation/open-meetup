import { auth } from '@/lib/auth'
import { requireAdminApi, requireUserAdminApi } from '@/lib/require-admin'
import { toNextJsHandler } from 'better-auth/next-js'
import { NextResponse } from 'next/server'

const ACCOUNT_MANAGEMENT_PREFIX = '/api/auth/admin/'
const API_KEY_MANAGEMENT_PREFIX = '/api/auth/api-key/'
const STOP_IMPERSONATING_PATH = '/api/auth/admin/stop-impersonating'

const handlers = toNextJsHandler(auth)

async function authorizePluginRoute(request: Request) {
  const pathname = new URL(request.url).pathname

  if (pathname === STOP_IMPERSONATING_PATH) return null

  if (pathname.startsWith(ACCOUNT_MANAGEMENT_PREFIX)) {
    return (await requireUserAdminApi()) ? null : unauthorized()
  }

  if (pathname.startsWith(API_KEY_MANAGEMENT_PREFIX)) {
    return (await requireAdminApi()) ? null : unauthorized()
  }

  return null
}

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

export async function GET(request: Request) {
  return (await authorizePluginRoute(request)) ?? handlers.GET(request)
}

export async function POST(request: Request) {
  return (await authorizePluginRoute(request)) ?? handlers.POST(request)
}

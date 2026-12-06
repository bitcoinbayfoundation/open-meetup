import 'server-only'

import { auth, isStaffEmail } from './auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { pool } from './db'
import { log } from './logger'

const logger = log('admin-auth')

interface StaffUser {
  email: string
  emailVerified: boolean
  twoFactorEnabled: boolean
  role: string | null
}

async function getStaffSession() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null

  const { rows } = await pool.query<StaffUser>(
    `SELECT email, "emailVerified", "twoFactorEnabled", role
     FROM "user"
     WHERE id = $1`,
    [session.user.id],
  )

  return { session, user: rows[0] ?? null }
}

function hasStaffIdentity(user: StaffUser | null): user is StaffUser {
  return Boolean(user?.emailVerified && isStaffEmail(user.email))
}

export function hasAdminRole(role: string | null | undefined): boolean {
  return role?.split(',').some((value) => value.trim() === 'admin') ?? false
}

async function requireStaff(requireAdminRole = false) {
  const staff = await getStaffSession()
  if (!staff) {
    logger.warn('requireStaff: no session, redirecting to login')
    redirect('/admin/login')
  }

  if (!hasStaffIdentity(staff.user)) {
    logger.warn('requireStaff: user is not verified staff', {
      userId: staff.session.user.id,
    })
    redirect('/admin/login')
  }

  if (!staff.user.twoFactorEnabled) {
    logger.warn('requireStaff: 2FA not enabled, redirecting to setup', {
      userId: staff.session.user.id,
    })
    redirect('/admin/setup-2fa')
  }

  if (requireAdminRole && !hasAdminRole(staff.user.role)) {
    logger.warn('requireStaff: admin role required', {
      userId: staff.session.user.id,
    })
    redirect('/admin')
  }

  return staff.session
}

export async function requireAdmin() {
  return requireStaff()
}

export async function requireUserAdmin() {
  return requireStaff(true)
}

/**
 * API route version — returns session or null (no redirects).
 * Requires a verified staff email and 2FA.
 */
async function requireStaffApi(requireAdminRole = false) {
  const staff = await getStaffSession()
  if (!staff) {
    logger.warn('requireStaffApi: no session')
    return null
  }

  if (!hasStaffIdentity(staff.user)) {
    logger.warn('requireStaffApi: user is not verified staff', {
      userId: staff.session.user.id,
    })
    return null
  }

  if (!staff.user.twoFactorEnabled) {
    logger.warn('requireStaffApi: 2FA not enabled', {
      userId: staff.session.user.id,
    })
    return null
  }

  if (requireAdminRole && !hasAdminRole(staff.user.role)) {
    logger.warn('requireStaffApi: admin role required', {
      userId: staff.session.user.id,
    })
    return null
  }

  return staff.session
}

export async function requireAdminApi() {
  return requireStaffApi()
}

export async function requireUserAdminApi() {
  return requireStaffApi(true)
}

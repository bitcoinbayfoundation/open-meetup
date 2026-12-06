import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api'
import { admin, twoFactor } from 'better-auth/plugins'
import { apiKey } from '@better-auth/api-key'
import { nextCookies } from 'better-auth/next-js'
import { z } from 'zod'
import { pool } from './db'
import { FROM, resend } from './resend'
import { getBaseUrl } from './get-host'
import config from '@/site.config'

const ALLOWED = new Set(config.auth.allowedEmails.map((e) => e.toLowerCase()))

/**
 * Staff are the addresses in site.config.ts auth.allowedEmails. An entry
 * that starts with "@" allows every address at that domain.
 */
export function isStaffEmail(email: string): boolean {
  const address = email.toLowerCase()
  const domain = address.slice(address.lastIndexOf('@'))
  return ALLOWED.has(address) || ALLOWED.has(domain)
}

/**
 * With Resend, staff prove they own the address through an emailed link.
 * Without it no link can be sent, so the allowlist alone vouches for the
 * address and accounts are created verified. (`mailer` is a local so the
 * callbacks below see it narrowed.)
 */
const mailer = resend
const verifyByEmail = mailer !== null

/** The site's one-button transactional email: heading, line, link. */
function actionEmail({
  heading,
  body,
  label,
  url,
  footnote,
}: {
  heading: string
  body: string
  label: string
  url: string
  footnote: string
}): string {
  const { accent, dark, surface } = config.theme.colors
  return `
    <div style="font-family: monospace; background: ${dark}; color: ${surface}; padding: 40px; max-width: 500px;">
      <h1 style="color: ${accent}; font-size: 24px; margin-bottom: 16px;">${heading}</h1>
      <p style="color: ${surface}; opacity: 0.7; line-height: 1.7; margin-bottom: 24px;">${body}</p>
      <a href="${url}" style="display: inline-block; background: ${accent}; color: ${surface}; padding: 12px 32px; text-decoration: none; font-family: monospace; font-size: 14px;">${label}</a>
      <p style="color: ${surface}; opacity: 0.3; font-size: 12px; margin-top: 32px;">${footnote}</p>
    </div>
  `
}

const baseURL = getBaseUrl()

/** Endpoints that read, replace, or test a second factor. */
const FACTOR_PATHS = new Set([
  '/two-factor/enable',
  '/two-factor/disable',
  '/two-factor/get-totp-uri',
  '/two-factor/generate-backup-codes',
  '/two-factor/verify-totp',
  '/two-factor/verify-backup-code',
])

/**
 * Admin endpoints that would let one session make or take over a sign-in:
 * a new account, someone else's password, a borrowed session. Refused for
 * every target. New staff sign up and verify by email; passwords change
 * through the emailed reset link.
 */
const ACCOUNT_PATHS = new Set([
  '/admin/create-user',
  '/admin/set-user-password',
  '/admin/impersonate-user',
])
/** update-user fields that decide who can sign in, and with what */
const ACCOUNT_FIELDS = ['email', 'emailVerified', 'twoFactorEnabled']

async function hasTwoFactor(userId: string): Promise<boolean> {
  const { rows } = await pool.query<{ on: boolean | null }>(
    `SELECT "twoFactorEnabled" AS on FROM "user" WHERE id = $1`,
    [userId],
  )
  return rows.at(0)?.on === true
}

/** A request body's `data` field, unvalidated; undefined when the body isn't an object. */
const WithData = z.object({ data: z.unknown() })

function bodyData(body: unknown): unknown {
  const parsed = WithData.safeParse(body)
  return parsed.success ? parsed.data.data : undefined
}

/**
 * Paying out needs an admin's authenticator code (lib/require-step-up.ts).
 * That only means something if a session alone can't get a factor: so once
 * two-factor is on, a session can't read, replace, or test it, and no session
 * can make an account or take one over. Refusals go by path, never by what
 * the body says about the target: the body isn't validated yet when this runs.
 * First enrolment (two-factor still off) and the 2FA step of signing in (no
 * full session yet) are untouched. A lost authenticator is reset by the owner
 * in the database.
 */
const protectSecondFactor = createAuthMiddleware(async (ctx) => {
  if (FACTOR_PATHS.has(ctx.path)) {
    const session = await getSessionFromCtx(ctx)
    if (session && (await hasTwoFactor(session.user.id))) {
      throw new APIError('FORBIDDEN', { message: 'Two-factor is already on for this account.' })
    }
  }
  if (ACCOUNT_PATHS.has(ctx.path)) {
    throw new APIError('FORBIDDEN', {
      message: 'Accounts are made and recovered by email, not from the admin panel.',
    })
  }
  const data = bodyData(ctx.body)
  if (
    ctx.path === '/admin/update-user' &&
    (typeof data !== 'object' || data === null || ACCOUNT_FIELDS.some((f) => f in data))
  ) {
    throw new APIError('FORBIDDEN', {
      message: "Email and two-factor can't be changed from the admin panel.",
    })
  }
})

export const auth = betterAuth({
  appName: config.auth.appName,
  baseURL,
  trustedOrigins: [
    config.url,
    'https://www.' + config.contact.domain,
    ...(baseURL.includes('vercel.app') ? [baseURL] : []),
  ],
  database: pool,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: verifyByEmail,
    ...(mailer && {
      sendResetPassword: async ({ user, url }) => {
        void mailer.emails.send({
          from: FROM,
          to: user.email,
          subject: 'Reset your password',
          html: actionEmail({
            heading: 'password reset.',
            body: 'Click the link below to reset your password. This link expires in 1 hour.',
            label: 'reset password',
            url,
            footnote: "If you didn't request this, ignore this email.",
          }),
        })
      },
    }),
  },
  ...(mailer && {
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: async ({ user, url }) => {
        void mailer.emails.send({
          from: FROM,
          to: user.email,
          subject: `Verify your email — ${config.org.shortName}`,
          html: actionEmail({
            heading: 'verify your email.',
            body: `Welcome to ${config.org.name}. Click the link below to verify your email and access the admin dashboard.`,
            label: 'verify email',
            url,
            footnote: "If you didn't create an account, ignore this email.",
          }),
        })
      },
      autoSignInAfterVerification: true,
    },
  }),
  databaseHooks: {
    user: {
      create: {
        async before(user) {
          if (!isStaffEmail(user.email)) {
            throw new APIError('BAD_REQUEST', {
              message:
                'Sign-up is restricted to approved emails. Add your email to site.config.ts → auth.allowedEmails.',
            })
          }
          // A new site's first account runs it: the users page needs the admin role,
          // and there is no one yet to grant it. Later accounts get roles there.
          const { rowCount } = await pool.query('SELECT 1 FROM "user" LIMIT 1')
          return {
            data: {
              ...user,
              emailVerified: user.emailVerified || !verifyByEmail,
              ...(rowCount === 0 && { role: 'admin' }),
            },
          }
        },
      },
    },
  },
  hooks: { before: protectSecondFactor },
  plugins: [admin(), twoFactor(), apiKey(), nextCookies()],
})

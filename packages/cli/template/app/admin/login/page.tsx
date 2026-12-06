'use client'

import { useState, type SyntheticEvent } from 'react'
import { z } from 'zod'
import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import config from '@/site.config'
import { AUTH_INPUT_CLASS, ErrorBanner, Prompt, SubmitButton } from '../form-ui'

type Mode = 'login' | 'forgot'

const SUBMIT_LABELS: Record<Mode, { busy: string; idle: string }> = {
  login: { busy: 'authenticating...', idle: 'sign in' },
  forgot: { busy: 'sending...', idle: 'send reset link' },
}

/** What signIn.email answers when the account has 2FA on. */
const TwoFactorChallenge = z.object({ twoFactorRedirect: z.literal(true) })

function useAdminLogin() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<Mode>('login')
  const [showResendVerification, setShowResendVerification] = useState(false)
  const [resending, setResending] = useState(false)

  async function handleSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    setLoading(true)

    if (mode === 'forgot') {
      const { error: resetError } = await authClient.requestPasswordReset({
        email,
        redirectTo: '/admin/reset-password',
      })
      if (resetError) {
        setError(resetError.message ?? 'Something went wrong.')
      } else {
        setInfo('Check your email for a password reset link.')
      }
      setLoading(false)
      return
    }

    const { data, error: signInError } = await authClient.signIn.email({
      email,
      password,
    })

    if (signInError) {
      if (signInError.status === 403) {
        setError('Email not verified. Check your inbox for a verification link.')
        setShowResendVerification(true)
      } else {
        setError(signInError.message ?? 'Invalid credentials.')
      }
      setLoading(false)
      return
    }

    // When 2FA is enabled, signIn.email doesn't create a full session — it
    // returns { twoFactorRedirect: true } and sets a pending-2FA cookie.
    // We must explicitly route to the 2FA page; relying on the twoFactorClient
    // plugin's onTwoFactorRedirect races with router.push below (on mobile the
    // client-side nav commits before the hard nav, causing a login loop).
    if (TwoFactorChallenge.safeParse(data).success) {
      router.push('/admin/two-factor')
      return
    }

    // No 2FA — go to dashboard (which will redirect to /admin/setup-2fa if 2FA not set up)
    router.push('/admin')
  }

  async function resendVerification() {
    setResending(true)
    await authClient.sendVerificationEmail({
      email,
      callbackURL: '/admin',
    })
    setResending(false)
    setError('')
    setShowResendVerification(false)
    setInfo('Verification email sent. Check your inbox.')
  }

  function toggleMode() {
    setMode(mode === 'login' ? 'forgot' : 'login')
    setError('')
    setInfo('')
  }

  return {
    email,
    setEmail,
    password,
    setPassword,
    error,
    info,
    loading,
    mode,
    showResendVerification,
    resending,
    handleSubmit,
    resendVerification,
    toggleMode,
  }
}

export default function AdminLoginPage() {
  const login = useAdminLogin()
  const { mode } = login

  return (
    <main className="scanlines flex min-h-screen items-center justify-center bg-t-dark">
      <div className="w-full max-w-md px-6">
        <Prompt command={`ssh admin@${config.contact.domain}`} />

        <h1 className="mb-10 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          {mode === 'forgot' ? 'reset' : 'admin'}
          <span className="glow text-t-accent">.</span>
        </h1>

        <ErrorBanner message={login.error}>
          {login.showResendVerification && login.email !== '' && (
            <button
              onClick={() => void login.resendVerification()}
              disabled={login.resending}
              className="mt-3 font-mono text-[0.68rem] text-t-accent lowercase transition-colors hover:text-t-surface disabled:opacity-50"
            >
              {login.resending ? 'sending...' : 'resend verification email'}
            </button>
          )}
        </ErrorBanner>

        {login.info !== '' && (
          <div className="mb-6 border border-t-accent/40 bg-t-accent/10 p-4">
            <p className="font-mono text-sm text-t-accent">{login.info}</p>
          </div>
        )}

        <form onSubmit={(e) => void login.handleSubmit(e)} className="flex flex-col gap-4">
          <input
            type="email"
            required
            value={login.email}
            onChange={(e) => login.setEmail(e.target.value)}
            placeholder="email"
            className={AUTH_INPUT_CLASS}
          />
          {mode === 'login' && (
            <input
              type="password"
              required
              value={login.password}
              onChange={(e) => login.setPassword(e.target.value)}
              placeholder="password"
              className={AUTH_INPUT_CLASS}
            />
          )}
          <SubmitButton disabled={login.loading}>
            {login.loading ? SUBMIT_LABELS[mode].busy : SUBMIT_LABELS[mode].idle}
          </SubmitButton>
        </form>

        <div className="mt-6 flex flex-col gap-2">
          <button
            onClick={login.toggleMode}
            className="text-left font-mono text-[0.68rem] text-t-surface/50 lowercase transition-colors hover:text-t-accent"
          >
            {mode === 'login' ? 'forgot password?' : 'back to sign in'}
          </button>
          {mode === 'login' && (
            <Link
              href="/admin/signup"
              className="font-mono text-[0.68rem] text-t-surface/50 lowercase transition-colors hover:text-t-accent"
            >
              need an account? sign up
            </Link>
          )}
        </div>

        <div className="mt-8 font-mono text-[0.6rem] text-t-surface/30">
          <span className="text-t-accent/50">$</span> authorized personnel only_
        </div>
      </div>
    </main>
  )
}

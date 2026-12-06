'use client'

import { Suspense, useState, type SyntheticEvent } from 'react'
import { authClient } from '@/lib/auth-client'
import { useRouter, useSearchParams } from 'next/navigation'
import { AUTH_INPUT_CLASS, ErrorBanner, Prompt, SubmitButton } from '../form-ui'

function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    const { error: resetError } = await authClient.resetPassword({
      newPassword: password,
      token: token ?? '',
    })

    if (resetError) {
      setError(resetError.message ?? 'Failed to reset password.')
      setLoading(false)
      return
    }

    router.push('/admin/login')
  }

  return (
    <>
      <Prompt command="passwd --reset" />

      <h1 className="mb-10 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
        new password<span className="glow text-t-accent">.</span>
      </h1>

      <ErrorBanner message={error} />

      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="new password (min 8 chars)"
          className={AUTH_INPUT_CLASS}
        />
        <input
          type="password"
          required
          minLength={8}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="confirm password"
          className={AUTH_INPUT_CLASS}
        />
        <SubmitButton disabled={loading}>
          {loading ? 'resetting...' : 'set new password'}
        </SubmitButton>
      </form>
    </>
  )
}

export default function ResetPasswordPage() {
  return (
    <main className="scanlines flex min-h-screen items-center justify-center bg-t-dark">
      <div className="w-full max-w-md px-6">
        <Suspense fallback={<p className="font-mono text-sm text-t-surface/40">loading...</p>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </main>
  )
}

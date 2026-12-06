'use client'

import { useState, type SyntheticEvent } from 'react'
import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import {
  AUTH_CODE_INPUT_CLASS,
  AUTH_INPUT_CLASS,
  ErrorBanner,
  Prompt,
  SubmitButton,
} from '../form-ui'

function CodeField({
  mode,
  code,
  onChange,
}: {
  mode: 'totp' | 'backup'
  code: string
  onChange: (code: string) => void
}) {
  return mode === 'totp' ? (
    <input
      type="text"
      required
      inputMode="numeric"
      pattern="[0-9]{6}"
      maxLength={6}
      value={code}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      placeholder="000000"
      className={AUTH_CODE_INPUT_CLASS}
      autoFocus
    />
  ) : (
    <input
      type="text"
      required
      value={code}
      onChange={(e) => onChange(e.target.value)}
      placeholder="backup code"
      className={AUTH_INPUT_CLASS}
      autoFocus
    />
  )
}

export default function TwoFactorPage() {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<'totp' | 'backup'>('totp')
  const [trustDevice, setTrustDevice] = useState(true)

  async function handleSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    if (mode === 'backup') {
      const { error: backupError } = await authClient.twoFactor.verifyBackupCode({
        code,
      })

      if (backupError) {
        setError(backupError.message ?? 'Invalid backup code.')
        setLoading(false)
        return
      }
    } else {
      const { error: totpError } = await authClient.twoFactor.verifyTotp({
        code,
        trustDevice,
      })

      if (totpError) {
        setError(totpError.message ?? 'Invalid code. Try again.')
        setLoading(false)
        return
      }
    }

    router.push('/admin')
  }

  return (
    <main className="scanlines flex min-h-screen items-center justify-center bg-t-dark">
      <div className="w-full max-w-md px-6">
        <Prompt command="sudo authenticate --2fa" />

        <h1 className="mb-4 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          two-factor<span className="glow text-t-accent">.</span>
        </h1>

        <p className="mb-8 font-sans text-sm text-t-surface/50">
          {mode === 'totp'
            ? 'Enter the 6-digit code from your authenticator app.'
            : 'Enter one of your backup codes.'}
        </p>

        <ErrorBanner message={error} />

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          <CodeField mode={mode} code={code} onChange={setCode} />

          {mode === 'totp' && (
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={trustDevice}
                onChange={(e) => setTrustDevice(e.target.checked)}
                className="accent-t-accent"
              />
              <span className="font-mono text-[0.7rem] text-t-surface/50">
                trust this device for 30 days
              </span>
            </label>
          )}

          <SubmitButton disabled={loading || (mode === 'totp' && code.length !== 6)}>
            {loading ? 'verifying...' : 'verify'}
          </SubmitButton>
        </form>

        <div className="mt-6">
          <button
            onClick={() => {
              setMode(mode === 'totp' ? 'backup' : 'totp')
              setCode('')
              setError('')
            }}
            className="font-mono text-[0.68rem] text-t-surface/50 lowercase transition-colors hover:text-t-accent"
          >
            {mode === 'totp' ? 'use a backup code instead' : 'use authenticator app'}
          </button>
        </div>
      </div>
    </main>
  )
}

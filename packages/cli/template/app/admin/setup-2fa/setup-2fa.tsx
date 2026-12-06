'use client'

import { useState, type SyntheticEvent } from 'react'
import { authClient } from '@/lib/auth-client'
import { hasText } from '@/lib/text'
import { useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import {
  AUTH_CODE_INPUT_CLASS,
  AUTH_INPUT_CLASS,
  ErrorBanner,
  Prompt,
  SubmitButton,
} from '../form-ui'

interface Enrolment {
  totpURI: string
  secret: string
  backupCodes: string[]
}

interface StepProps {
  /** Shows `message` above the step; an empty string clears it. */
  onError: (message: string) => void
}

/** Step 1: the password turns 2FA on and yields the QR code and backup codes. */
function PasswordStep({
  onError,
  onEnabled,
}: StepProps & { onEnabled: (enrolment: Enrolment) => void }) {
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleEnable(e: SyntheticEvent) {
    e.preventDefault()
    onError('')
    setLoading(true)

    const { data, error } = await authClient.twoFactor.enable({
      password,
    })

    if (error) {
      onError(error.message ?? 'Failed to enable 2FA.')
      setLoading(false)
      return
    }

    // Our setup is TOTP; enable() answers { method: "otp" } only for email/SMS codes.
    const backupCodes = data.method === 'totp' ? data.backupCodes : []

    // Now get the TOTP URI for the QR code
    const uriRes = await authClient.twoFactor.getTotpUri({
      password,
    })

    if (uriRes.error) {
      onError(uriRes.error.message ?? 'Failed to get QR code.')
      setLoading(false)
      return
    }

    let totpURI = ''
    let secret = ''
    if (hasText(uriRes.data.totpURI)) {
      totpURI = uriRes.data.totpURI
      // Extract the secret from the URI
      const secretMatch = totpURI.match(/secret=([A-Z2-7]+)/)
      if (secretMatch) secret = secretMatch[1]
    }

    onEnabled({ totpURI, secret, backupCodes })
    setLoading(false)
  }

  return (
    <form onSubmit={(e) => void handleEnable(e)} className="flex flex-col gap-4">
      <p className="font-mono text-[0.7rem] text-t-surface/60">
        Enter your password to begin setup.
      </p>
      <input
        type="password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="your password"
        className={AUTH_INPUT_CLASS}
      />
      <SubmitButton disabled={loading}>{loading ? 'setting up...' : 'continue'}</SubmitButton>
    </form>
  )
}

/** Step 2: the QR code, the key to type by hand, and the backup codes to save. */
function QrStep({ enrolment, onSaved }: { enrolment: Enrolment; onSaved: () => void }) {
  const { totpURI, secret, backupCodes } = enrolment
  const [copied, setCopied] = useState(false)

  function copySecret() {
    void navigator.clipboard.writeText(secret)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="font-mono text-[0.7rem] text-t-surface/60">
        Scan this QR code with your authenticator app.
      </p>

      {hasText(totpURI) && (
        <div className="flex justify-center bg-white p-6">
          <QRCodeSVG value={totpURI} size={200} />
        </div>
      )}

      {hasText(secret) && (
        <div className="border border-t-surface/10 p-4">
          <p className="mb-2 font-mono text-[0.6rem] text-t-surface/40">
            can&apos;t scan? enter this key manually:
          </p>
          <div className="flex items-center gap-3">
            <code className="flex-1 font-mono text-sm break-all text-t-accent">{secret}</code>
            <button
              onClick={copySecret}
              className="shrink-0 font-mono text-[0.6rem] text-t-surface/50 transition-colors hover:text-t-accent"
            >
              {copied ? 'copied' : 'copy'}
            </button>
          </div>
        </div>
      )}

      {backupCodes.length > 0 && (
        <div className="border border-t-accent/20 bg-t-accent/5 p-4">
          <p className="mb-3 font-mono text-[0.65rem] text-t-accent">
            save these backup codes somewhere safe. you can use them if you lose access to your
            authenticator.
          </p>
          <div className="grid grid-cols-2 gap-1">
            {backupCodes.map((backupCode) => (
              <code key={backupCode} className="font-mono text-[0.75rem] text-t-surface/70">
                {backupCode}
              </code>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={onSaved}
        className="bg-t-accent px-10 py-4 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
      >
        i&apos;ve saved my codes
      </button>
    </div>
  )
}

/** Step 3: a code from the authenticator proves the setup worked. */
function VerifyStep({ onError }: StepProps) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleVerify(e: SyntheticEvent) {
    e.preventDefault()
    onError('')
    setLoading(true)

    const { error } = await authClient.twoFactor.verifyTotp({
      code,
    })

    if (error) {
      onError(error.message ?? 'Invalid code. Try again.')
      setLoading(false)
      return
    }

    router.push('/admin')
  }

  return (
    <form onSubmit={(e) => void handleVerify(e)} className="flex flex-col gap-4">
      <p className="font-mono text-[0.7rem] text-t-surface/60">
        Enter the 6-digit code from your authenticator to confirm setup.
      </p>
      <input
        type="text"
        required
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        placeholder="000000"
        className={AUTH_CODE_INPUT_CLASS}
        autoFocus
      />
      <SubmitButton disabled={loading || code.length !== 6}>
        {loading ? 'verifying...' : 'verify & activate'}
      </SubmitButton>
    </form>
  )
}

export default function Setup2FA() {
  const [step, setStep] = useState<'password' | 'qr' | 'verify'>('password')
  const [enrolment, setEnrolment] = useState<Enrolment>({
    totpURI: '',
    secret: '',
    backupCodes: [],
  })
  const [error, setError] = useState('')

  return (
    <main className="scanlines flex min-h-screen items-center justify-center bg-t-dark">
      <div className="w-full max-w-md px-6">
        <Prompt command="ssh-keygen -t totp --2fa" />

        <h1 className="mb-4 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          set up 2fa<span className="glow text-t-accent">.</span>
        </h1>

        <p className="mb-8 font-sans text-sm text-t-surface/50">
          Two-factor authentication is required to access the admin dashboard. You&apos;ll need an
          authenticator app like Google Authenticator, Authy, or 1Password.
        </p>

        <ErrorBanner message={error} />

        {step === 'password' && (
          <PasswordStep
            onError={setError}
            onEnabled={(next) => {
              setEnrolment(next)
              setStep('qr')
            }}
          />
        )}

        {step === 'qr' && <QrStep enrolment={enrolment} onSaved={() => setStep('verify')} />}

        {step === 'verify' && <VerifyStep onError={setError} />}
      </div>
    </main>
  )
}

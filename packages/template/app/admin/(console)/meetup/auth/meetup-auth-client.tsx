'use client'

import { useEffect, useState } from 'react'
import { z } from 'zod'
import { readApiError, readJson } from '@/lib/json'
import { hasText } from '@/lib/text'

const TokenResult = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  token_type: z.string(),
  expires_in: z.number(),
})
type TokenResult = z.infer<typeof TokenResult>

const STEPS = ['prereqs', 'authorize', 'exchange', 'done'] as const
type Step = (typeof STEPS)[number]

const BUTTON =
  'cursor-pointer bg-t-accent px-6 py-3 font-mono text-[0.75rem] font-semibold text-t-surface lowercase transition-all hover:bg-t-surface hover:text-t-dark disabled:opacity-50'

export default function MeetupAuthClient({
  clientId,
  hasClientId,
  hasClientSecret,
  redirectUri,
  initialCode,
}: {
  clientId: string
  hasClientId: boolean
  hasClientSecret: boolean
  redirectUri: string
  initialCode: string
}) {
  const ready = hasClientId && hasClientSecret
  const [step, setStep] = useState<Step>(() => {
    if (hasText(initialCode)) return 'exchange'
    return ready ? 'authorize' : 'prereqs'
  })
  const [code, setCode] = useState(initialCode)
  const [tokens, setTokens] = useState<TokenResult | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // The code is single-use; keep it out of the address bar and browser history.
  useEffect(() => {
    if (hasText(initialCode)) window.history.replaceState({}, '', window.location.pathname)
  }, [initialCode])

  async function exchangeCode() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/meetup/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, redirectUri }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Exchange failed'))
      setTokens(await readJson(res, TokenResult))
      setStep('done')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Exchange failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="scanlines flex-1 bg-t-dark px-6 py-8 lg:px-12 lg:py-10">
      <div className="mx-auto max-w-[700px]">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span> meetup-oauth --setup
        </div>
        <h1 className="mb-4 font-mono text-3xl font-bold text-t-surface lowercase">
          meetup auth<span className="text-t-accent">.</span>
        </h1>
        <p className="mb-8 max-w-[55ch] font-sans text-t-surface/60">
          Connect your Meetup.com account to sync events. This page handles the OAuth token
          exchange.
        </p>

        <StepIndicator step={step} />

        {hasText(error) && (
          <div className="mb-6 border border-red-500/40 bg-red-500/10 p-4">
            <p className="font-mono text-[0.8rem] text-red-400">{error}</p>
          </div>
        )}

        {step === 'prereqs' && (
          <PrereqStep
            hasClientId={hasClientId}
            hasClientSecret={hasClientSecret}
            redirectUri={redirectUri}
            onContinue={ready ? () => setStep('authorize') : null}
          />
        )}
        {step === 'authorize' && (
          <AuthorizeStep
            authorizeUrl={`https://secure.meetup.com/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}`}
            code={code}
            onCode={setCode}
            onNext={() => setStep('exchange')}
          />
        )}
        {step === 'exchange' && (
          <ExchangeStep code={code} loading={loading} onExchange={() => void exchangeCode()} />
        )}
        {step === 'done' && tokens !== null && <DoneStep tokens={tokens} />}
      </div>
    </main>
  )
}

function StepIndicator({ step }: { step: Step }) {
  const current = STEPS.indexOf(step)
  return (
    <div className="mb-10 flex items-center gap-2">
      {STEPS.map((s, i) => {
        let tone = 'border-t-surface/20 text-t-surface/30'
        if (i === current) tone = 'border-t-accent bg-t-accent/10 text-t-accent'
        else if (i < current) tone = 'border-green-500/40 bg-green-500/10 text-green-400'
        return (
          <div key={s} className="flex items-center gap-2">
            {i > 0 && <div className="w-8 border-t border-t-surface/20" />}
            <div
              className={`flex size-8 items-center justify-center border font-mono text-[0.7rem] font-bold ${tone}`}
            >
              {i < current ? '✓' : i + 1}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function PrereqStep({
  hasClientId,
  hasClientSecret,
  redirectUri,
  onContinue,
}: {
  hasClientId: boolean
  hasClientSecret: boolean
  redirectUri: string
  onContinue: (() => void) | null
}) {
  return (
    <div className="border border-t-surface/10 p-6">
      <h2 className="mb-4 font-mono text-sm font-bold text-t-surface">
        1. set environment variables
      </h2>
      <p className="mb-4 font-sans text-[0.85rem] text-t-surface/60">
        Before connecting Meetup, register an OAuth consumer at{' '}
        <a
          href="https://www.meetup.com/api/oauth/list/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-t-accent transition-colors hover:text-t-surface"
        >
          meetup.com/api/oauth/list
        </a>{' '}
        and add the credentials to your Vercel environment variables.
      </p>

      <div className="space-y-3">
        <EnvStatus label="MEETUP_CLIENT_ID" set={hasClientId} />
        <EnvStatus label="MEETUP_CLIENT_SECRET" set={hasClientSecret} />
      </div>

      <div className="mt-6 border border-t-surface/10 bg-t-surface/5 p-4">
        <p className="mb-2 font-mono text-[0.7rem] text-t-surface/50">
          redirect uri for meetup oauth:
        </p>
        <code className="font-mono text-[0.8rem] break-all text-t-accent">{redirectUri}</code>
        <p className="mt-2 font-sans text-[0.7rem] text-t-surface/40">
          Use this as the redirect URI when registering your Meetup OAuth consumer.
        </p>
      </div>

      {onContinue === null ? (
        <p className="mt-6 font-mono text-[0.75rem] text-amber-400">
          Set both environment variables in Vercel, redeploy, and refresh this page.
        </p>
      ) : (
        <button type="button" onClick={onContinue} className={`mt-6 ${BUTTON}`}>
          continue →
        </button>
      )}
    </div>
  )
}

function AuthorizeStep({
  authorizeUrl,
  code,
  onCode,
  onNext,
}: {
  authorizeUrl: string
  code: string
  onCode: (code: string) => void
  onNext: () => void
}) {
  return (
    <div className="space-y-6">
      <div className="border border-t-surface/10 p-6">
        <h2 className="mb-4 font-mono text-sm font-bold text-t-surface">
          2. authorize with meetup
        </h2>
        <p className="mb-6 font-sans text-[0.85rem] text-t-surface/60">
          Authorize your Meetup account below. Meetup.com asks you to grant access, then sends you
          back here with an authorization code.
        </p>
        <a href={authorizeUrl} className={`inline-block ${BUTTON}`}>
          authorize on meetup.com →
        </a>
      </div>

      <div className="border border-t-surface/10 p-6">
        <p className="mb-3 font-mono text-[0.7rem] text-t-surface/50">or paste code manually:</p>
        <div className="flex gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => onCode(e.target.value)}
            placeholder="authorization code"
            className="flex-1 border border-t-surface/15 bg-t-surface/5 px-4 py-2.5 font-mono text-[0.8rem] text-t-surface placeholder:text-t-surface/30 focus:border-t-accent focus:outline-none"
          />
          <button type="button" onClick={onNext} disabled={!hasText(code)} className={BUTTON}>
            next
          </button>
        </div>
      </div>
    </div>
  )
}

function ExchangeStep({
  code,
  loading,
  onExchange,
}: {
  code: string
  loading: boolean
  onExchange: () => void
}) {
  return (
    <div className="border border-t-surface/10 p-6">
      <h2 className="mb-4 font-mono text-sm font-bold text-t-surface">
        3. exchange code for tokens
      </h2>
      <p className="mb-4 font-sans text-[0.85rem] text-t-surface/60">
        Authorization code received. Exchange it for access and refresh tokens.
      </p>
      <div className="mb-6 border border-t-surface/10 bg-t-surface/5 p-3">
        <p className="font-mono text-[0.7rem] text-t-surface/40">code:</p>
        <p className="font-mono text-[0.8rem] break-all text-t-accent">{code}</p>
      </div>
      <button type="button" onClick={onExchange} disabled={loading} className={BUTTON}>
        {loading ? 'exchanging...' : 'exchange for tokens →'}
      </button>
    </div>
  )
}

function DoneStep({ tokens }: { tokens: TokenResult }) {
  return (
    <div className="space-y-6">
      <div className="border border-green-500/30 bg-green-500/10 p-6">
        <h2 className="mb-2 font-mono text-sm font-bold text-green-400">tokens received</h2>
        <p className="font-sans text-[0.85rem] text-t-surface/60">
          Add these as environment variables in your Vercel project, then redeploy.
        </p>
      </div>

      <TokenDisplay label="MEETUP_OAUTH_TOKEN" value={tokens.access_token} />
      <TokenDisplay label="MEETUP_OAUTH_REFRESH_TOKEN" value={tokens.refresh_token} />

      <div className="border border-t-surface/10 bg-t-surface/5 p-4">
        <p className="mb-1 font-mono text-[0.7rem] text-t-surface/40">
          token type: {tokens.token_type}
        </p>
        <p className="font-mono text-[0.7rem] text-t-surface/40">
          expires in: {tokens.expires_in} seconds
        </p>
      </div>

      <div className="border border-t-surface/10 p-6">
        <h3 className="mb-3 font-mono text-[0.8rem] font-bold text-t-surface">next steps</h3>
        <ol className="list-inside list-decimal space-y-2 font-sans text-[0.85rem] text-t-surface/60">
          <li>Go to Vercel → Settings → Environment Variables</li>
          <li>
            Add <code className="font-mono text-[0.8rem] text-t-accent">MEETUP_OAUTH_TOKEN</code>{' '}
            with the access token
          </li>
          <li>
            Add{' '}
            <code className="font-mono text-[0.8rem] text-t-accent">
              MEETUP_OAUTH_REFRESH_TOKEN
            </code>{' '}
            with the refresh token
          </li>
          <li>Redeploy your site</li>
          <li>
            Set <code className="font-mono text-[0.8rem] text-t-accent">meetup.groupSlug</code> in
            site.config.ts if not already set
          </li>
        </ol>
      </div>
    </div>
  )
}

function EnvStatus({ label, set }: { label: string; set: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={`font-mono text-[0.7rem] font-bold ${set ? 'text-green-400' : 'text-amber-400'}`}
      >
        {set ? '✓' : '✗'}
      </span>
      <code className="font-mono text-[0.8rem] text-t-surface/70">{label}</code>
      <span
        className={`font-mono text-[0.6rem] ${set ? 'text-green-400/60' : 'text-amber-400/60'}`}
      >
        {set ? 'configured' : 'missing'}
      </span>
    </div>
  )
}

function TokenDisplay({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  function copy() {
    void navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="border border-t-surface/10 p-4">
      <div className="mb-2 flex items-center justify-between">
        <code className="font-mono text-[0.75rem] font-bold text-t-accent">{label}</code>
        <button
          type="button"
          onClick={copy}
          className="cursor-pointer font-mono text-[0.65rem] text-t-surface/50 transition-colors hover:text-t-accent"
        >
          {copied ? 'copied!' : 'copy'}
        </button>
      </div>
      <div className="border border-t-surface/10 bg-t-dark p-3">
        <p className="font-mono text-[0.75rem] break-all text-t-surface/80 select-all">{value}</p>
      </div>
    </div>
  )
}

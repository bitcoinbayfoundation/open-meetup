'use client'

import { useState, type SubmitEvent } from 'react'
import { gaEvent } from '@/lib/gtag'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'

const FALLBACK_ERROR = 'Something went wrong. Please try again.'
const DEFAULT_PROMISE =
  'Get upcoming meetups, workshops, and beginner sessions by email. Free, and you can unsubscribe at any time.'

interface Props {
  /**
   * Reported to GA4 as `form_location`, which feeds the Ad Grants
   * `newsletter_signup` conversion. Also keeps input ids unique per page.
   */
  formLocation: 'about' | 'home' | 'events' | 'education'
  /** The one-line reason to sign up, shown above the form. */
  promise?: string
  /** Ask for a name too. Off on ad landing pages, where every field costs signups. */
  askName?: boolean
}

function Notices({
  status,
  errorMessage,
}: {
  status: 'idle' | 'loading' | 'success' | 'error'
  errorMessage: string
}) {
  return (
    <>
      {/* Success message */}
      {status === 'success' && (
        <div className="mb-6 border border-green-500/40 bg-green-500/10 p-4">
          <p role="status" className="font-mono text-sm text-green-400">
            Subscribed successfully. Check your email for updates.
          </p>
        </div>
      )}

      {/* Error message */}
      {status === 'error' && (
        <div className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
          <p role="alert" className="font-mono text-sm text-t-accent-alt">
            {errorMessage}
          </p>
        </div>
      )}
    </>
  )
}

function NewsletterForm({ formLocation, promise = DEFAULT_PROMISE, askName = false }: Props) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setStatus('loading')
    setErrorMessage('')
    const formData = new FormData(e.currentTarget)
    const website = formData.get('website')
    const honeypot = typeof website === 'string' ? website : ''

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, website: honeypot }),
      })

      if (!res.ok) {
        const error = await readApiError(res, FALLBACK_ERROR)
        throw new Error(hasText(error) ? error : FALLBACK_ERROR)
      }

      setStatus('success')
      // The API answers honeypot-filling bots with a fake success.
      if (honeypot === '') gaEvent('newsletter_signup', { form_location: formLocation })
      setName('')
      setEmail('')
    } catch (err) {
      setStatus('error')
      setErrorMessage(err instanceof Error ? err.message : FALLBACK_ERROR)
    }
  }

  return (
    <div className="mt-20 border-t border-t-surface/10 pt-12">
      <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span> ./subscribe-to-newsletter.sh
      </p>
      <h2 className="mb-6 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
        stay in the <span className="text-t-accent">loop.</span>
      </h2>
      <p className="mb-8 max-w-[44ch] font-sans text-[clamp(0.92rem,1.1vw,1.05rem)] leading-[1.7] text-t-surface/60">
        {promise}
      </p>

      <Notices status={status} errorMessage={errorMessage} />

      {/* Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex max-w-[44ch] flex-col gap-4 sm:flex-row"
      >
        {/* Honeypot field — hidden from humans, filled by bots */}
        <input
          type="text"
          name="website"
          autoComplete="off"
          tabIndex={-1}
          aria-hidden="true"
          className="pointer-events-none absolute size-0 overflow-hidden opacity-0"
        />
        {askName && (
          <>
            <label htmlFor={`${formLocation}-newsletter-name`} className="sr-only">
              Name
            </label>
            <input
              id={`${formLocation}-newsletter-name`}
              type="text"
              name="name"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="your name"
              className="w-full min-w-0 border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none sm:flex-1"
            />
          </>
        )}
        <label htmlFor={`${formLocation}-newsletter-email`} className="sr-only">
          Email address
        </label>
        <input
          id={`${formLocation}-newsletter-email`}
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your.email@example.com"
          className="w-full min-w-0 border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none sm:flex-1"
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className="inline-block bg-t-accent px-10 py-4 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
        >
          {status === 'loading' ? 'subscribing...' : 'subscribe'}
        </button>
      </form>
    </div>
  )
}

export default NewsletterForm

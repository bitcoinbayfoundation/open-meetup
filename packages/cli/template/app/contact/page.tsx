'use client'

import { useState, type ReactNode, type SubmitEvent } from 'react'
import { z } from 'zod'
import { gaEvent } from '@/lib/gtag'
import { readApiError, readJson } from '@/lib/json'
import { hasText } from '@/lib/text'
import config from '@/site.config'

type Status = 'idle' | 'loading' | 'success' | 'error'

const FALLBACK_ERROR = 'Something went wrong. Please try again.'
const INPUT_CLASS =
  'border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none'

const ContactResult = z.object({ newsletterSubscribed: z.boolean().optional() })

async function sendMessage(body: {
  name: string
  email: string
  message: string
  website: string
}) {
  const res = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const error = await readApiError(res, FALLBACK_ERROR)
    throw new Error(hasText(error) ? error : FALLBACK_ERROR)
  }
  return readJson(res, ContactResult)
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-mono text-xs tracking-widest text-t-surface/80 uppercase">
        {label}
      </label>
      {children}
    </div>
  )
}

function Notices({
  status,
  newsletterSubscribed,
  errorMessage,
}: {
  status: Status
  newsletterSubscribed: boolean
  errorMessage: string
}) {
  return (
    <>
      {/* Success message */}
      {status === 'success' && (
        <div className="mb-8 border border-green-500/40 bg-green-500/10 p-4">
          <p className="font-mono text-sm text-green-400">
            Message sent successfully. We&apos;ll be in touch soon.
          </p>
          {!newsletterSubscribed && (
            <p className="mt-2 font-mono text-sm text-t-surface/70" role="status">
              Newsletter signup failed. You can try subscribing again using the form at the bottom
              of this page.
            </p>
          )}
        </div>
      )}

      {/* Error message */}
      {status === 'error' && (
        <div className="mb-8 border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
          <p className="font-mono text-sm text-t-accent-alt">{errorMessage}</p>
        </div>
      )}
    </>
  )
}

function Intro() {
  return (
    <>
      {/* Terminal prompt */}
      <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span>
        <span className="text-t-surface/70">./contact.sh</span>
      </div>

      {/* Heading */}
      <h1 className="mb-6 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
        contact<span className="glow text-t-accent">.</span>
      </h1>

      {/* Description */}
      <p className="mb-12 text-lg leading-relaxed text-t-surface/60">
        Have a question or want to learn more about {config.org.name}? We&apos;d love to hear from
        you.
      </p>
    </>
  )
}

export default function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setStatus('loading')
    setErrorMessage('')

    const formData = new FormData(e.currentTarget)
    const website = formData.get('website')
    const honeypot = typeof website === 'string' ? website : ''

    try {
      const data = await sendMessage({ name, email, message, website: honeypot })
      setNewsletterSubscribed(data.newsletterSubscribed !== false)
      setStatus('success')
      // The API answers honeypot-filling bots with a fake success.
      if (honeypot === '') gaEvent('contact_submit')
      setName('')
      setEmail('')
      setMessage('')
    } catch (err) {
      setStatus('error')
      setErrorMessage(err instanceof Error ? err.message : FALLBACK_ERROR)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center bg-t-dark px-6 pt-32 pb-24 lg:px-12 lg:pt-44">
      <div className="w-full max-w-[600px]">
        <Intro />

        <Notices
          status={status}
          newsletterSubscribed={newsletterSubscribed}
          errorMessage={errorMessage}
        />

        {/* Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-6">
          {/* Honeypot field — hidden from humans, filled by bots */}
          <input
            type="text"
            name="website"
            autoComplete="off"
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute size-0 overflow-hidden opacity-0"
          />
          <Field id="name" label="Name">
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              className={INPUT_CLASS}
            />
          </Field>

          <Field id="email" label="Email">
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your.email@example.com"
              className={INPUT_CLASS}
            />
          </Field>

          <Field id="message" label="Message">
            <textarea
              id="message"
              required
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what's on your mind..."
              className={`resize-none ${INPUT_CLASS}`}
            />
          </Field>

          {/* Submit */}
          <button
            type="submit"
            disabled={status === 'loading'}
            className="mt-2 bg-t-accent px-6 py-3 font-mono text-sm tracking-widest text-t-surface uppercase transition-colors hover:bg-t-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {status === 'loading' ? 'sending...' : 'send message'}
          </button>

          {/* Newsletter note */}
          <p className="font-mono text-xs text-t-surface/60">
            By submitting this form, you&apos;ll be added to our newsletter.
          </p>
        </form>
      </div>
    </main>
  )
}

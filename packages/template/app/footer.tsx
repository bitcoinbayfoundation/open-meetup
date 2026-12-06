'use client'

import { useState, type SubmitEvent } from 'react'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import config from '@/site.config'
import { gaEvent } from '@/lib/gtag'
import { readApiError } from '@/lib/json'
import { isShown } from '@/lib/site-links'
import { hasText } from '@/lib/text'
import { Wordmark } from './nav'

const FALLBACK = 'Something went wrong.'
const YEAR = new Date().getFullYear()

const SOCIAL_NETWORKS = [
  { href: config.socials.x, label: 'X', network: 'X' },
  { href: config.socials.youtube, label: 'YT', network: 'YouTube' },
  { href: config.socials.instagram, label: 'IG', network: 'Instagram' },
  { href: config.socials.facebook, label: 'FB', network: 'Facebook' },
  { href: config.socials.github, label: 'GH', network: 'GitHub' },
  { href: config.socials.nostr, label: 'NS', network: 'Nostr' },
]

/** The networks site.config has a link for. */
const SOCIALS = SOCIAL_NETWORKS.flatMap(({ href, label, network }) =>
  hasText(href) ? [{ label, href, accessibleLabel: `${config.org.shortName} on ${network}` }] : [],
)

type FooterLink = { label: string; href: string }

const LINK_COLUMNS: { heading: string; links: FooterLink[] }[] = [
  {
    heading: 'Foundation',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Events', href: '/events' },
      { label: 'Get Involved', href: '/get-involved' },
      { label: 'Donate', href: '/donate' },
      { label: 'Store', href: '/store' },
      { label: 'Photos', href: '/photos' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'Education', href: '/education' },
      { label: 'Bitcoin Map', href: '/map' },
      { label: 'Media', href: '/media' },
      { label: 'Partners', href: '/partners' },
      { label: 'Brand Kit', href: '/brand' },
      { label: 'Contact', href: '/contact' },
      { label: 'Terms', href: '/terms' },
    ],
  },
  {
    heading: 'Legal',
    links: [{ label: 'Privacy', href: '/privacy' }],
  },
]

function FooterSubscribe() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function handleSubscribe(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setStatus('loading')
    const formData = new FormData(e.currentTarget)
    const website = formData.get('website')
    const honeypot = typeof website === 'string' ? website : ''
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, website: honeypot }),
      })
      if (!res.ok) {
        const error = await readApiError(res, FALLBACK)
        setStatus('error')
        setMessage(hasText(error) ? error : FALLBACK)
      } else {
        setStatus('success')
        setMessage("you're in.")
        // The API answers honeypot-filling bots with a fake success.
        if (honeypot === '') gaEvent('newsletter_signup', { form_location: 'footer' })
        setEmail('')
      }
    } catch {
      setStatus('error')
      setMessage(FALLBACK)
    }
  }

  return (
    <div className="mt-12 border-t border-t-surface/8 pt-8">
      <div className="max-w-md">
        <h4 className="mb-3 font-mono text-[0.55rem] tracking-[0.2em] text-t-accent uppercase">
          Stay in the loop
        </h4>
        <p className="mb-4 font-sans text-[0.8rem] text-t-surface/50">
          Bitcoin news, events, and updates from {config.location.city}.
        </p>
        {status === 'success' ? (
          <p role="status" className="font-mono text-[0.75rem] text-t-accent">
            {message}
          </p>
        ) : (
          <form
            onSubmit={(e) => void handleSubscribe(e)}
            className="flex min-w-0 flex-col gap-2 sm:flex-row"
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
            <label htmlFor="footer-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-newsletter-email"
              type="email"
              name="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="satoshi@example.com"
              className="w-full min-w-0 border border-t-surface/15 bg-t-surface/5 px-4 py-2.5 font-mono text-[0.75rem] text-t-surface transition-colors placeholder:text-t-surface/30 focus:border-t-accent focus:outline-none sm:flex-1"
            />
            <button
              type="submit"
              disabled={status === 'loading'}
              className="w-full bg-t-accent px-5 py-2.5 font-mono text-[0.68rem] font-semibold tracking-[0.06em] text-t-white lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50 sm:w-auto"
            >
              {status === 'loading' ? '...' : 'subscribe'}
            </button>
          </form>
        )}
        {status === 'error' && (
          <p role="alert" className="mt-2 font-mono text-[0.65rem] text-t-accent-alt">
            {message}
          </p>
        )}
      </div>
    </div>
  )
}

function Address() {
  const { streetAddress, locality, stateAbbrev, postalCode } = config.location
  return (
    <address className="mt-3 font-mono text-[0.7rem] leading-relaxed text-t-surface/60 not-italic">
      {hasText(streetAddress) && (
        <>
          {streetAddress}
          <br />
          {locality}, {stateAbbrev} {postalCode}
          <br />
        </>
      )}
      <a href={`mailto:${config.contact.email}`} className="transition-colors hover:text-t-accent">
        {config.contact.email}
      </a>
    </address>
  )
}

/** `hiddenPaths`: pages whose feature is off, decided on the server (lib/feature-pages). */
export default function Footer({ hiddenPaths }: { hiddenPaths: string[] }) {
  const pathname = usePathname()
  const columns = LINK_COLUMNS.map((column) => ({
    ...column,
    links: column.links.filter((link) => isShown(link.href, hiddenPaths)),
  }))

  if (pathname.startsWith('/admin')) return null

  return (
    <footer className="border-t border-t-surface/8 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 pt-16 pb-8 lg:px-12">
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link href="/" className="flex items-center gap-3">
              <Image src="/brand/logo.svg" alt={config.org.shortName} width={32} height={32} />
              <Wordmark className="text-[0.85rem]" />
            </Link>
            <p className="mt-4 max-w-[28ch] font-sans text-[0.82rem] leading-relaxed text-t-surface/60">
              A {config.legal.nonprofitStatus} nonprofit building the Bitcoin community in{' '}
              {config.location.city}, {config.location.state}.
            </p>
            <Address />
            {SOCIALS.length > 0 && (
              <div className="mt-6 flex items-center gap-3">
                {SOCIALS.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.accessibleLabel}
                    className="flex size-10 items-center justify-center border border-t-surface/12 font-mono text-[0.55rem] font-bold text-t-surface/50 transition-all duration-200 hover:border-t-accent/40 hover:text-t-accent"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:col-span-6 lg:col-start-7">
            {columns.map((col) => (
              <div key={col.heading}>
                <h4 className="mb-4 font-mono text-[0.55rem] tracking-[0.2em] text-t-accent uppercase">
                  {col.heading}
                </h4>
                <ul className="space-y-2">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="font-sans text-[0.8rem] text-t-surface/60 transition-colors duration-200 hover:text-t-surface"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        {/* Newsletter subscribe */}
        <FooterSubscribe />

        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-t-surface/8 pt-6 sm:flex-row sm:items-center">
          <p className="font-mono text-[0.6rem] tracking-widest text-t-surface/50 uppercase">
            &copy; {YEAR} {config.org.name} &middot; {config.location.city},{' '}
            {config.location.stateAbbrev} &middot; EIN: {config.legal.ein}
            {hasText(config.legal.stateRegistration) && (
              <> &middot; {config.legal.stateRegistration}</>
            )}
          </p>
          <p className="font-mono text-[0.6rem] text-t-surface/50">
            {config.footer.tagline} &middot; built with{' '}
            <a
              href="https://github.com/ArcadeLabsInc/open-meetup"
              className="transition-colors hover:text-t-accent"
            >
              open meetup
            </a>{' '}
            by{' '}
            <a
              href="https://bitcoinbay.foundation"
              className="transition-colors hover:text-t-accent"
            >
              bitcoin bay
            </a>
          </p>
        </div>
      </div>
    </footer>
  )
}

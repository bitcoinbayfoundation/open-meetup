'use client'

import { useEffect } from 'react'
import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { track } from '@vercel/analytics'
import { gaEvent, gaPageView, initGa, setGaEnabled } from '@/lib/gtag'
import { hasText } from '@/lib/text'

/*
 * Site-wide analytics. Everything browser-side lives here so pages stay
 * server components:
 *
 *  - Page views and web vitals skip admin pages and automated browsers.
 *  - Clicks on external links, mailto: links and any element with a
 *    `data-track="event_name"` attribute are recorded by one listener.
 *    Extra `data-track-*` attributes become event properties.
 *  - `?ref=` (or `utm_source`) on the landing URL is kept for the session
 *    and attached to every click event, so links we share can be told apart.
 *  - With `gaId` set (production, with `analytics.ga4MeasurementId` in
 *    site.config.ts), page views and click events also go to Google
 *    Analytics 4 under the same filters. Without it no Google script loads.
 *    See `lib/gtag.ts`.
 */

const REF_KEY = 'campaign_ref'
const KEEP_PARAMS = ['ref', 'utm_source', 'utm_medium', 'utm_campaign']
// GA4 also needs the Google Ads click ids to credit a conversion to the ad.
const GA_KEEP_PARAMS = [
  ...KEEP_PARAMS,
  'utm_term',
  'utm_content',
  'utm_id',
  'gclid',
  'gbraid',
  'wbraid',
  'dclid',
]

function isAutomated(): boolean {
  return typeof navigator !== 'undefined' && navigator.webdriver
}

function isPrivatePath(pathname: string): boolean {
  // /claims is a claimant's own claims: keep who looked at which claim out of analytics
  return pathname.startsWith('/admin') || pathname.startsWith('/claims')
}

/** Drop query params that can carry order ids or tokens; keep campaign tags. */
function scrubUrl(raw: string, keep: string[] = KEEP_PARAMS): string {
  const url = new URL(raw)
  for (const key of url.searchParams.keys()) {
    if (!keep.includes(key)) url.searchParams.delete(key)
  }
  return url.toString()
}

function filterEvent<E extends { url: string }>(event: E): E | null {
  if (isAutomated()) return null
  if (isPrivatePath(new URL(event.url).pathname)) return null
  return { ...event, url: scrubUrl(event.url) }
}

function sessionRef(): string | undefined {
  try {
    return sessionStorage.getItem(REF_KEY) ?? undefined
  } catch {
    return undefined
  }
}

function captureRef() {
  const params = new URLSearchParams(window.location.search)
  const ref = params.get('ref') ?? params.get('utm_source')
  if (!hasText(ref)) return
  try {
    sessionStorage.setItem(REF_KEY, ref.slice(0, 64))
  } catch {
    // Storage disabled: the landing event below still records the ref.
  }
  track('campaign_landing', { ref: ref.slice(0, 64), path: window.location.pathname })
}

type Props = Record<string, string | undefined>

function datasetProps(el: HTMLElement): Props {
  const props: Props = {}
  for (const [key, value] of Object.entries(el.dataset)) {
    // data-track-tier="vip" → dataset.trackTier → { tier: "vip" }
    if (key.startsWith('track') && key !== 'track') {
      const name = key.slice(5)
      props[name.charAt(0).toLowerCase() + name.slice(1)] = value
    }
  }
  return props
}

function eventForClick(target: Element): { name: string; props: Props } | null {
  const tagged = target.closest<HTMLElement>('[data-track]')
  if (hasText(tagged?.dataset.track)) {
    return { name: tagged.dataset.track, props: datasetProps(tagged) }
  }

  const link = target.closest<HTMLAnchorElement>('a[href]')
  if (!link) return null
  if (link.protocol === 'mailto:') {
    return { name: 'email_click', props: { to: link.pathname } }
  }
  if (
    (link.protocol === 'http:' || link.protocol === 'https:') &&
    link.hostname !== window.location.hostname
  ) {
    return {
      name: 'outbound_click',
      props: { host: link.hostname, url: `${link.hostname}${link.pathname}`.slice(0, 255) },
    }
  }
  return null
}

function onClick(e: MouseEvent) {
  if (isAutomated() || isPrivatePath(window.location.pathname)) return
  if (!(e.target instanceof Element)) return
  const event = eventForClick(e.target)
  if (!event) return
  const props = { ...event.props, from: window.location.pathname, ref: sessionRef() }
  track(event.name, props)
  // An email_click's `to` is the address itself; GA must never receive it.
  gaEvent(event.name, { ...props, to: undefined })
}

export default function Telemetry({ gaId }: { gaId?: string }) {
  const pathname = usePathname()

  useEffect(() => {
    if (hasText(gaId) && !isAutomated()) initGa(gaId)
  }, [gaId])

  useEffect(() => {
    // Off on private pages, so GA's automatic events never see their URLs
    // (password reset links carry a token).
    setGaEnabled(!isPrivatePath(pathname))
    if (isAutomated() || isPrivatePath(pathname)) return
    gaPageView(scrubUrl(window.location.href, GA_KEEP_PARAMS))
  }, [pathname])

  useEffect(() => {
    if (!isAutomated()) captureRef()
    // Capture phase so links that navigate away are still counted.
    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])

  return (
    <>
      <Analytics beforeSend={(event: BeforeSendEvent) => filterEvent(event)} />
      <SpeedInsights beforeSend={(event) => filterEvent(event)} />
      {hasText(gaId) && (
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
          strategy="afterInteractive"
        />
      )}
    </>
  )
}

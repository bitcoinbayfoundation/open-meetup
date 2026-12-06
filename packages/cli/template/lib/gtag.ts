/*
 * Google Analytics 4, loaded by `app/telemetry.tsx` on production only, and
 * only when `analytics.ga4MeasurementId` is set in site.config.ts.
 *
 * It exists for Google Ad Grants, which requires conversion tracking: the
 * Ads account imports the GA4 key events below as conversions. The event
 * names are a contract with that GA4 property, so renaming one silently
 * breaks the matching conversion.
 *
 *  - newsletter_signup   footer, /, /events, /education and /about forms
 *                        (`form_location`)
 *  - contact_submit      /contact form
 *  - event_rsvp          RSVP form on /events/[slug]
 *  - donation_complete   /donate/thank-you, once per paid order
 *  - meetup_rsvp_click, calendar_subscribe, ...   mirrored `data-track` clicks
 */

declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

type Params = Record<string, string | number | boolean | undefined>

let initialized = false
let measurementId: string | null = null

/**
 * gtag.js only reads `arguments` objects from the dataLayer, not arrays.
 * Analytics must never break the page it measures, so nothing here throws.
 */
function gtag(..._args: unknown[]): void {
  try {
    ;(window.dataLayer ??= []).push(arguments)
  } catch {
    // A page script replaced dataLayer with something unpushable.
  }
}

/**
 * Queue the GA4 config ahead of gtag.js loading. Automatic page views are
 * off so `trackPageView` can drop admin paths and scrub query params, the
 * same way the Vercel Analytics `beforeSend` does. Google signals and ad
 * personalization are off: the property measures conversions, nothing else.
 */
export function initGa(id: string): void {
  if (initialized) return
  initialized = true
  measurementId = id
  gtag('js', new Date())
  gtag('config', id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  })
}

/**
 * Record a page view. `pageLocation` (already scrubbed by the caller) also
 * becomes the URL every later event on the page reports, so query params
 * like `?order=` never reach GA4.
 */
export function gaPageView(pageLocation: string): void {
  if (!initialized) return
  gtag('set', { page_location: pageLocation })
  gtag('event', 'page_view')
}

/** Pause or resume all GA4 hits, via gtag.js's documented `ga-disable-<id>` flag. */
export function setGaEnabled(enabled: boolean): void {
  if (measurementId === null || measurementId === '') return
  Reflect.set(window, `ga-disable-${measurementId}`, !enabled)
}

/** Send a GA4 event. A no-op before `initGa`. */
export function gaEvent(name: string, params: Params = {}): void {
  if (!initialized) return
  gtag('event', name, params)
}

/** Fire an event at most once per key on this browser, e.g. per order id. */
export function gaEventOnce(key: string, name: string, params: Params = {}): void {
  if (!initialized) return
  const storageKey = `ga_once_${key}`
  try {
    const seen = localStorage.getItem(storageKey)
    if (seen !== null && seen !== '') return
    localStorage.setItem(storageKey, '1')
  } catch {
    // Storage disabled: a reload can count twice, which beats never counting.
  }
  gaEvent(name, params)
}

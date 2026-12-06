import { track } from '@vercel/analytics/server'
import { log } from '@/lib/logger'

const logger = log('analytics')

/**
 * Conversions recorded on the server, where we know they succeeded. Each
 * name maps to the properties it carries, so a dashboard query never meets
 * an event shape it doesn't expect.
 *
 * Click-level events (outbound links, mailto, calendar downloads) are
 * recorded in the browser by `app/telemetry.tsx`.
 */
export interface ServerEvents {
  newsletter_subscribed: { source: 'newsletter' | 'contact' | 'volunteer' }
  contact_submitted: { subscribed: boolean }
  rsvp_created: { event: string }
  donation_checkout_created: { amount_usd: number }
  store_checkout_created: { product: string; size: string | null }
  lightning_invoice_created: { sats: number }
  bounty_claimed: { bounty: string; with_proof: boolean }
  bounty_proof_added: { bounty: string }
  bounty_fund_checkout_created: { bounty: string; amount_usd: number }
  meetup_requested: { topic: string }
  volunteer_signed_up: { area: string; node_lead: boolean }
  payment_completed: {
    provider: 'zaprite' | 'square'
    kind: 'merch' | 'donation' | 'other'
    method: string
    currency: string
    amount: number
  }
}

/**
 * Record a server-side conversion. Analytics must never break the flow it
 * measures, so failures are logged and swallowed.
 */
export async function trackServer<E extends keyof ServerEvents>(
  event: E,
  props: ServerEvents[E],
): Promise<void> {
  try {
    // On Vercel the request context supplies the session headers.
    await track(event, props)
  } catch (err) {
    logger.warn('track failed', { event, err })
  }
}

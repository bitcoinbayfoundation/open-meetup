/**
 * Formatting + classification helpers for Square events.
 *
 * Handles:
 *   - money-in-cents → display string
 *   - Zaprite pass-through detection
 *   - catalog item name → whether it is a donation
 */

import { donationTiers } from '../content'
import type { SquareMoney } from './types'

/** Format Square money (integer minor units) for display. */
export function formatMoney(money: SquareMoney | null | undefined): string {
  if (!money || typeof money.amount !== 'number') return '$0.00'
  const dollars = money.amount / 100
  return `$${dollars.toFixed(2)} ${money.currency ?? 'USD'}`
}

/**
 * Zaprite settles card payments through Square. Every Zaprite-originated
 * payment carries a note starting with "Zaprite Order " (verified against
 * live payloads 2026-07). We use this to skip re-notifying — Zaprite's own
 * webhook already notifies for these.
 */
export function isZapritePassThrough(note?: string | null): boolean {
  return note != null && note.startsWith('Zaprite Order ')
}

/** Extract the Zaprite order id from a pass-through payment note, if present. */
export function extractZapriteOrderId(note?: string | null): string | null {
  if (note == null || note === '') return null
  const match = note.match(/^Zaprite Order (\S+)/)
  return match ? match[1] : null
}

const TIER_NAMES = new Set(donationTiers.map((tier) => tier.name.trim().toLowerCase()))

/**
 * A Square catalog item is a donation when its name mentions one ("Donation",
 * "Donate $25") or names a membership tier from content/donation-tiers.json.
 * Item names are edited by hand in Square, so casing is ignored.
 */
export function isDonationItem(rawName?: string | null): boolean {
  if (rawName == null || rawName === '') return false
  const name = rawName.trim().toLowerCase()
  return name.includes('donat') || TIER_NAMES.has(name)
}

/** True if any order line item is a donation. */
export function orderIsDonation(lineItems: { name?: string | null }[] | undefined | null): boolean {
  return lineItems?.some((li) => isDonationItem(li.name)) ?? false
}

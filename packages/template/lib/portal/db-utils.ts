import { SITE_TIMEZONE } from '@/lib/datetime'
import { hasText } from '@/lib/text'

/** Street words people write both ways, so "Main Street" and "Main St" match. */
const STREET_WORDS: Record<string, string> = {
  street: 'st',
  avenue: 'ave',
  road: 'rd',
  boulevard: 'blvd',
  drive: 'dr',
  lane: 'ln',
  court: 'ct',
  place: 'pl',
  highway: 'hwy',
  parkway: 'pkwy',
  suite: 'ste',
  north: 'n',
  south: 's',
  east: 'e',
  west: 'w',
}

/** "Mom's Pizza, 123 Main Street" -> "moms pizza 123 main st" for duplicate checks */
export function merchantKey(merchant: string): string {
  return merchant
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => STREET_WORDS[w] ?? w)
    .join(' ')
}

/**
 * The merchant's name without the address: "Mom's Pizza, 123 Main St" and
 * "Moms Pizza 123 Main Street" both give "moms pizza". Reviewers see every
 * claim that shares it, on any bounty.
 */
export function merchantNameKey(merchant: string): string {
  return merchantKey(merchant.split(/[,\n]/)[0]).split(/ (?=\d)/)[0]
}

/** "Mom's Pizza, 123 Main St" -> "Mom's Pizza": the public ledger shows the name only. */
export function merchantName(merchant: string | null): string | null {
  if (!hasText(merchant)) return null
  const name = merchant.split(/[,\n]/)[0].trim()
  return name === '' ? null : name.slice(0, 48)
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

/**
 * SQL for the start of the current quarter or year in the site's timezone.
 * Quarter windows, the ledger board and the year's payout totals follow the
 * books, which close on local dates.
 */
export function sqlPeriodStart(unit: 'quarter' | 'year'): string {
  return `(date_trunc('${unit}', now() AT TIME ZONE '${SITE_TIMEZONE}') AT TIME ZONE '${SITE_TIMEZONE}')`
}

/** "Q4 2026", in the site's timezone. */
export function quarterLabel(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SITE_TIMEZONE,
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''
  const year = part('year')
  const month = Number(part('month'))
  return `Q${Math.floor((month - 1) / 3) + 1} ${year}`
}

export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return slug === '' ? 'bounty' : slug
}

/** A status set as a SQL list, for query text built from constants (never from input). */
export function sqlList(values: readonly string[]): string {
  return values.map((v) => `'${v.replace(/'/g, "''")}'`).join(', ')
}

export function trimOrNull(value: unknown, max = 2000): string | null {
  if (typeof value !== 'string') return null
  const t = value.trim()
  return t === '' ? null : t.slice(0, max)
}

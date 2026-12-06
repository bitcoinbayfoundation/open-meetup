import config from '@/site.config'

/**
 * Timezone utilities. The database stores UTC; the site displays and edits
 * in the organization's timezone, `config.timezone` in site.config.ts.
 */

export const SITE_TIMEZONE = config.timezone

/**
 * Convert a UTC ISO string to site-timezone datetime-local format (YYYY-MM-DDTHH:mm)
 * for use in datetime-local inputs.
 *
 * Example: "2024-04-15T22:00:00.000Z" (10 PM UTC) → "2024-04-15T18:00" (6 PM in America/New_York)
 */
export function utcToSiteDatetimeLocal(isoString: string | null | undefined): string {
  if (isoString == null || isoString === '') return ''

  const date = new Date(isoString)

  // Use en-CA locale which gives YYYY-MM-DD format
  const localString = date.toLocaleString('en-CA', {
    timeZone: SITE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  // en-CA returns "YYYY-MM-DD, HH:mm" with comma and space
  // datetime-local needs "YYYY-MM-DDTHH:mm"
  return localString.replace(', ', 'T')
}

/**
 * Format a date for display in the site timezone with full date info.
 */
export function formatSiteDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString('en-US', {
    timeZone: SITE_TIMEZONE,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

/**
 * Format a date for display in the site timezone with time.
 */
export function formatSiteDateTime(isoString: string): string {
  return new Date(isoString).toLocaleString('en-US', {
    timeZone: SITE_TIMEZONE,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
}

/**
 * Format a time for display in the site timezone.
 */
export function formatSiteTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString('en-US', {
    timeZone: SITE_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
}

/**
 * Inverse of `utcToSiteDatetimeLocal`: read a datetime-local value
 * (YYYY-MM-DDTHH:mm) as wall-clock time in the site timezone and return the
 * UTC ISO string. The browser's own zone plays no part, so an admin editing
 * from another timezone still schedules events in the organization's time.
 */
export function siteDatetimeLocalToUtc(local: string): string {
  const [date, time = '00:00'] = local.split('T')
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const guess = Date.UTC(y, mo - 1, d, h, mi)
  // The zone's offset at that instant; a second pass settles DST edges.
  const offsetAt = (utcMs: number) => {
    const shown = utcToSiteDatetimeLocal(new Date(utcMs).toISOString())
    const [sd, st] = shown.split('T')
    const [sy, smo, sdd] = sd.split('-').map(Number)
    const [sh, smi] = st.split(':').map(Number)
    return Date.UTC(sy, smo - 1, sdd, sh % 24, smi) - utcMs
  }
  const first = guess - offsetAt(guess)
  return new Date(guess - offsetAt(first)).toISOString()
}

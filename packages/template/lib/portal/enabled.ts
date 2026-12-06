import { notFound } from 'next/navigation'
import { isDbConfigured } from '@/lib/db'
import config from '@/site.config'

/**
 * The portal is on when site.config.ts turns it on and there is a database
 * to keep bounties and claims in. Everything it reads assumes both.
 */
export const isPortalEnabled = config.portal?.enabled === true && isDbConfigured

/** Portal pages, layouts and API routes call this first: with the portal off they are a 404. */
export function requirePortal(): void {
  if (!isPortalEnabled) notFound()
}

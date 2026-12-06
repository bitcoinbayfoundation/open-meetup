import 'server-only'
import config from '@/site.config'
import { partners } from './partners'
import { isPortalEnabled } from './portal/enabled'
import { isStoreOpen } from './products'
import { isShown, PORTAL_PATHS } from './site-links'

/** Pages that exist only while their feature is on, with the check their own route uses. */
const FEATURE_PAGES = [
  { paths: PORTAL_PATHS, enabled: isPortalEnabled },
  { paths: ['/store'], enabled: isStoreOpen },
  { paths: ['/partners'], enabled: partners.length > 0 },
  { paths: ['/donate'], enabled: config.donations.enabled },
  { paths: ['/media'], enabled: config.media !== undefined },
]

/** Paths whose feature is off. Links to them are hidden everywhere. */
export const HIDDEN_PATHS = FEATURE_PAGES.filter((f) => !f.enabled).flatMap((f) => f.paths)

/** Whether a link to this path should be shown: false when the page behind it is a 404. */
export function isPageEnabled(pathname: string): boolean {
  return isShown(pathname, HIDDEN_PATHS)
}

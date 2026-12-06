import 'server-only'
import config from '@/site.config'
import { isDbConfigured } from '@/lib/db'
import { isConfigured as isLdkConfigured } from '@/lib/ldk'
import { isL402Enabled } from '@/lib/l402'
import { lightningAddress } from '@/lib/lightning-address'
import { isLndConfigured } from '@/lib/lnd'
import { isBlobConfigured } from '@/lib/media'
import { isMeetupConfigured } from '@/lib/meetup-client'
import { isNotificationsConfigured } from '@/lib/notify'
import { isDestinationKeyConfigured } from '@/lib/portal/destination'
import { isClaimantSessionConfigured } from '@/lib/portal/nostr-session'
import { isStoreOpen } from '@/lib/products'
import { AUDIENCE_ID, isResendConfigured } from '@/lib/resend'
import { isSquareConfigured } from '@/lib/square/client'
import { hasText } from '@/lib/text'
import { isZapriteConfigured } from '@/lib/zaprite'
import { check, isSet, off, type Check, type Status } from './check'
import { brandChecks, configChecks, contentChecks, coreChecks } from './site'

export type { Check } from './check'

function serviceChecks(): Check[] {
  return [
    check('Email (Resend)', isResendConfigured, {
      description: 'Email verification, password resets, newsletters and receipts.',
      okDetail: `Sending as ${config.email.fromAddress}`,
      failDetail: 'RESEND_API_KEY is not set',
      tab: 'resend',
    }),
    check('Newsletter Audience', hasText(AUDIENCE_ID), {
      description: 'Where newsletter sign-ups go and who "All subscribers" sends to.',
      okDetail: 'RESEND_AUDIENCE_ID is set',
      failDetail: isResendConfigured
        ? 'RESEND_AUDIENCE_ID is not set'
        : 'Needs RESEND_API_KEY and RESEND_AUDIENCE_ID',
      tab: 'resend',
    }),
    check('Notifications', isNotificationsConfigured, {
      description: `Contact form, payment and portal alerts to ${config.notifications?.provider ?? 'telegram'}.`,
      okDetail: `Sending to ${config.notifications?.provider ?? 'telegram'}`,
      failDetail:
        config.notifications?.provider === 'slack'
          ? 'SLACK_BOT_TOKEN is not set'
          : 'TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are not both set',
      tab: 'telegram',
    }),
    check('Uploads (Vercel Blob)', isBlobConfigured, {
      description: 'The media library, event and post images, and bounty proof files.',
      okDetail: 'BLOB_READ_WRITE_TOKEN is set',
      failDetail: 'BLOB_READ_WRITE_TOKEN is not set',
      tab: 'vercel',
    }),
    check('Google Maps', isSet('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'), {
      description: 'The map view on /map. The merchant list works without it.',
      okDetail: 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set',
      failDetail: 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not set',
      tab: 'google-maps',
    }),
    check('Map Center', config.location.mapCenter !== undefined, {
      description: 'Centers the merchant map and the home page merchant counts.',
      okDetail: JSON.stringify(config.location.mapCenter),
      failDetail: 'site.config.ts → location.mapCenter is not set',
      tab: 'config-reference',
    }),
    check('Cron Secret', isSet('CRON_SECRET'), {
      description: 'Authenticates the scheduled jobs in vercel.json.',
      okDetail: 'CRON_SECRET is set',
      failDetail: 'CRON_SECRET is not set; scheduled jobs are refused',
      tab: 'vercel',
      status: config.portal?.enabled === true ? 'error' : 'warning',
    }),
    config.meetup === undefined
      ? off('Meetup.com Sync', 'Publish events to your Meetup group.', 'meetup')
      : check('Meetup.com Sync', isMeetupConfigured, {
          description: `Publishes events to meetup.com/${config.meetup.groupSlug}.`,
          okDetail: 'Connected',
          failDetail:
            'Needs MEETUP_CLIENT_ID, MEETUP_CLIENT_SECRET and a token from /admin/meetup/auth',
          tab: 'meetup',
        }),
  ]
}

function paymentChecks(): Check[] {
  const storeNeeds = [
    ...(isDbConfigured ? [] : ['POSTGRES_URL']),
    ...(isZapriteConfigured ? [] : ['ZAPRITE_API_KEY']),
  ]
  return [
    config.donations.enabled
      ? check('Donations (Zaprite)', isZapriteConfigured, {
          description: 'Bitcoin, Lightning and card checkout on /donate.',
          okDetail: 'Checkout is live',
          failDetail: 'ZAPRITE_API_KEY is not set; /donate shows how to give another way',
          tab: 'zaprite',
        })
      : off('Donations (Zaprite)', 'Checkout on /donate.', 'zaprite'),
    config.store?.enabled === true
      ? check('Store', isStoreOpen, {
          description: 'The merch store at /store.',
          okDetail: 'Open',
          failDetail: `Closed (a 404) until ${storeNeeds.join(' and ')} set`,
          tab: 'store',
          status: 'error',
        })
      : off('Store', 'A merch store at /store.', 'store'),
  ]
}

function lightningChecks(): Check[] {
  const lightning = config.lightning ?? {}
  const checks: Check[] = []
  if (hasText(lightning.addressUser) || lightning.l402 === true) {
    checks.push(
      check('Lightning Node (LND)', isLndConfigured, {
        description: 'Invoices for the Lightning Address and the L402 tip jar.',
        okDetail: 'LND_REST_URL and LND_MACAROON_HEX are set',
        failDetail: 'LND_REST_URL and LND_MACAROON_HEX are not both set',
        tab: 'lightning',
        status: 'error',
      }),
    )
  }
  checks.push(
    hasText(lightning.addressUser)
      ? check('Lightning Address', lightningAddress !== null, {
          description: 'Pay your nonprofit at a Lightning Address.',
          okDetail: lightningAddress?.identifier,
          failDetail: `${lightning.addressUser}@${config.contact.domain} needs LND`,
          tab: 'lightning',
        })
      : off('Lightning Address', 'A Lightning Address such as donate@your-domain.', 'lightning'),
  )
  if (lightning.l402 === true) {
    checks.push(
      check('L402 Tip Jar', isL402Enabled, {
        description: 'A tip jar at /api/l402 that AI agents can pay.',
        okDetail: 'Live',
        failDetail: 'Needs LND and L402_SIGNING_SECRET',
        tab: 'lightning',
      }),
    )
  }
  return checks
}

/** Square is optional and shows up once an operator starts setting it up. */
function squareChecks(): Check[] {
  const started = ['SQUARE_ACCESS_TOKEN', 'SANDBOX_SQUARE_ACCESS_TOKEN'].some(isSet)
  if (!started) return []
  return [
    check('Square', isSquareConfigured, {
      description: 'Thank-you emails and alerts for in-person Square payments.',
      okDetail: 'Webhook signature key is set',
      failDetail: 'The access token is set but its webhook signature key is not',
      tab: 'square',
    }),
  ]
}

function analyticsCheck(): Check {
  const ga4 = config.analytics?.ga4MeasurementId
  const description = 'Google Analytics 4 and Ads conversions. Vercel Analytics runs either way.'
  return hasText(ga4)
    ? { name: 'Analytics (GA4)', status: 'ok', description, detail: ga4 }
    : off('Analytics (GA4)', description, 'analytics')
}

/** A portal check: `error` when the portal can't run without it, a warning otherwise. */
function portalCheck(
  needed: 'required' | 'optional',
  name: string,
  ok: boolean,
  failDetail: string,
  description: string,
): Check {
  const status = needed === 'required' ? 'error' : 'warning'
  return check(name, ok, { description, failDetail, tab: 'portal', status })
}

function portalChecks(): Check[] {
  if (config.portal?.enabled !== true) {
    return [off('Get Involved Portal', 'Bounties, volunteer intake and a public ledger.', 'portal')]
  }
  return [
    portalCheck(
      'required',
      'Portal Database',
      isDbConfigured,
      'POSTGRES_URL is not set; portal pages are a 404',
      'Bounties, claims and the ledger.',
    ),
    portalCheck(
      'required',
      'Claimant Sessions',
      isClaimantSessionConfigured,
      'CLAIMANT_SESSION_SECRET must be 32+ characters',
      'Signs the session of people who sign in with nostr.',
    ),
    portalCheck(
      'required',
      'Payout Destination Key',
      isDestinationKeyConfigured,
      'PAYOUT_DESTINATION_KEY must be 64 hex characters',
      'Encrypts where each claim is paid.',
    ),
    portalCheck(
      'optional',
      'Payouts (LDK Server)',
      isLdkConfigured(),
      'LDK_SERVER_URL and LDK_SERVER_MACAROON are not set; claims cannot be paid',
      'Pays approved claims over Lightning.',
    ),
    portalCheck(
      'optional',
      'Claimant DMs',
      isSet('NOSTR_DM_NSEC'),
      'NOSTR_DM_NSEC is not set; claimants get no nostr DMs',
      'Tells claimants about their claims by nostr DM.',
    ),
    portalCheck(
      'optional',
      'Proof Uploads',
      isBlobConfigured,
      'BLOB_READ_WRITE_TOKEN is not set; claimants can send links only',
      'Photo and file proof for claims.',
    ),
    portalCheck(
      'optional',
      'Fund a Bounty',
      isZapriteConfigured,
      'ZAPRITE_API_KEY is not set; /get-involved/fund explains how to give instead',
      'Lets supporters fund bounties through Zaprite.',
    ),
  ]
}

export interface DoctorSection {
  title: string
  subtitle: string
  checks: Check[]
}

export interface DoctorResult {
  summary: { total: number; ok: number; warnings: number; errors: number }
  sections: DoctorSection[]
}

/**
 * Everything a new site needs, and what's still missing. It runs before
 * anyone can sign in (it is how a site gets set up), so it shows what is
 * configured and public site.config values, never secrets.
 */
export async function runDoctor(): Promise<DoctorResult> {
  const sections: DoctorSection[] = [
    { title: 'setup', subtitle: 'Database, sign-in and schema', checks: await coreChecks() },
    {
      title: 'services',
      subtitle: 'Email, notifications, uploads, maps, scheduled jobs and analytics',
      checks: [...serviceChecks(), analyticsCheck()],
    },
    {
      title: 'payments',
      subtitle: 'Donations, the store, Lightning and Square',
      checks: [...paymentChecks(), ...lightningChecks(), ...squareChecks()],
    },
    { title: 'get involved', subtitle: 'Bounties, volunteers and payouts', checks: portalChecks() },
    {
      title: 'content',
      subtitle: 'Pages, FAQs and brand assets',
      checks: [...contentChecks(), ...brandChecks()],
    },
    {
      title: 'site config',
      subtitle: 'Values in site.config.ts; replace the defaults',
      checks: configChecks(),
    },
  ]
  const checks = sections.flatMap((section) => section.checks)
  const count = (status: Status) => checks.filter((c) => c.status === status).length
  return {
    summary: {
      total: checks.length,
      ok: count('ok'),
      warnings: count('warning'),
      errors: count('error'),
    },
    sections,
  }
}

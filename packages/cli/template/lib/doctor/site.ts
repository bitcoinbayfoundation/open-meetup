import fs from 'node:fs'
import path from 'node:path'
import config from '@/site.config'
import { donationTiers, faqs } from '@/lib/content'
import { isDbConfigured, pool } from '@/lib/db'
import { partners } from '@/lib/partners'
import { check, fileHash, isSet, type Check } from './check'

// SHA-256 hashes of placeholder assets shipped with the template
const PLACEHOLDER_HASHES = {
  logo: '10d66e3c0ebe66f1573c25b9ba1f66893dc0e7bb5957b718b410998bcbed812c',
  favicon: '8c31dff16307b4092aac96481ec57a99cca584ab4bf3611c8f09f1ca97af739d',
  ogImage: '326214da654e5662f5de5ca450840aafccace16e6b1e1f33d29a3a9d1bad1c0c',
}

/** Migration files in migrations/ that the database hasn't recorded yet. */
async function pendingMigrations(): Promise<string[] | null> {
  const files = fs
    .readdirSync(path.join(process.cwd(), 'migrations'))
    .filter((f) => f.endsWith('.sql'))
    .toSorted()
  try {
    const { rows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations')
    const applied = new Set(rows.map((r) => r.name))
    return files.filter((f) => !applied.has(f))
  } catch {
    // No schema_migrations table yet, or the database is unreachable.
    return null
  }
}

export async function coreChecks(): Promise<Check[]> {
  const checks = [
    check('Database', isDbConfigured, {
      description: 'PostgreSQL holds events, posts, media, subscribers and admin accounts.',
      okDetail: 'POSTGRES_URL is set',
      failDetail: 'POSTGRES_URL is not set',
      tab: 'vercel',
      status: 'error',
    }),
    check('Auth Secret', isSet('BETTER_AUTH_SECRET'), {
      description: 'Signs admin sessions. Required to sign in.',
      okDetail: 'BETTER_AUTH_SECRET is set',
      failDetail: 'BETTER_AUTH_SECRET is not set',
      tab: 'getting-started',
      status: 'error',
    }),
  ]
  if (isDbConfigured) {
    const pending = await pendingMigrations()
    checks.push(
      check('Migrations', pending !== null && pending.length === 0, {
        description: 'Database schema. Production builds on Vercel migrate automatically.',
        okDetail: 'Up to date',
        failDetail:
          pending === null
            ? 'Never migrated, or the database is unreachable. Run pnpm db:migrate.'
            : `${pending.length} pending (${pending.join(', ')}). Run pnpm db:migrate.`,
        tab: 'getting-started',
        status: 'error',
      }),
    )
  }
  return checks
}

export function contentChecks(): Check[] {
  const about = fs.readFileSync(path.join(process.cwd(), 'content/about.md'), 'utf-8').trim()
  const faqCount = Object.values(faqs).flat().length
  return [
    check('About Page Content', about.length > 0, {
      description: "Your organization's story on /about. Edit content/about.md.",
      okDetail: `${about.split('\n\n').length} paragraphs`,
      failDetail: 'content/about.md is empty',
      tab: 'content-guide',
    }),
    check('FAQ Content', faqCount > 0, {
      description: 'FAQs on the home, about, donate and education pages. Edit content/faqs.json.',
      okDetail: `${faqCount} FAQs across all pages`,
      failDetail: 'content/faqs.json has no FAQs',
      tab: 'content-guide',
    }),
    check('Membership Tiers', donationTiers.length > 0, {
      description: 'Recurring membership tiers on /donate. Edit content/donation-tiers.json.',
      okDetail: `${donationTiers.length} tiers`,
      failDetail: 'content/donation-tiers.json is empty; the section is hidden',
      tab: 'content-guide',
    }),
    check('Partners', partners.length > 0, {
      description:
        'The /partners page and the home page supporters strip. Edit content/partners.json.',
      okDetail: `${partners.length} partners`,
      failDetail: 'content/partners.json is empty; /partners is hidden',
      tab: 'content-guide',
    }),
  ]
}

/** A brand asset: missing is an error, the template's placeholder a warning. */
function assetCheck(
  name: string,
  hash: string | null,
  placeholder: string,
  file: string,
  description: string,
): Check {
  if (hash === null) {
    return check(name, false, {
      description,
      failDetail: `${file} is missing`,
      tab: 'customization',
      status: 'error',
    })
  }
  return check(name, hash !== placeholder, {
    description,
    okDetail: 'Custom',
    failDetail: 'Still the template placeholder',
    tab: 'customization',
  })
}

export function brandChecks(): Check[] {
  return [
    assetCheck(
      'Logo',
      fileHash(path.join(process.cwd(), 'public/brand/logo.svg')),
      PLACEHOLDER_HASHES.logo,
      'public/brand/logo.svg',
      'Shown in the nav, footer and admin. Replace public/brand/logo.svg.',
    ),
    assetCheck(
      'Favicon',
      fileHash(path.join(process.cwd(), 'public/favicon.svg')),
      PLACEHOLDER_HASHES.favicon,
      'public/favicon.svg',
      'Browser tab icon. Replace public/favicon.svg.',
    ),
    assetCheck(
      'Share Image',
      fileHash(path.join(process.cwd(), 'public/og/default.png')),
      PLACEHOLDER_HASHES.ogImage,
      'public/og/default.png',
      'The preview image when a page is shared. Replace public/og/default.png (1200×630).',
    ),
  ]
}

export function configChecks(): Check[] {
  // [label, site.config path, current value, the template's placeholder]
  const defaults: Array<[string, string, string, string]> = [
    ['Organization Name', 'org.name', config.org.name, 'My Bitcoin Meetup'],
    ['Short Name', 'org.shortName', config.org.shortName, 'BTC Meetup'],
    ['Tagline', 'org.tagline', config.org.tagline, "Your city's Bitcoin community"],
    ['EIN', 'legal.ein', config.legal.ein, 'XX-XXXXXXX'],
    ['City', 'location.city', config.location.city, 'Your City'],
    ['State', 'location.state', config.location.state, 'Your State'],
    ['Contact Email', 'contact.email', config.contact.email, 'hello@example.com'],
    ['Domain', 'contact.domain', config.contact.domain, 'example.com'],
    ['Site URL', 'url', config.url, 'https://example.com'],
  ]
  const checks = defaults.map(([label, field, value, placeholder]) =>
    check(label, value !== placeholder, {
      description: `site.config.ts → ${field}`,
      okDetail: value,
      failDetail: `Still the default "${value}"`,
      tab: 'config-reference',
    }),
  )

  const validZone = Intl.supportedValuesOf('timeZone').includes(config.timezone)
  checks.push(
    check('Timezone', validZone, {
      description: 'site.config.ts → timezone. Event times, calendars and emails use it.',
      okDetail: config.timezone,
      failDetail: `"${config.timezone}" is not an IANA timezone such as America/Chicago`,
      tab: 'config-reference',
      status: 'error',
    }),
  )

  const defaultPrograms = ['community meetups', 'education & workshops']
  const programNames = config.programs.map((p) => p.name)
  const isDefaultPrograms =
    programNames.length === defaultPrograms.length &&
    programNames.every((n) => defaultPrograms.includes(n))
  checks.push(
    check('Programs', !isDefaultPrograms, {
      description: 'site.config.ts → programs: what your meetup does (shown on the home page).',
      okDetail: `${programNames.length} programs: ${programNames.join(', ')}`,
      failDetail: `Still the defaults: ${defaultPrograms.join(', ')}`,
      tab: 'customization',
    }),
  )
  return checks
}

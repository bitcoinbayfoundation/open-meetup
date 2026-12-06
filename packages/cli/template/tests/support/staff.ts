import config from '../../site.config'

/**
 * The domain staff fixtures are made at: a "@domain" entry in site.config.ts
 * auth.allowedEmails. The app under test reads the same config, so these
 * users count as staff there.
 */
const entry = config.auth.allowedEmails.find((email) => email.startsWith('@'))
if (entry === undefined) {
  throw new Error(
    'The staff tests need a domain entry in site.config.ts auth.allowedEmails, e.g. "@example.org"',
  )
}

export const STAFF_DOMAIN = entry.slice(1)

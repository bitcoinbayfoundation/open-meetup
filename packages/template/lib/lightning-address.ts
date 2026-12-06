import config from '@/site.config'
import { isLndConfigured } from './lnd'
import { hasText } from './text'

/**
 * The org's Lightning Address (LUD-16), e.g. donate@example.com. Wallets
 * fetch /.well-known/lnurlp/<user> for the pay request, then
 * /api/lnurl/callback for an invoice from the org's LND node.
 */

export const MIN_SENDABLE_MSAT = 1000
export const MAX_SENDABLE_MSAT = 11_000_000_000
export const COMMENT_MAX_LENGTH = 140

function build(user: string, zapPubkey: string | undefined) {
  const identifier = `${user}@${config.contact.domain}`
  return {
    user,
    identifier,
    /** LUD-06 metadata. Invoices commit to its SHA-256, so it must not change between calls. */
    metadata: JSON.stringify([
      ['text/plain', `Donate to ${config.org.name}`],
      ['text/identifier', identifier],
    ]),
    /** NIP-57 zaps, when site.config names the pubkey that signs zap receipts. */
    zapPubkey: hasText(zapPubkey) ? zapPubkey : undefined,
  }
}

const user = config.lightning?.addressUser

/** Null unless site.config names a user and LND can issue the invoices. */
export const lightningAddress =
  hasText(user) && isLndConfigured ? build(user, config.lightning?.zapPubkey) : null

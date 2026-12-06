import { nip19 } from 'nostr-tools'

/**
 * Pubkeys are stored as 64 lowercase hex characters and shown as npub1…
 * These two are the only conversions between the forms.
 */
export function npubOf(pubkey: string): string {
  return nip19.npubEncode(pubkey)
}

/** The pubkey behind an npub, or null when it isn't one. */
export function pubkeyOf(npub: string): string | null {
  try {
    const decoded = nip19.decode(npub.trim())
    return decoded.type === 'npub' ? decoded.data : null
  } catch {
    return null
  }
}

/** npub1abcd…wxyz, for tight spots */
export function shortNpub(pubkey: string): string {
  const npub = npubOf(pubkey)
  return `${npub.slice(0, 10)}…${npub.slice(-4)}`
}

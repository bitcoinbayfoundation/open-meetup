import { z } from 'zod'
import type { ProofFile } from './claims'
import { hasText } from '@/lib/text'

/**
 * Proof uploads. Claimants upload straight from the browser to Vercel Blob
 * (no 4.5 MB function limit) through /api/bounties/proof-upload, which only
 * hands out tokens for these types and sizes under the `bounty-proofs/`
 * prefix. The claim POST then sends the resulting URLs, checked here.
 * Blob URLs are public but unguessable (random suffix); proof is a photo of
 * a sticker or a receipt, not private data.
 */
export const PROOF_PREFIX = 'bounty-proofs/'
export const PROOF_MAX_FILES = 8
export const PROOF_MAX_LINKS = 10
export const PROOF_MAX_BYTES = 25 * 1024 * 1024

export const PROOF_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  // HEIC from iPhones is sent as octet-stream (Blob rejects image/heic on some clients)
  'application/octet-stream',
  'application/pdf',
  'video/mp4',
  'video/quicktime',
  'video/webm',
]

/** Accept file input types for the claim form */
export const PROOF_ACCEPT =
  'image/*,application/pdf,video/mp4,video/quicktime,video/webm,.heic,.heif'

/**
 * This site's Blob store host. The read-write token is
 * vercel_blob_rw_<storeId>_<secret>, and public URLs live at
 * <storeid>.public.blob.vercel-storage.com.
 */
function storeHost(): string | null {
  const storeId = process.env.BLOB_READ_WRITE_TOKEN?.split('_')[3]
  return hasText(storeId) ? `${storeId.toLowerCase()}.public.blob.vercel-storage.com` : null
}

/** Proof files need a Blob store; without one, claimants send links only. */
export const isProofStorageConfigured = storeHost() !== null

function isProofBlobUrl(url: string): boolean {
  try {
    const u = new URL(url)
    const host = storeHost()
    return (
      u.protocol === 'https:' &&
      (host !== null
        ? u.hostname === host
        : u.hostname.endsWith('.public.blob.vercel-storage.com')) &&
      u.pathname.startsWith(`/${PROOF_PREFIX}`)
    )
  } catch {
    return false
  }
}

function isHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

/** A proof file as the browser sent it: the URL must be there; name and type are trimmed to fit. */
const SentProofFile = z.object({
  url: z.string(),
  name: z.unknown().optional(),
  type: z.unknown().optional(),
})

/** `proof_links` as sent: an array, or one string of links separated by whitespace. */
function rawLinksOf(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') return value.split(/\s+/)
  return []
}

/** Parses `proof_links` (array or newline-separated string) and `proof_files` from a request body. */
export function parseProof(body: { proof_links?: unknown; proof_files?: unknown }): {
  proof_links: string[]
  proof_files: ProofFile[]
  errors: string[]
} {
  const errors: string[] = []

  const proof_links = rawLinksOf(body.proof_links)
    .filter((l): l is string => typeof l === 'string')
    .map((l) => l.trim())
    .filter((l) => l !== '')
    .map((l) => (/^https?:\/\//i.test(l) ? l : `https://${l}`))
  if (proof_links.length > PROOF_MAX_LINKS) errors.push(`At most ${PROOF_MAX_LINKS} links.`)
  if (proof_links.some((l) => !isHttpsUrl(l) || l.length > 500))
    errors.push('Links must be web addresses.')

  const rawFiles: unknown[] = Array.isArray(body.proof_files) ? body.proof_files : []
  const proof_files: ProofFile[] = []
  for (const f of rawFiles) {
    const sent = SentProofFile.safeParse(f)
    if (!sent.success || !isProofBlobUrl(sent.data.url)) {
      errors.push('A proof file did not upload correctly. Try attaching it again.')
      break
    }
    const file = sent.data
    proof_files.push({
      url: file.url,
      name: typeof file.name === 'string' ? file.name.slice(0, 120) : 'proof',
      type: typeof file.type === 'string' ? file.type.slice(0, 60) : '',
    })
  }
  if (proof_files.length > PROOF_MAX_FILES) errors.push(`At most ${PROOF_MAX_FILES} files.`)

  return {
    proof_links: proof_links.slice(0, PROOF_MAX_LINKS),
    proof_files: proof_files.slice(0, PROOF_MAX_FILES),
    errors,
  }
}

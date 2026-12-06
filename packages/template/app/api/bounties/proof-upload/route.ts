import { handleUpload } from '@vercel/blob/client'
import { z } from 'zod'
import { NextResponse } from 'next/server'
import { log } from '@/lib/logger'
import { getBountyBySlug } from '@/lib/portal/bounties'
import { getOwnClaim } from '@/lib/portal/claims'
import { PROOF_EDITABLE } from '@/lib/portal/config'
import { getClaimant, isSameOrigin } from '@/lib/portal/nostr-session'
import {
  PROOF_CONTENT_TYPES,
  PROOF_MAX_BYTES,
  PROOF_PREFIX,
  isProofStorageConfigured,
} from '@/lib/portal/proof'
import { uploadEvent } from '../../upload/upload-event'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/bounties/proof-upload')

/** What the claim form puts in `clientPayload`: { bounty: slug } or { claim: id }. */
const UploadTarget = z.object({ bounty: z.unknown(), claim: z.unknown() }).partial()

/**
 * True if a signed-in claimant uploads for an open bounty's claim form or
 * their own open claim. `clientPayload` is { bounty: slug } or { claim: id }.
 */
async function isForOpenClaim(clientPayload: string | null): Promise<boolean> {
  const claimant = await getClaimant()
  if (!claimant) return false
  let parsed: unknown
  try {
    parsed = JSON.parse(clientPayload ?? '')
  } catch {
    return false
  }
  const read = UploadTarget.safeParse(parsed)
  if (!read.success) return false
  const target = read.data
  if (typeof target.bounty === 'string') {
    const bounty = await getBountyBySlug(target.bounty)
    return bounty?.status === 'open'
  }
  if (typeof target.claim === 'string') {
    const claim = await getOwnClaim(target.claim, claimant.pubkey)
    return claim !== null && PROOF_EDITABLE.includes(claim.status)
  }
  return false
}

/**
 * Public token endpoint for claim proof uploads (browser -> Vercel Blob).
 * Tokens only cover `bounty-proofs/` paths, proof file types, 25 MB, and
 * uploads for an open bounty or claim. Files no claim ends up using are
 * deleted by the daily sweep (`/api/cron/proof-sweep`).
 */
export async function POST(request: Request) {
  requirePortal()
  if (!isProofStorageConfigured)
    return NextResponse.json(
      { error: "File uploads aren't set up. Paste a link instead." },
      { status: 503 },
    )
  try {
    const body = uploadEvent(await request.json())
    const response = await handleUpload({
      body,
      request,
      // Vercel's signed upload-completed callback never reaches this; only a browser asking for a token does
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!isSameOrigin(request)) {
          logger.warn('rejected proof upload from another origin')
          throw new Error('Uploads come from this site')
        }
        if (!pathname.startsWith(PROOF_PREFIX) || pathname.includes('..')) {
          logger.warn('rejected proof upload path', { pathname })
          throw new Error('Invalid upload path')
        }
        if (!(await isForOpenClaim(clientPayload))) {
          logger.warn('rejected proof upload target')
          throw new Error('Uploads are for an open bounty or claim')
        }
        return {
          allowedContentTypes: PROOF_CONTENT_TYPES,
          maximumSizeInBytes: PROOF_MAX_BYTES,
          addRandomSuffix: true,
        }
      },
    })
    return NextResponse.json(response)
  } catch (error) {
    logger.warn('proof upload token refused', { err: error })
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 400 },
    )
  }
}

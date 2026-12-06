import type { HandleUploadBody } from '@vercel/blob/client'
import { z } from 'zod'

/**
 * The browser's request for an upload token, as `upload()` from
 * `@vercel/blob/client` sends it. Our upload routes register no
 * `onUploadCompleted`, so a token request is the only event they serve.
 */
const GenerateClientToken = z.object({
  type: z.literal('blob.generate-client-token'),
  payload: z.object({
    pathname: z.string(),
    // The SDK leaves both out of the JSON when the caller didn't set them
    clientPayload: z
      .string()
      .nullish()
      .transform((v) => v ?? null),
    multipart: z.boolean().default(false),
  }),
})

/** The body for `handleUpload`. Throws what `handleUpload` throws for an event it doesn't serve. */
export function uploadEvent(body: unknown): HandleUploadBody {
  const parsed = GenerateClientToken.safeParse(body)
  if (!parsed.success) throw new Error('Vercel Blob: Invalid event type')
  return parsed.data
}

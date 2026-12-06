/**
 * Client-side upload via Vercel Blob (bypasses 4.5MB serverless limit)
 * then server-side optimization via sharp.
 */
import { upload } from '@vercel/blob/client'
import { z } from 'zod'
import { readJson } from './json'

/** What /api/upload/optimize answers with. */
const OptimizedUpload = z.object({ url: z.string() })

const HEIC_TYPES = new Set(['image/heic', 'image/heif'])

/**
 * Vercel Blob rejects HEIC content types, so re-wrap as octet-stream
 * while preserving the original filename for server-side detection.
 */
function prepareBlobFile(file: File): File {
  if (HEIC_TYPES.has(file.type)) {
    return new File([file], file.name, { type: 'application/octet-stream' })
  }
  return file
}

/**
 * Upload a file directly to Vercel Blob from the browser,
 * then call the server to optimize it with sharp.
 * Returns the final optimized URL.
 */
export async function uploadAndOptimize(file: File, folder?: string): Promise<string> {
  // Step 1: Upload directly to Vercel Blob (no size limit)
  const blob = await upload(file.name, prepareBlobFile(file), {
    access: 'public',
    handleUploadUrl: '/api/upload/handle',
  })

  // Skip optimization for videos — they pass through as-is
  if (file.type.startsWith('video/')) {
    return blob.url
  }

  // Step 2: Optimize server-side (sharp → WebP, resize, strip EXIF)
  const res = await fetch('/api/upload/optimize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      blobUrl: blob.url,
      pathname: file.name,
      ...(folder != null && folder !== '' ? { folder } : {}),
    }),
  })

  if (!res.ok) {
    // If optimization fails, return the unoptimized URL
    return blob.url
  }

  const { url } = await readJson(res, OptimizedUpload)
  return url
}

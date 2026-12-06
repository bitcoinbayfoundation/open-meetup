import { z } from 'zod'
import type { Media } from '@/lib/media'
import { hasText } from '@/lib/text'

/** A media row as POST /api/media answers with it. */
export const MediaSchema: z.ZodType<Media> = z.object({
  id: z.string(),
  filename: z.string(),
  url: z.string(),
  alt: z.string().nullable(),
  mime_type: z.string(),
  size: z.number(),
  folder: z.string(),
  uploaded_by: z.string(),
  created_at: z.string(),
})

/** What POST /api/admin/media/optimize answers with. */
export const OptimizeResult = z.object({ optimized: z.number() })

export interface UploadError {
  filename: string
  message: string
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
}

export function isImage(mime: string): boolean {
  return mime.startsWith('image/')
}

export function isVideo(mime: string): boolean {
  return mime.startsWith('video/')
}

export function isOptimized(mime: string): boolean {
  return mime === 'image/webp' || mime === 'image/svg+xml' || mime === 'image/gif'
}

const HEIC_TYPES = new Set(['image/heic', 'image/heif'])

export function prepareBlobFile(file: File): File {
  if (HEIC_TYPES.has(file.type)) {
    return new File([file], file.name, { type: 'application/octet-stream' })
  }
  return file
}

const OPTIMIZABLE = new Set([
  'image/jpeg',
  'image/png',
  'image/tiff',
  'image/avif',
  'image/heic',
  'image/heif',
])

export function canOptimize(mime: string): boolean {
  return OPTIMIZABLE.has(mime)
}

/** What the reviewer should read for an upload that failed with `raw`. */
export function friendlyError(raw: string): string {
  const s = raw.toLowerCase()
  if (s.includes('quota') || s.includes('storage limit') || s.includes('limit has been reached')) {
    return 'Blob storage is full. Contact an admin to upgrade the plan or free up space.'
  }
  if (s.includes('unauthorized') || s.includes('401')) {
    return 'Session expired. Please refresh the page and sign in again.'
  }
  if (s.includes('too large') || s.includes('413')) {
    return 'File is too large (max 200MB).'
  }
  if (s.includes('content type') || s.includes('not allowed')) {
    return 'File type not allowed.'
  }
  return raw
}

/** A folder name as the media API files it: lower case, with anything odd turned into a dash. */
export function folderSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-/]/g, '-')
}

/** The files in `folder`; with no folder open, all files whose name contains `search`. */
export function filterMedia(media: Media[], folder: string | null, search: string): Media[] {
  return media.filter((m) => {
    if (hasText(folder) && m.folder !== folder) return false
    if (!hasText(folder) && search !== '') {
      return m.filename.toLowerCase().includes(search.toLowerCase())
    }
    return true
  })
}

/** "1 file", "2 files". */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count !== 1 ? 's' : ''}`
}

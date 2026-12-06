import sharp from 'sharp'
import convert from 'heic-convert'
import { log } from './logger'

const logger = log('optimize-image')

const MAX_WIDTH = 2400
const MAX_HEIGHT = 2400
const QUALITY = 80

const OPTIMIZABLE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/tiff',
  'image/avif',
  'image/heic',
  'image/heif',
])

const HEIC_TYPES = new Set(['image/heic', 'image/heif'])
const HEIC_EXTENSIONS = /\.hei[cf]$/i

function isHeic(file: File): boolean {
  return HEIC_TYPES.has(file.type) || HEIC_EXTENSIONS.test(file.name)
}

function effectiveType(file: File): string {
  // HEIC files are uploaded as octet-stream to bypass Vercel Blob restrictions
  if (file.type === 'application/octet-stream' && HEIC_EXTENSIONS.test(file.name)) {
    return 'image/heic'
  }
  return file.type
}

/**
 * Optimizes an image file for web serving:
 * - Converts HEIC/HEIF to JPEG first (Sharp lacks HEIC decoding)
 * - Resizes to max 2400px on either dimension (preserving aspect ratio)
 * - Converts to WebP
 * - Strips EXIF/metadata
 * - Returns original file unchanged for non-image or already-small files
 */
export async function optimizeImage(
  file: File,
): Promise<{ buffer: Buffer; filename: string; mimeType: string }> {
  logger.info('optimizing image', { filename: file.name, mimeType: effectiveType(file) })
  const mime = effectiveType(file)

  if (!OPTIMIZABLE_TYPES.has(mime)) {
    const buffer = Buffer.from(await file.arrayBuffer())
    return { buffer, filename: file.name, mimeType: mime }
  }

  let inputBuffer = Buffer.from(await file.arrayBuffer())

  // Convert HEIC/HEIF to JPEG before passing to Sharp
  if (isHeic(file)) {
    const jpegBuffer = await convert({
      buffer: inputBuffer,
      format: 'JPEG',
      quality: 0.92,
    })
    inputBuffer = Buffer.from(jpegBuffer)
  }

  const image = sharp(inputBuffer)
  const metadata = await image.metadata()

  const { width, height } = metadata

  // Skip optimization for small images (under 50KB and within dimensions)
  if (inputBuffer.byteLength < 50_000 && width <= MAX_WIDTH && height <= MAX_HEIGHT) {
    return { buffer: inputBuffer, filename: file.name, mimeType: file.type }
  }

  let pipeline = image.rotate() // auto-rotate based on EXIF

  if (width > MAX_WIDTH || height > MAX_HEIGHT) {
    pipeline = pipeline.resize(MAX_WIDTH, MAX_HEIGHT, {
      fit: 'inside',
      withoutEnlargement: true,
    })
  }

  const optimized = await pipeline.webp({ quality: QUALITY }).toBuffer()

  const baseName = file.name.replace(/\.[^.]+$/, '')
  const resultFilename = `${baseName}.webp`

  logger.info('image optimized', { filename: resultFilename, size: optimized.byteLength })
  return {
    buffer: optimized,
    filename: resultFilename,
    mimeType: 'image/webp',
  }
}

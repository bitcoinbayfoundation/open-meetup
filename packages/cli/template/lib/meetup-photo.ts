import { z } from 'zod'
import { log } from './logger'
import { GROUP_URLNAME, meetupFetch } from './meetup-client'
import { hasText } from './text'

const logger = log('meetup')

/** The photo mutations' answer. Loose, so the response logs whole. */
const PhotoUpload = z.looseObject({ uploadUrl: z.string().nullish() })

const EventPhotoResult = z.looseObject({ uploadEventPhoto: PhotoUpload.nullish() })
const GroupEventPhotoResult = z.looseObject({ createGroupEventPhoto: PhotoUpload.nullish() })

interface PreparedImage {
  body: ArrayBuffer
  contentType: string
}

/**
 * The image as Meetup accepts it. Meetup only accepts JPEG and PNG. If the
 * source is webp (or anything else), convert it to JPEG server-side using
 * sharp before uploading; if that fails, the original bytes go up as they are.
 */
async function prepareImage(
  imageRes: Response,
  imageUrl: string,
  meetupEventId: string,
): Promise<PreparedImage> {
  const original: PreparedImage = {
    body: await imageRes.arrayBuffer(),
    contentType: imageRes.headers.get('content-type') ?? 'image/jpeg',
  }
  const { contentType } = original
  const isWebp = contentType.includes('webp') || imageUrl.toLowerCase().endsWith('.webp')
  const isJpegOrPng =
    contentType.includes('jpeg') || contentType.includes('jpg') || contentType.includes('png')
  if (!isWebp && isJpegOrPng) return original

  try {
    const sharp = (await import('sharp')).default
    const converted = await sharp(Buffer.from(original.body)).jpeg({ quality: 90 }).toBuffer()
    // Copy into a fresh ArrayBuffer so fetch()'s BodyInit accepts it cleanly.
    const ab = new ArrayBuffer(converted.byteLength)
    new Uint8Array(ab).set(converted)
    logger.info('converted image to jpeg for meetup upload', { meetupEventId })
    return { body: ab, contentType: 'image/jpeg' }
  } catch (err) {
    logger.warn('sharp conversion failed; uploading original bytes', {
      meetupEventId,
      err: String(err),
    })
    return original
  }
}

/** Fallback: an upload URL from the group photo mutation, or null. */
async function groupPhotoUploadUrl(
  meetupEventId: string,
  meetupContentType: 'PNG' | 'JPEG',
): Promise<string | null> {
  logger.info('trying group photo mutation fallback', { meetupEventId })
  const fallbackData = await meetupFetch(
    `mutation($input: GroupEventPhotoCreateInput!) {
        createGroupEventPhoto(input: $input) {
          uploadUrl
          photo {
            id
          }
        }
      }`,
    {
      input: {
        groupUrlname: GROUP_URLNAME,
        contentType: meetupContentType,
        setAsMain: true,
      },
    },
    GroupEventPhotoResult,
  )

  logger.info('meetup fallback photo response', { data: JSON.stringify(fallbackData) })
  return fallbackData.createGroupEventPhoto?.uploadUrl ?? null
}

function putImage(uploadUrl: string, image: PreparedImage): Promise<Response> {
  return fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': image.contentType },
    body: image.body,
  })
}

/** Uploads the fallback mutation's photo; true when it went up. */
async function uploadViaGroupPhoto(
  meetupEventId: string,
  meetupContentType: 'PNG' | 'JPEG',
  image: PreparedImage,
): Promise<boolean> {
  const fallbackUrl = await groupPhotoUploadUrl(meetupEventId, meetupContentType)
  if (!hasText(fallbackUrl)) {
    logger.warn('no upload URL returned from either mutation', { meetupEventId })
    return false
  }

  const fallbackRes = await putImage(fallbackUrl, image)
  if (!fallbackRes.ok) {
    logger.warn('photo upload via fallback failed', { meetupEventId, status: fallbackRes.status })
    return false
  }
  logger.info('event photo uploaded via fallback', { meetupEventId })
  return true
}

export async function uploadMeetupEventPhoto(
  meetupEventId: string,
  imageUrl: string,
): Promise<boolean> {
  logger.info('uploading photo for meetup event', { meetupEventId, imageUrl })

  // Step 1: Fetch the image first to determine content type
  const imageRes = await fetch(imageUrl)
  if (!imageRes.ok) {
    logger.warn('failed to fetch image for upload', { meetupEventId, status: imageRes.status })
    return false
  }
  const image = await prepareImage(imageRes, imageUrl, meetupEventId)

  // Meetup enum: JPEG or PNG
  const meetupContentType = image.contentType.includes('png') ? 'PNG' : 'JPEG'

  // Step 2: Create photo placeholder via Meetup API
  const data = await meetupFetch(
    `mutation($input: EventPhotoInput!) {
      uploadEventPhoto(input: $input) {
        uploadUrl
        photo {
          id
        }
      }
    }`,
    {
      input: {
        eventId: meetupEventId,
        contentType: meetupContentType,
        setAsMain: true,
      },
    },
    EventPhotoResult,
  )

  logger.info('meetup photo mutation response', { data: JSON.stringify(data) })

  const uploadUrl = data.uploadEventPhoto?.uploadUrl
  if (!hasText(uploadUrl)) {
    return uploadViaGroupPhoto(meetupEventId, meetupContentType, image)
  }

  // Step 3: Upload the image binary
  const uploadRes = await putImage(uploadUrl, image)
  if (!uploadRes.ok) {
    logger.warn('photo upload failed', { meetupEventId, status: uploadRes.status })
    return false
  }
  logger.info('event photo uploaded', { meetupEventId })
  return true
}

import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { z } from 'zod'
import { getBaseUrl } from '@/lib/get-host'
import { log } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import { hasText } from '@/lib/text'
import { isDonationCheckoutEnabled, zaprite } from '@/lib/zaprite'

const logger = log('api/donate')

/** The form's fields. Anything but an object sends none; a name or email that isn't text is left off. */
const DonateBody = z
  .object({
    /** Dollars, as a number or a numeric string. */
    amount: z.unknown(),
    name: z.string().nullish().catch(null),
    email: z.string().nullish().catch(null),
  })
  .partial()
  .catch({})

export async function POST(request: Request) {
  if (!isDonationCheckoutEnabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  try {
    const { amount, name, email } = DonateBody.parse(await request.json())
    logger.info('POST entry', { amount })

    const cents = Math.round(Number(amount) * 100)
    if (Number.isNaN(cents) || cents < 100) {
      logger.warn('validation error: amount below minimum', { amount, cents })
      return NextResponse.json({ error: 'Minimum donation is $1.00' }, { status: 400 })
    }

    const baseUrl = getBaseUrl()
    const donationId = `don_${randomUUID().replace(/-/g, '').slice(0, 16)}`

    logger.info('creating zaprite order', { donationId, cents })
    const result = await zaprite.orderCreate({
      body: {
        amount: cents,
        currency: 'USD',
        label: `Donation — $${(cents / 100).toFixed(2)}`,
        externalUniqId: donationId,
        redirectUrl: `${baseUrl}/donate/thank-you?order=${donationId}`,
        tags: ['donation', 'website'],
        ...(hasText(name) || hasText(email)
          ? {
              customerData: {
                ...(hasText(name) ? { name } : {}),
                ...(hasText(email) ? { email } : {}),
              },
              customerFields: {
                name: 'OPTIONAL',
                email: 'OPTIONAL',
              },
            }
          : {
              customerFields: {
                name: 'OPTIONAL',
                email: 'OPTIONAL',
              },
            }),
      },
    })

    if (result.error) {
      const msg = (result.error as { message?: string }).message ?? 'Failed to create order'
      logger.error('zaprite order creation failed', { donationId, error: msg })
      return NextResponse.json({ error: msg }, { status: 500 })
    }

    logger.info('donation order created', { donationId, checkoutUrl: result.data.checkoutUrl })
    await trackServer('donation_checkout_created', { amount_usd: cents / 100 })
    return NextResponse.json({
      checkoutUrl: result.data.checkoutUrl,
      orderId: result.data.id,
    })
  } catch (error) {
    logger.error('donate API error', { err: error })
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}

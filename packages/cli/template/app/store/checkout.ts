import { z } from 'zod'
import { readJson } from '@/lib/json'
import { hasText } from '@/lib/text'

const FALLBACK_ERROR = 'Something went wrong. Please try again.'

const CheckoutResponse = z.object({
  checkoutUrl: z.string().nullish(),
  error: z.string().nullish(),
})

/**
 * Sends the buyer to checkout for a product. When checkout can't start it
 * tells them why and resolves false, so the caller can enable its button
 * again. On success the browser is already leaving, so it resolves true.
 */
export async function startCheckout(body: {
  productId: string
  size?: string | null
}): Promise<boolean> {
  try {
    const res = await fetch('/api/store/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await readJson(res, CheckoutResponse)
    if (!res.ok || !hasText(data.checkoutUrl)) {
      alert(hasText(data.error) ? data.error : FALLBACK_ERROR)
      return false
    }
    window.location.assign(data.checkoutUrl)
    return true
  } catch {
    alert(FALLBACK_ERROR)
    return false
  }
}

/** What a buy button says: working, ready, or sold out. */
export function buyLabel(loading: boolean, inStock: boolean): string {
  if (loading) return 'loading...'
  return inStock ? 'Buy Now' : 'Out of Stock'
}

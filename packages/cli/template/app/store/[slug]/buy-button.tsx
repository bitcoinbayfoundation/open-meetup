'use client'

import { useState } from 'react'
import { hasText } from '@/lib/text'
import { buyLabel, startCheckout } from '../checkout'

export default function BuyButton({
  productId,
  inStock,
  sizes,
}: {
  productId: string
  inStock: boolean
  sizes: string[]
}) {
  const [loading, setLoading] = useState(false)
  const [size, setSize] = useState<string | null>(null)
  const [sizeError, setSizeError] = useState(false)

  const needsSize = sizes.length > 0

  async function handleBuy() {
    if (loading) return

    if (needsSize && !hasText(size)) {
      setSizeError(true)
      return
    }
    setLoading(true)
    const started = await startCheckout({ productId, size })
    if (!started) setLoading(false)
  }

  return (
    <div>
      {needsSize && (
        <fieldset
          aria-invalid={sizeError}
          aria-describedby={sizeError ? 'size-error' : undefined}
          className="mb-6"
        >
          <legend className="mb-3 font-mono text-[0.6rem] tracking-widest text-t-surface/50 uppercase">
            size
          </legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const active = size === s
              return (
                <label key={s} className="relative">
                  <input
                    type="radio"
                    name="size"
                    value={s}
                    checked={active}
                    onChange={() => {
                      setSize(s)
                      setSizeError(false)
                    }}
                    disabled={!inStock}
                    className="peer sr-only"
                  />
                  <span
                    className={`block cursor-pointer border px-4 py-2 font-mono text-sm lowercase transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-t-accent peer-disabled:cursor-not-allowed peer-disabled:opacity-50 ${
                      active
                        ? 'border-t-accent bg-t-accent/15 text-t-accent'
                        : 'border-t-surface/25 text-t-surface/70 hover:border-t-accent/50 hover:text-t-accent'
                    }`}
                  >
                    {s}
                  </span>
                </label>
              )
            })}
          </div>
          {sizeError && (
            <p
              id="size-error"
              role="alert"
              className="mt-2 font-mono text-[0.65rem] text-t-accent-alt"
            >
              please select a size.
            </p>
          )}
        </fieldset>
      )}

      <button
        onClick={() => {
          if (inStock) void handleBuy()
        }}
        disabled={!inStock || loading}
        className="w-full cursor-pointer bg-t-accent py-4 text-center font-mono text-sm font-semibold tracking-[0.06em] text-t-dark lowercase transition-colors hover:bg-t-surface disabled:cursor-not-allowed disabled:opacity-50"
      >
        {buyLabel(loading, inStock)}
      </button>
    </div>
  )
}

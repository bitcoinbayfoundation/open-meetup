'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import type { Product } from '@/lib/products'
import { hasText } from '@/lib/text'
import { buyLabel, startCheckout } from './checkout'

export default function StoreGrid({ products }: { products: Product[] }) {
  const [loadingId, setLoadingId] = useState<string | null>(null)

  async function handleBuy(productId: string) {
    if (loadingId !== null) return

    setLoadingId(productId)
    const started = await startCheckout({ productId })
    if (!started) setLoadingId(null)
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((product) => {
        const inStock = product.inventory_count > 0

        return (
          <div
            key={product.id}
            className="group block border border-t-accent/20 bg-t-dark-alt transition-colors hover:border-t-accent"
          >
            <Link
              href={`/store/${product.slug}`}
              className="relative block aspect-square overflow-hidden"
            >
              {hasText(product.image_url) ? (
                <Image
                  src={product.image_url}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex size-full items-center justify-center bg-t-dark-alt">
                  <span className="font-mono text-sm text-t-surface/20">no image</span>
                </div>
              )}
              {!inStock && (
                <div className="absolute inset-0 flex items-center justify-center bg-t-dark/70">
                  <span className="font-mono text-sm font-semibold tracking-wider text-t-accent-alt uppercase">
                    out of stock
                  </span>
                </div>
              )}
            </Link>
            <div className="p-5">
              {/* Bitcoin badge */}
              <div className="mb-3 inline-flex items-center gap-2 bg-t-accent/10 px-2 py-1 text-t-accent">
                <svg viewBox="0 0 24 24" fill="currentColor" className="size-3">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13h-2v1H9v2h1.5v4H9v2h1.5v1h2v-1h.5c1.38 0 2.5-1.12 2.5-2.5 0-.89-.47-1.67-1.17-2.11.42-.4.67-.96.67-1.57V10c0-1.1-.9-2-2-2h-.5V7zm.5 6.5h-2v-1.5h2c.55 0 1 .45 1 1s-.45.5-1 .5zm0-3.5h-2V9h2c.55 0 1 .45 1 1s-.45 1-1 1z" />
                </svg>
                <span className="font-mono text-[0.65rem] tracking-wider uppercase">
                  Bitcoin Preferred
                </span>
              </div>

              <Link href={`/store/${product.slug}`}>
                <h3 className="mb-2 font-mono text-sm font-semibold text-t-surface transition-colors group-hover:text-t-accent">
                  {product.name}
                </h3>
              </Link>
              <p className="mb-4 font-mono text-lg font-bold text-t-accent">
                ${(product.price / 100).toFixed(2)}
              </p>

              {product.sizes.length > 0 ? (
                // Sized products need a size chosen — send buyers to the
                // product page rather than checking out from the grid.
                <Link
                  href={`/store/${product.slug}`}
                  className={`block w-full py-2.5 text-center font-mono text-[0.75rem] font-semibold tracking-[0.06em] lowercase transition-colors ${
                    inStock
                      ? 'bg-t-accent text-t-dark group-hover:bg-t-surface'
                      : 'pointer-events-none bg-t-accent/50 text-t-dark/60'
                  }`}
                >
                  {inStock ? 'Select Size' : 'Out of Stock'}
                </Link>
              ) : (
                <button
                  onClick={() => {
                    if (inStock) void handleBuy(product.id)
                  }}
                  disabled={!inStock || loadingId !== null}
                  className="w-full cursor-pointer bg-t-accent py-2.5 text-center font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-t-dark lowercase transition-colors group-hover:bg-t-surface disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {buyLabel(loadingId === product.id, inStock)}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import type { Product } from '@/lib/products'
import { useState, type ReactNode } from 'react'
import { hasText } from '@/lib/text'

function publishLabel(toggling: boolean, product: Product): string {
  if (toggling) return '...'
  return product.is_published ? 'published' : 'draft'
}

function ProductRow({
  product,
  toggling,
  onToggle,
  onDelete,
}: {
  product: Product
  toggling: boolean
  onToggle: () => void
  onDelete: () => void
}) {
  return (
    <div className="border border-t-surface/20 p-5 transition-colors hover:border-t-surface/30">
      <div className="flex items-start gap-5">
        {/* Thumbnail */}
        {hasText(product.image_url) && (
          <div className="relative size-16 shrink-0 overflow-hidden bg-t-dark-alt">
            <Image src={product.image_url} alt={product.name} fill className="object-cover" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h2 className="truncate font-mono font-bold text-t-surface lowercase">
              {product.name}
            </h2>

            {/* Published badge */}
            <button
              onClick={onToggle}
              disabled={toggling}
              className={`shrink-0 cursor-pointer border px-2 py-0.5 font-mono text-[0.6rem] lowercase transition-colors ${
                product.is_published
                  ? 'border-t-accent/40 text-t-accent hover:border-t-surface/40 hover:text-t-surface/60'
                  : 'border-t-surface/30 text-t-surface/55 hover:border-t-accent/40 hover:text-t-accent'
              }`}
            >
              {publishLabel(toggling, product)}
            </button>

            {/* Inventory badge */}
            <span
              className={`shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${
                product.inventory_count > 0
                  ? 'border-green-500/40 text-green-400'
                  : 'border-t-accent-alt/40 text-t-accent-alt'
              }`}
            >
              {product.inventory_count > 0 ? `${product.inventory_count} in stock` : 'out of stock'}
            </span>
          </div>

          {/* Meta line */}
          <p className="font-mono text-[0.65rem] text-t-surface/55">
            ${(product.price / 100).toFixed(2)} &middot; /{product.slug}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href={`/admin/store/${product.id}/edit`}
            className="cursor-pointer border border-t-surface/25 px-3 py-1 font-mono text-[0.68rem] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent"
          >
            edit
          </Link>
          <button
            onClick={onDelete}
            className="cursor-pointer border border-t-accent-alt/30 px-3 py-1 font-mono text-[0.68rem] text-t-accent-alt/70 lowercase transition-colors hover:border-t-accent-alt hover:bg-t-accent-alt/10 hover:text-t-accent-alt"
          >
            delete
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminProductList({
  products,
  notice,
}: {
  products: Product[]
  /** Shown above the list when checkout can't take payment yet. */
  notice: ReactNode
}) {
  const router = useRouter()
  const [togglingId, setTogglingId] = useState<string | null>(null)

  async function handleTogglePublish(product: Product) {
    setTogglingId(product.id)
    await fetch(`/api/products/${product.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_published: !product.is_published }),
    })
    setTogglingId(null)
    router.refresh()
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"?`)) return
    await fetch(`/api/products/${id}`, { method: 'DELETE' })
    router.refresh()
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">ls ./store</span>
        </div>

        <div className="mb-8 flex items-start justify-between">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            store<span className="glow text-t-accent">.</span>
          </h1>
          <div className="flex items-center gap-4">
            <Link
              href="/admin/store/orders"
              className="border border-t-surface/25 px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent"
            >
              orders
            </Link>
            <Link
              href="/admin/store/new"
              className="bg-t-accent px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
            >
              new product
            </Link>
          </div>
        </div>

        {notice}

        {products.length === 0 ? (
          <p className="font-mono text-sm text-t-surface/55">
            no products yet. create your first one.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {products.map((product) => (
              <ProductRow
                key={product.id}
                product={product}
                toggling={togglingId === product.id}
                onToggle={() => void handleTogglePublish(product)}
                onDelete={() => void handleDelete(product.id, product.name)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

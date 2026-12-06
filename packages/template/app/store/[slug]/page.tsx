import { reconcileExpiredInventory } from '@/lib/inventory'
import { serializeJsonLd } from '@/lib/json-ld'
import { getProductBySlug, type Product } from '@/lib/products'
import { hasText } from '@/lib/text'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import config from '@/site.config'
import BuyButton from './buy-button'

export const dynamic = 'force-dynamic'

function productUrl(slug: string): string {
  return `${config.url}/store/${slug}`
}

export async function generateMetadata(ctx: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await ctx.params
  const product = await getProductBySlug(slug)
  if (!product) return {}

  const title = `${product.name} — ${config.org.name} Merch`
  const snippet = product.description.slice(0, 160)
  const description = hasText(snippet)
    ? snippet
    : `${product.name} — support ${config.org.name}. Pay with Bitcoin via Zaprite.`
  const images = hasText(product.image_url)
    ? [{ url: product.image_url, width: 1200, height: 630, alt: product.name }]
    : undefined

  return {
    title,
    description,
    alternates: {
      canonical: productUrl(slug),
    },
    openGraph: {
      title,
      description,
      type: 'website',
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: images?.map(({ url }) => url),
    },
  }
}

function breadcrumbJsonLd(product: Product) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: config.url,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Store',
        item: `${config.url}/store`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.name,
        item: productUrl(product.slug),
      },
    ],
  }
}

function productJsonLd(product: Product, inStock: boolean) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: hasText(product.description) ? product.description : undefined,
    image: hasText(product.image_url) ? product.image_url : undefined,
    url: productUrl(product.slug),
    offers: {
      '@type': 'Offer',
      price: (product.price / 100).toFixed(2),
      priceCurrency: 'USD',
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: productUrl(product.slug),
    },
  }
}

function ProductImage({ product, inStock }: { product: Product; inStock: boolean }) {
  return (
    <div className="order-1">
      <div className="relative aspect-square overflow-hidden border border-t-accent/20 bg-t-dark-alt">
        {hasText(product.image_url) ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            preload
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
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
      </div>
    </div>
  )
}

export default async function ProductPage(ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  await reconcileExpiredInventory()
  const product = await getProductBySlug(slug)
  if (!product || !product.is_published) notFound()

  const inStock = product.inventory_count > 0

  return (
    <main className="scanlines min-h-screen bg-t-dark text-t-surface">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd(product, inStock)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd(product)) }}
      />

      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Breadcrumb */}
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
          <Link href="/store" className="text-t-surface/60 transition-colors hover:text-t-accent">
            ← all merch
          </Link>
          <span className="text-t-surface/40"> / </span>
          <span className="text-t-surface/70">{product.slug}</span>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
          {/* Left column: image */}
          <ProductImage product={product} inStock={inStock} />

          {/* Right column: details */}
          <div className="order-2">
            {/* Bitcoin badge */}
            <div className="mb-5 inline-flex items-center gap-2 bg-t-accent/10 px-2 py-1 text-t-accent">
              <svg viewBox="0 0 24 24" fill="currentColor" className="size-3">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13h-2v1H9v2h1.5v4H9v2h1.5v1h2v-1h.5c1.38 0 2.5-1.12 2.5-2.5 0-.89-.47-1.67-1.17-2.11.42-.4.67-.96.67-1.57V10c0-1.1-.9-2-2-2h-.5V7zm.5 6.5h-2v-1.5h2c.55 0 1 .45 1 1s-.45.5-1 .5zm0-3.5h-2V9h2c.55 0 1 .45 1 1s-.45 1-1 1z" />
              </svg>
              <span className="font-mono text-[0.65rem] tracking-wider uppercase">
                Bitcoin Preferred
              </span>
            </div>

            <h1 className="mb-5 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.9] font-bold tracking-[-0.03em] text-t-surface lowercase">
              {product.name}
              <span className="glow text-t-accent">.</span>
            </h1>

            <p className="mb-8 font-mono text-2xl font-bold text-t-accent">
              ${(product.price / 100).toFixed(2)}
            </p>

            {/* Description */}
            {hasText(product.description) && (
              <div className="mb-8">
                <p className="mb-3 font-mono text-[0.6rem] tracking-widest text-t-surface/50 uppercase">
                  description
                </p>
                <p className="leading-relaxed whitespace-pre-line text-t-surface/80">
                  {product.description}
                </p>
              </div>
            )}

            {/* Stock */}
            <div className="mb-8">
              <p className="mb-3 font-mono text-[0.6rem] tracking-widest text-t-surface/50 uppercase">
                availability
              </p>
              {inStock ? (
                <p className="font-mono text-sm text-green-400">
                  in stock
                  <span className="text-t-surface/50">
                    {' '}
                    — {product.inventory_count} {product.inventory_count === 1 ? 'unit' : 'units'}{' '}
                    left
                  </span>
                </p>
              ) : (
                <p className="font-mono text-sm text-t-accent-alt">out of stock</p>
              )}
            </div>

            {/* Buy */}
            <div className="max-w-sm">
              <BuyButton productId={product.id} inStock={inStock} sizes={product.sizes} />
              <p className="mt-3 font-mono text-[0.65rem] leading-relaxed text-t-surface/40">
                Pay with Bitcoin or Lightning via Zaprite. Shipping details collected at checkout.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

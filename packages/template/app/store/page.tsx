import { getPublishedProducts } from '@/lib/products'
import { genMetadata } from '@/lib/og'
import { reconcileExpiredInventory } from '@/lib/inventory'
import config from '@/site.config'
import StoreGrid from './store-grid'

export const dynamic = 'force-dynamic'

export const metadata = genMetadata({
  path: '/store',
  title: `Bitcoin Merchandise Store | ${config.org.name}`,
  description: `Shop ${config.org.name} merchandise and support Bitcoin education in ${config.location.areaDescription}. Pay with Bitcoin or Lightning through Zaprite.`,
})

export default async function StorePage() {
  await reconcileExpiredInventory()
  const products = await getPublishedProducts()

  return (
    <main className="min-h-screen bg-t-dark text-t-surface">
      {/* Hero */}
      <section className="mx-auto max-w-[1400px] px-6 pt-32 pb-16 lg:px-12 lg:pt-44">
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">./store.sh</span>
        </div>
        <h1 className="mb-6 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          merch<span className="glow text-t-accent">.</span>
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-t-surface/60">
          Support the mission. Pay with Bitcoin via Zaprite.
        </p>
      </section>

      {/* Products Grid */}
      <section className="mx-auto max-w-[1400px] px-6 pb-24 lg:px-12">
        {products.length === 0 ? (
          <p className="font-mono text-sm text-t-surface/55">
            no products available right now. check back soon.
          </p>
        ) : (
          <StoreGrid products={products} />
        )}
      </section>

      {/* Footer note */}
      <section className="mx-auto max-w-[1400px] px-6 pb-24 lg:px-12">
        <div className="border border-t-accent/20 bg-t-dark-alt/50 p-6">
          <p className="font-mono text-xs leading-relaxed text-t-surface/60">
            {config.org.name} is a {config.legal.nonprofitStatus} nonprofit. EIN: {config.legal.ein}
            . Merchandise purchases support our mission of Bitcoin education in{' '}
            {config.location.areaDescription}.
          </p>
        </div>
      </section>
    </main>
  )
}

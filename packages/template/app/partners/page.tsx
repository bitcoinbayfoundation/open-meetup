import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import config from '@/site.config'
import { serializeJsonLd } from '@/lib/json-ld'
import { genMetadata } from '@/lib/og'
import { partnerHref, partners } from '@/lib/partners'

export const metadata = genMetadata({
  path: '/partners',
  title: `Partners — ${config.org.name}`,
  description: `${config.org.name} partners with Bitcoin companies that support our mission of sound money education and adoption in the ${config.location.areaDescription}.`,
})

const partnersJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: `${config.org.name} Partners`,
  description: `Bitcoin companies partnering with ${config.org.name} to support sound money education and adoption.`,
  mainEntity: {
    '@type': 'ItemList',
    itemListElement: partners.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Organization',
        name: p.name,
        url: p.url,
      },
    })),
  },
}

export default function PartnersPage() {
  if (partners.length === 0) notFound()

  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(partnersJsonLd) }}
      />
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Terminal prompt */}
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">cat /partners/our-network.txt</span>
        </div>

        {/* Heading */}
        <h1 className="mb-8 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          our partners<span className="glow text-t-accent">.</span>
        </h1>

        {/* Intro */}
        <p className="mb-16 max-w-[72ch] font-sans text-[clamp(0.95rem,1.2vw,1.1rem)] leading-[1.8] text-t-surface/70">
          We partner with companies that share our values: self-custody, privacy, and financial
          sovereignty. These are tools we actually use and recommend.
        </p>

        {/* Partner cards */}
        <div className="grid max-w-4xl gap-6 md:grid-cols-2">
          {partners.map((partner) => (
            <a
              key={partner.name}
              href={partnerHref(partner)}
              target="_blank"
              rel="noopener noreferrer"
              className="group border border-t-surface/10 bg-t-surface/5 p-6 transition-colors hover:border-t-accent/40 lg:p-8"
            >
              <div className="flex items-start gap-4">
                {partner.logo !== undefined && (
                  <div className="flex size-16 shrink-0 items-center justify-center border border-t-surface/20 bg-t-surface/5 p-2">
                    <Image
                      src={partner.logo}
                      alt={partner.name}
                      width={64}
                      height={64}
                      unoptimized
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                )}
                <div className="flex-1">
                  <h2 className="mb-2 font-mono text-[0.9rem] font-semibold text-t-surface transition-colors group-hover:text-t-accent">
                    {partner.name}
                  </h2>
                  <p className="font-sans text-[0.85rem] leading-[1.7] text-t-surface/60">
                    {partner.description}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 font-mono text-[0.7rem] tracking-[0.1em] text-t-accent uppercase">
                <span>Visit</span>
                <span className="transition-transform group-hover:translate-x-1">→</span>
              </div>
            </a>
          ))}
        </div>

        {/* Become a partner CTA */}
        <div className="mt-20 border-t border-t-surface/10 pt-12">
          <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
            <span className="text-t-accent">$</span> ./become-a-partner.sh
          </p>
          <h2 className="mb-6 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
            become a partner<span className="text-t-accent">.</span>
          </h2>
          <p className="mb-8 max-w-[44ch] font-sans text-[clamp(0.92rem,1.1vw,1.05rem)] leading-[1.7] text-t-surface/60">
            Share our values? Let&apos;s work together to build the circular economy in the{' '}
            {config.location.areaDescription}.
          </p>
          <Link
            href="/contact"
            className="inline-block bg-t-accent px-10 py-4 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            &rarr; get in touch
          </Link>
        </div>
      </div>
    </main>
  )
}

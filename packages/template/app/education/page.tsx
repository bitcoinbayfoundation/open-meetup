import { genMetadata } from '@/lib/og'
import { serializeJsonLd } from '@/lib/json-ld'
import { getPublishedResources, RESOURCE_CATEGORIES } from '@/lib/resources'
import type { Resource, ResourceCategory } from '@/lib/resources'
import config from '@/site.config'
import { faqs as allFaqs } from '@/lib/content'
import EducationTabs from './tabs'
import NewsletterForm from '../newsletter-form'
import { hasText } from '@/lib/text'

export const revalidate = 60

export const metadata = genMetadata({
  path: '/education',
  title: `Bitcoin Education & Resources in ${config.location.city}, ${config.location.stateAbbrev} — ${config.org.name}`,
  description: `Learn Bitcoin in ${config.location.areaDescription}. Curated documentaries, books, articles, podcasts, and tools — plus free hands-on workshops. Open to all skill levels.`,
})

const faqs = allFaqs.education

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
}

const categoryLabels: Record<ResourceCategory, string> = {
  documentaries: 'Documentaries',
  books: 'Books',
  articles: 'Articles',
  websites: 'Websites',
  podcasts: 'Podcasts',
}

function buildResourcesJsonLd(resources: Resource[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Bitcoin Education Resources',
    description:
      'Curated Bitcoin education resources including documentaries, books, articles, websites, and podcasts.',
    url: `${config.url}/education`,
    publisher: {
      '@type': 'Organization',
      name: config.org.name,
      url: config.url,
    },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: resources.map((r, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'CreativeWork',
          name: r.title,
          url: r.url,
          description: hasText(r.description) ? r.description : undefined,
          author: hasText(r.author) ? { '@type': 'Person', name: r.author } : undefined,
          image: hasText(r.image) ? r.image : undefined,
        },
      })),
    },
  }
}

export default async function EducationPage() {
  const allResources = await getPublishedResources()

  const resourcesByCategory = new Map<ResourceCategory, Resource[]>()
  for (const cat of RESOURCE_CATEGORIES) {
    resourcesByCategory.set(
      cat,
      allResources.filter((r) => r.category === cat),
    )
  }

  const activeTabs = RESOURCE_CATEGORIES.filter(
    (cat) => (resourcesByCategory.get(cat)?.length ?? 0) > 0,
  )

  const resourcesJsonLd = buildResourcesJsonLd(allResources)

  const tabData = Object.fromEntries(
    activeTabs.map((cat) => [cat, resourcesByCategory.get(cat) ?? []]),
  )

  return (
    <main className="scanlines min-h-screen bg-t-dark">
      {faqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
        />
      )}
      {allResources.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(resourcesJsonLd),
          }}
        />
      )}
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Terminal prompt */}
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">ls /education/</span>
        </div>

        {/* Heading */}
        <h1 className="mb-16 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          education<span className="glow text-t-accent">.</span>
        </h1>

        {/* Intro */}
        <div className="mb-20 max-w-[72ch]">
          <div className="border-l-2 border-t-accent/40 pl-6">
            <p className="font-sans text-[clamp(0.95rem,1.2vw,1.1rem)] leading-[1.8] text-t-surface/70">
              We believe sound money education should be free and accessible to everyone. These are
              the tools and platforms we recommend to get started on your Bitcoin journey.
            </p>
          </div>
        </div>

        {/* Curated resources with tabs */}
        {activeTabs.length > 0 && (
          <EducationTabs tabs={activeTabs} tabLabels={categoryLabels} resources={tabData} />
        )}

        <NewsletterForm formLocation="education" />

        {/* FAQ */}
        {faqs.length > 0 && (
          <div className="mt-20 border-t border-t-surface/10 pt-12">
            <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
              <span className="text-t-accent">$</span> cat /education/faq.json
            </p>
            <h2 className="mb-10 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
              frequently asked<span className="text-t-accent">.</span>
            </h2>
            <div className="max-w-[72ch] space-y-4">
              {faqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group border border-t-surface/10 bg-t-surface/5"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-mono text-[0.85rem] text-t-surface/80 transition-colors hover:text-t-accent">
                    <span>{faq.question}</span>
                    <span className="ml-4 shrink-0 text-lg text-t-accent transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <div className="border-t border-t-surface/10 px-5 pt-4 pb-5 text-[0.85rem] leading-[1.8] text-t-surface/60">
                    {faq.answer}
                  </div>
                </details>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

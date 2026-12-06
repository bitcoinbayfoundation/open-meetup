import Link from 'next/link'
import fs from 'fs'
import path from 'path'
import { serializeJsonLd } from '@/lib/json-ld'
import NewsletterForm from '../newsletter-form'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { faqs as allFaqs } from '@/lib/content'
import { isPageEnabled } from '@/lib/feature-pages'

export const metadata = genMetadata({
  path: '/about',
  title: `About ${config.org.name} — ${config.location.city}'s Bitcoin & Blockchain Nonprofit`,
  description: `Founded in ${config.org.foundedDate}, ${config.org.name} is a ${config.location.city}-based ${config.legal.nonprofitStatus} nonprofit building the Bitcoin community through meetups, education workshops, and events across ${config.location.city}, ${config.location.state}.`,
})

const aboutPath = path.join(process.cwd(), 'content/about.md')
const aboutContent = fs.existsSync(aboutPath) ? fs.readFileSync(aboutPath, 'utf-8').trim() : ''
const paragraphs = aboutContent.split('\n\n').filter(Boolean)

const facts = [
  { label: 'Founded', value: config.org.foundedDate },
  { label: 'Status', value: `${config.legal.nonprofitStatus} Nonprofit` },
  { label: 'Location', value: `${config.location.city}, ${config.location.state}` },
  { label: 'EIN', value: config.legal.ein },
]

const aboutFaqs = allFaqs.about

const aboutFaqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: aboutFaqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
}

const aboutJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  name: `About ${config.org.name}`,
  description: config.org.description,
  mainEntity: {
    '@type': 'Organization',
    name: config.org.name,
    url: config.url,
    foundingDate: config.org.foundedDate,
    areaServed: `${config.location.city}, ${config.location.state}`,
    knowsAbout: [
      'Bitcoin',
      'Blockchain Technology',
      'Lightning Network',
      'Sound Money',
      'Self-Custody',
      'Bitcoin Education',
    ],
  },
}

function Story() {
  if (paragraphs.length === 0) {
    return (
      <div className="border border-t-accent/30 bg-t-accent/5 p-8">
        <p className="mb-2 font-mono text-[0.85rem] text-t-accent">content needed</p>
        <p className="font-sans text-[0.95rem] leading-relaxed text-t-surface/60">
          Add your story to{' '}
          <code className="bg-t-surface/5 px-1.5 py-0.5 font-mono text-[0.85rem] text-t-accent">
            content/about.md
          </code>{' '}
          to populate this page.
        </p>
      </div>
    )
  }
  return paragraphs.map((text) => (
    <div key={text} className="border-l-2 border-t-accent/40 pl-6">
      <p className="font-sans text-[clamp(0.95rem,1.2vw,1.1rem)] leading-[1.8] text-t-surface/70">
        {text}
      </p>
    </div>
  ))
}

function Faq() {
  if (aboutFaqs.length === 0) return null

  return (
    <div className="mt-20 border-t border-t-surface/10 pt-12">
      <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span> cat /about/faq.json
      </p>
      <h2 className="mb-10 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
        frequently asked<span className="text-t-accent">.</span>
      </h2>
      <div className="max-w-[72ch] space-y-4">
        {aboutFaqs.map((faq) => (
          <details key={faq.question} className="group border border-t-surface/10 bg-t-surface/5">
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
  )
}

function SupportCta() {
  if (!isPageEnabled('/donate')) return null

  return (
    <div className="mt-20 border-t border-t-surface/10 pt-12">
      <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span> ./support-the-mission.sh
      </p>
      <h2 className="mb-6 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
        help us <span className="text-t-accent">build.</span>
      </h2>
      <p className="mb-8 max-w-[44ch] font-sans text-[clamp(0.92rem,1.1vw,1.05rem)] leading-[1.7] text-t-surface/60">
        Every donation fuels education, community events, and sound money advocacy across{' '}
        {config.location.city}.
      </p>
      <Link
        href="/donate"
        className="inline-block bg-t-accent px-10 py-4 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
      >
        &rarr; donate now
      </Link>
    </div>
  )
}

export default function AboutPage() {
  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(aboutJsonLd) }}
      />
      {aboutFaqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(aboutFaqJsonLd) }}
        />
      )}
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Terminal prompt */}
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">cat /about/our-story.txt</span>
        </div>

        {/* Heading */}
        <h1 className="mb-16 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          our story<span className="glow text-t-accent">.</span>
        </h1>

        {/* Body paragraphs */}
        <div className="max-w-[72ch] space-y-8">
          <Story />
        </div>

        {/* Quick facts */}
        <div className="mt-16 max-w-[72ch] border border-t-surface/10 bg-t-surface/5 p-6 lg:p-8">
          <h2 className="mb-6 font-mono text-[0.65rem] tracking-[0.2em] text-t-accent uppercase">
            quick facts
          </h2>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="font-mono text-[0.6rem] tracking-[0.15em] text-t-surface/40 uppercase">
                  {f.label}
                </dt>
                <dd className="mt-1 font-mono text-[0.85rem] font-semibold text-t-surface">
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Newsletter */}
        <NewsletterForm
          formLocation="about"
          askName
          promise="Get updates on upcoming events, workshops, and community news."
        />

        <Faq />

        <SupportCta />
      </div>
    </main>
  )
}

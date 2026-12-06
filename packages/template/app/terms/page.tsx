import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { glossaryData } from './data'
import { GlossarySearch } from './GlossarySearch'

export const metadata = genMetadata({
  path: '/terms',
  title: `Bitcoin Glossary: 200+ Terms & Definitions | ${config.org.name}`,
  description: `The most comprehensive Bitcoin glossary with 200+ terms covering economics, technology, slang, key figures, and history. Learn Bitcoin from A to Z with ${config.location.city}'s Bitcoin community.`,
})

// Get total term count for display
const totalTerms = glossaryData.reduce((sum, cat) => sum + cat.terms.length, 0)

export default function TermsPage() {
  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Terminal prompt */}
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">cat /education/bitcoin-glossary.txt</span>
        </div>

        {/* Heading */}
        <h1 className="mb-6 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          bitcoin terms<span className="glow text-t-accent">.</span>
        </h1>

        {/* Intro */}
        <p className="mb-8 max-w-[72ch] font-sans text-[clamp(0.95rem,1.2vw,1.1rem)] leading-[1.8] text-t-surface/60">
          A comprehensive glossary of {totalTerms}+ Bitcoin terms covering economics, technology,
          culture, key participants, and history. The language of Bitcoin, explained.
        </p>

        {/* Client-side search component */}
        <GlossarySearch />

        {/* Bottom note */}
        <div className="mt-16 max-w-[72ch] border-t border-t-surface/10 pt-8">
          <p className="font-mono text-[0.7rem] text-t-surface/40">
            This glossary is maintained by {config.org.name} as an educational resource for the{' '}
            {config.location.city} Bitcoin community. Suggestions? Reach out at{' '}
            {config.contact.email}
          </p>
        </div>
      </div>
    </main>
  )
}

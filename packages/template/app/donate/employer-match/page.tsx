import Link from 'next/link'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import EmployerMatchSearch from './employer-match-search'

export const metadata = genMetadata({
  path: '/donate/employer-match',
  title: `Employer Matching | ${config.org.name}`,
  description: `Double your donation to ${config.org.name} through your employer's matching gift program. Search our database of companies that match charitable donations.`,
})

const steps = [
  {
    number: '01',
    title: 'Make your donation',
    description: `Donate to ${config.org.name} through any of our giving channels.`,
  },
  {
    number: '02',
    title: 'Request a donation receipt',
    description: 'We will provide an official 501(c)(3) donation receipt for your records.',
  },
  {
    number: '03',
    title: 'Submit to your employer',
    description:
      "Use your company's matching gift portal or contact HR to submit your match request.",
  },
  {
    number: '04',
    title: 'Employer sends matching donation',
    description: `Your employer verifies and sends a matching donation to ${config.org.name}.`,
  },
]

const matchingPlatforms = [
  { name: 'Benevity', url: 'https://benevity.com' },
  { name: 'YourCause', url: 'https://yourcause.com' },
  { name: 'CyberGrants', url: 'https://cybergrants.com' },
  { name: 'Double the Donation', url: 'https://doublethedonation.com' },
]

export default function EmployerMatchPage() {
  return (
    <main className="min-h-screen bg-t-dark text-t-surface">
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-6 pt-24 pb-16">
        <p className="mb-6 font-mono text-sm text-t-accent">
          $ grep --employer matching-programs.db
        </p>
        <h1 className="mb-4 font-mono text-3xl font-bold tracking-tight md:text-5xl">
          double your impact
        </h1>
        <p className="max-w-2xl text-lg text-t-surface/80">
          Many employers match charitable donations made by their employees.
          {config.org.name} helps you get your donation matched, effectively doubling your
          contribution to Bitcoin education in {config.location.city}.
        </p>
      </section>

      {/* Company Search — client component */}
      <EmployerMatchSearch />

      {/* Process Steps */}
      <section className="mx-auto max-w-5xl px-6 pb-16">
        <h2 className="mb-8 font-mono text-xl font-semibold text-t-accent md:text-2xl">
          how_it_works
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {steps.map((step) => (
            <div key={step.number} className="border border-t-accent/20 bg-t-dark-alt p-6">
              <span className="mb-3 block font-mono text-3xl font-bold text-t-accent/30">
                {step.number}
              </span>
              <h3 className="mb-2 font-mono text-lg font-semibold text-t-surface">{step.title}</h3>
              <p className="text-sm leading-relaxed text-t-surface/80">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Matching Platforms */}
      <section className="mx-auto max-w-5xl px-6 pb-16">
        <h2 className="mb-6 font-mono text-xl font-semibold text-t-accent md:text-2xl">
          check_your_employer
        </h2>
        <div className="border border-t-accent/20 bg-t-dark-alt p-6 md:p-8">
          <p className="mb-4 leading-relaxed text-t-surface/90">
            Many companies use third-party platforms to manage their matching gift programs. Check
            these common platforms to see if your employer participates:
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {matchingPlatforms.map((platform) => (
              <a
                key={platform.name}
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-t-surface/10 p-4 font-mono text-sm text-t-surface transition-colors hover:border-t-accent/30 hover:text-t-accent"
              >
                {platform.name}
                <span className="ml-2 text-t-surface/40">&rarr;</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Don't see your employer */}
      <section className="mx-auto max-w-5xl px-6 pb-16">
        <h2 className="mb-6 font-mono text-xl font-semibold text-t-accent md:text-2xl">
          dont_see_your_employer
        </h2>
        <div className="border-l-4 border-t-accent bg-t-dark-alt p-6 md:p-8">
          <p className="mb-4 leading-relaxed text-t-surface/90">
            Our database only includes a sample of companies that offer matching programs. Many more
            employers match charitable donations — contact your HR department to find out if your
            company participates.
          </p>
          <p className="mb-6 leading-relaxed text-t-surface/90">
            If your employer matches donations and you need our EIN or any documentation, reach out
            and we will provide everything you need.
          </p>
          <Link
            href="/contact"
            className="inline-block bg-t-accent px-8 py-3.5 font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            contact us
          </Link>
        </div>
      </section>

      {/* Back Link */}
      <section className="mx-auto max-w-5xl px-6 pb-24">
        <Link
          href="/donate"
          className="inline-block border border-t-surface/30 bg-transparent px-8 py-3.5 font-mono text-[0.75rem] tracking-[0.06em] text-t-surface/70 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
        >
          &larr; back to donate
        </Link>
      </section>
    </main>
  )
}

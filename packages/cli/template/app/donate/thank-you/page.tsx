import { Suspense } from 'react'
import Link from 'next/link'
import { genMetadata } from '@/lib/og'
import { DonationDetails } from './donation-details'
import config from '@/site.config'

export const metadata = genMetadata({
  path: '/donate/thank-you',
  noIndex: true,
  title: `Thank You — ${config.org.name}`,
  description: `Thank you for your generous donation to ${config.org.name}. Your support fuels Bitcoin education and community building in ${config.location.city}.`,
})

const IMPACT = [
  {
    n: '01',
    title: 'bitcoin education',
    body: 'Free workshops, study groups, and educational resources that help people understand Bitcoin — from first principles to running their own node.',
  },
  {
    n: '02',
    title: 'community events',
    body: `Regular meetups, special events, hackathons, and gatherings that bring together builders, educators, and curious minds across ${config.location.areaDescription}.`,
  },
  {
    n: '03',
    title: 'keeping the mission alive',
    body: `Infrastructure, tools, and operations that keep ${config.org.shortName} running — because the work of educating and advocating for sound money never stops.`,
  },
]

export default function ThankYouPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-t-dark text-t-surface">
      {/* Subtle radial glow */}
      <div className="pointer-events-none absolute top-0 left-1/2 size-[800px] -translate-x-1/2 rounded-full bg-t-accent/[0.04] blur-[120px]" />

      <div className="relative z-10 mx-auto max-w-3xl px-6 pt-36 pb-24 lg:pt-48 lg:pb-36">
        {/* Terminal prompt */}
        <div className="mb-8 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/60">
            echo &quot;thank you&quot; &gt;&gt; /var/log/supporters.txt
          </span>
        </div>

        {/* Heading with checkmark */}
        <div className="mb-6 flex items-center gap-5">
          <div className="inline-flex size-14 shrink-0 items-center justify-center border-2 border-t-accent/40 text-t-accent sm:size-16">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-7 sm:size-8"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h1 className="font-mono text-[clamp(2.5rem,7vw,5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            thank you<span className="glow text-t-accent">.</span>
          </h1>
        </div>

        <div className="mb-12 max-w-[55ch] border-l-2 border-t-accent pl-6">
          <p className="font-sans text-[1.05rem] leading-[1.8] text-t-surface/75">
            Your generosity means the world to us. Every dollar and every sat goes directly toward
            building something that matters — a community grounded in sound money principles.
          </p>
        </div>

        {/* Donation details (client component, reads ?order= param) */}
        <Suspense>
          <DonationDetails />
        </Suspense>

        {/* Impact blocks */}
        <div className="mb-14 space-y-1">
          {IMPACT.map(({ n, title, body }) => (
            <div key={n} className="flex items-start gap-4 border border-t-surface/12 p-5">
              <span className="mt-0.5 shrink-0 font-mono text-[0.7rem] text-t-accent">{n}</span>
              <div>
                <h3 className="mb-1 font-mono text-[0.85rem] font-semibold text-t-surface lowercase">
                  {title}
                </h3>
                <p className="font-sans text-[0.85rem] leading-relaxed text-t-surface/55">{body}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Quote / message */}
        <div className="mb-14 border border-t-accent/20 bg-t-accent/[0.03] p-6">
          <p className="mb-3 font-mono text-[0.7rem] tracking-wider text-t-accent/50 uppercase">
            from our team
          </p>
          <p className="font-sans text-[0.95rem] leading-[1.8] text-t-surface/65 italic">
            &ldquo;{config.org.shortName} exists because people like you believe that financial
            literacy and sovereignty matter. Your donation isn&apos;t just funding an organization —
            it&apos;s investing in a future where everyone has access to sound money education. We
            don&apos;t take that lightly.&rdquo;
          </p>
        </div>

        {/* Tax info */}
        <div className="mb-14 border-l-2 border-t-surface/15 pl-5">
          <p className="font-mono text-[0.7rem] leading-relaxed text-t-surface/40">
            {config.org.name} is a registered {config.legal.nonprofitStatus} nonprofit. Your
            donation is tax-deductible to the extent allowed by law. A receipt will be sent to your
            email for your records.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-4">
          <Link
            href="/"
            className="bg-t-accent px-7 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.04em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            back to home
          </Link>
          <Link
            href="/events"
            className="border border-t-surface/20 px-7 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.04em] text-t-surface/70 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
          >
            see upcoming events
          </Link>
        </div>
      </div>
    </main>
  )
}

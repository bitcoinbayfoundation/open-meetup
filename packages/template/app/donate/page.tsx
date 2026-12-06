import Link from 'next/link'
import config from '@/site.config'
import { donationTiers, faqs as allFaqs, type DonationTier, type TierPrice } from '@/lib/content'
import { isDonationCheckoutEnabled } from '@/lib/zaprite'
import { QuickDonate } from './quick-donate'

const faqs = allFaqs.donate

function priceLabel({ amount, interval }: TierPrice): string {
  return `$${amount.toLocaleString('en-US')}/${interval}`
}

function Hero() {
  return (
    <section className="mx-auto max-w-[1400px] px-6 pt-32 pb-16 lg:px-12 lg:pt-44">
      <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span>
        <span className="text-t-surface/70">./support.sh</span>
      </div>
      <h1 className="mb-6 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
        donate<span className="glow text-t-accent">.</span>
      </h1>
      <p className="max-w-2xl text-lg leading-relaxed text-t-surface/60">
        Your contribution helps us continue our mission of Bitcoin education and advocacy.
      </p>
    </section>
  )
}

function TierCard({ tier }: { tier: DonationTier }) {
  return (
    <div className="flex flex-col border-2 border-t-accent bg-t-dark-alt p-6 md:p-8">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h3 className="font-mono text-2xl font-semibold text-t-surface">{tier.name}</h3>
        <span className="font-mono text-lg text-t-accent">{priceLabel(tier.prices[0])}</span>
      </div>
      <p className="mb-5 text-sm leading-relaxed text-t-surface/80">{tier.description}</p>
      {tier.perks.length > 0 && (
        <>
          <p className="mb-2 font-mono text-xs text-t-accent/90">free_with_your_donation:</p>
          <ul className="mb-6 space-y-2">
            {tier.perks.map((perk) => (
              <li key={perk} className="flex gap-2 text-sm text-t-surface/80">
                <span className="shrink-0 text-t-accent">▸</span>
                <span>{perk}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-auto grid gap-3 sm:grid-flow-col">
        {tier.prices.map((price) => (
          <a
            key={price.interval}
            href={price.link}
            target="_blank"
            rel="noopener noreferrer"
            className="block bg-t-accent px-4 py-3.5 text-center font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            join — {priceLabel(price)}
          </a>
        ))}
      </div>
    </div>
  )
}

function MembershipTiers() {
  if (donationTiers.length === 0) return null
  return (
    <section className="mx-auto max-w-[1400px] px-6 pb-16 lg:px-12">
      <h2 className="mb-8 font-mono text-xl font-semibold text-t-accent md:text-2xl">
        membership_tiers
      </h2>
      <div className="grid gap-6 md:grid-cols-2">
        {donationTiers.map((tier) => (
          <TierCard key={tier.name} tier={tier} />
        ))}
      </div>
    </section>
  )
}

function OneTimeDonation() {
  return (
    <section className="mx-auto max-w-[1400px] px-6 pb-16 lg:px-12">
      <h2 className="mb-8 font-mono text-xl font-semibold text-t-accent md:text-2xl">
        quick_donate
      </h2>
      {isDonationCheckoutEnabled ? (
        <QuickDonate />
      ) : (
        <p className="border border-t-accent/30 bg-t-dark-alt p-6 text-sm text-t-surface/80">
          {config.donations.customDonateMessage ?? (
            <>
              Online donations aren&apos;t set up yet.{' '}
              <Link href="/contact" className="text-t-accent hover:underline">
                Contact us
              </Link>{' '}
              to give.
            </>
          )}
        </p>
      )}
    </section>
  )
}

function OtherWays() {
  return (
    <section className="mx-auto max-w-[1400px] px-6 pb-16 lg:px-12">
      <h2 className="mb-8 font-mono text-xl font-semibold text-t-accent md:text-2xl">
        other_ways_to_give
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/donate/daf"
          className="group block border border-t-accent/30 bg-t-dark-alt p-6 transition-colors hover:border-t-accent"
        >
          <h3 className="mb-2 font-mono text-lg font-semibold text-t-surface transition-colors group-hover:text-t-accent">
            donor-advised funds
          </h3>
          <p className="text-sm text-t-surface/80">
            Recommend a grant of bitcoin or dollars from your donor-advised fund.
          </p>
          <span className="mt-4 inline-block font-mono text-sm text-t-accent">
            $ cd /donate/daf &rarr;
          </span>
        </Link>
        <Link
          href="/donate/employer-match"
          className="group block border border-t-accent/30 bg-t-dark-alt p-6 transition-colors hover:border-t-accent"
        >
          <h3 className="mb-2 font-mono text-lg font-semibold text-t-surface transition-colors group-hover:text-t-accent">
            employer matching
          </h3>
          <p className="text-sm text-t-surface/80">
            Double your impact through your employer&apos;s matching gift program.
          </p>
          <span className="mt-4 inline-block font-mono text-sm text-t-accent">
            $ cd /donate/employer-match &rarr;
          </span>
        </Link>
      </div>
    </section>
  )
}

function Faq() {
  if (faqs.length === 0) return null
  return (
    <section className="mx-auto max-w-[1400px] px-6 pb-16 lg:px-12">
      <h2 className="mb-8 font-mono text-xl font-semibold text-t-accent md:text-2xl">
        frequently_asked_questions
      </h2>
      <div className="grid gap-3">
        {faqs.map((faq) => (
          <details key={faq.question} className="group border border-t-accent/20 bg-t-dark-alt">
            <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-mono text-sm text-t-surface transition-colors hover:text-t-accent">
              <span>{faq.question}</span>
              <span className="ml-4 shrink-0 text-lg text-t-accent transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="border-t border-t-accent/10 px-5 pt-4 pb-5 text-sm text-t-surface/80">
              {faq.answer}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}

function Disclaimer() {
  return (
    <section className="mx-auto max-w-[1400px] px-6 pb-24 lg:px-12">
      <div className="border border-t-accent/20 bg-t-dark-alt/50 p-6">
        <p className="font-mono text-xs leading-relaxed text-t-surface/60">
          {config.org.name} does not provide tax or legal advice. This information is educational
          only and cannot be relied upon as tax advice. Please consult with an attorney, CPA, or
          other tax advisor for personalized guidance.
        </p>
      </div>
    </section>
  )
}

export default function DonatePage() {
  return (
    <main className="min-h-screen bg-t-dark text-t-surface">
      <Hero />
      <MembershipTiers />
      <OneTimeDonation />
      <OtherWays />
      <Faq />
      <Disclaimer />
    </main>
  )
}

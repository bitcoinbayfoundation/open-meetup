import Link from 'next/link'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'

export const metadata = genMetadata({
  path: '/donate/daf',
  title: `Donor-Advised Funds | ${config.org.name}`,
  description: `Give bitcoin or dollars to ${config.org.name} through your donor-advised fund. Maximize your charitable impact and recommend a grant in a few minutes.`,
})

const benefits = [
  {
    title: 'Give appreciated bitcoin',
    description:
      'Many DAF sponsors accept bitcoin directly. Contributing appreciated bitcoin can avoid capital gains taxes on the appreciation.',
  },
  {
    title: 'Deduct now, grant later',
    description:
      'You take the tax deduction in the year you contribute, then recommend grants to the nonprofits you support whenever you are ready.',
  },
  {
    title: 'Less paperwork',
    description:
      'The fund sponsor handles conversions, receipts, record-keeping and grant payments, so you get one receipt for all your giving.',
  },
  {
    title: 'Give anonymously if you like',
    description:
      'Most sponsors let you share your name with the nonprofit or keep the grant anonymous.',
  },
]

/** What a donor's DAF sponsor asks for when they recommend a grant. */
function GrantDetails() {
  const details = [
    { label: 'legal name', value: config.org.name },
    { label: 'tax id (EIN)', value: config.legal.ein },
    { label: 'status', value: config.legal.nonprofitStatus },
    { label: 'contact', value: config.contact.email },
  ]
  return (
    <section className="mx-auto max-w-5xl px-6 pb-16">
      <h2 className="mb-6 font-mono text-xl font-semibold text-t-accent md:text-2xl">
        recommend_a_grant
      </h2>
      <div className="border-l-4 border-t-accent bg-t-dark-alt p-6 md:p-8">
        <p className="mb-6 leading-relaxed text-t-surface/90">
          Sign in to your DAF sponsor, choose &ldquo;recommend a grant,&rdquo; and search for{' '}
          {config.org.name}. If the sponsor asks, these are the details you need:
        </p>
        <dl className="grid gap-3 font-mono text-sm sm:grid-cols-2">
          {details.map(({ label, value }) => (
            <div key={label} className="border border-t-surface/10 p-4">
              <dt className="mb-1 text-[0.65rem] tracking-wider text-t-surface/50 uppercase">
                {label}
              </dt>
              <dd className="text-t-surface">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

export default function DafPage() {
  return (
    <main className="min-h-screen bg-t-dark text-t-surface">
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-6 pt-24 pb-16">
        <p className="mb-6 font-mono text-sm text-t-accent">$ cat /donate/daf-info.txt</p>
        <h1 className="mb-4 font-mono text-3xl font-bold tracking-tight md:text-5xl">
          donor-advised funds
        </h1>
        <p className="max-w-2xl text-lg text-t-surface/80">
          Maximize your impact by giving through your donor-advised fund
        </p>
      </section>

      {/* What is a DAF */}
      <section className="mx-auto max-w-5xl px-6 pb-16">
        <h2 className="mb-6 font-mono text-xl font-semibold text-t-accent md:text-2xl">
          what_is_a_donor_advised_fund
        </h2>
        <div className="border border-t-accent/20 bg-t-dark-alt p-6 md:p-8">
          <p className="mb-4 leading-relaxed text-t-surface/90">
            A donor-advised fund (DAF) is a charitable giving vehicle that allows you to make an
            irrevocable contribution, receive an immediate tax deduction, and then recommend grants
            to your favorite nonprofits over time.
          </p>
          <p className="leading-relaxed text-t-surface/90">
            With Bitcoin-native DAFs, you can contribute Bitcoin directly, avoiding capital gains
            taxes on appreciated assets while maximizing the value of your donation. The fund
            sponsor handles the administrative burden, including tax receipts, record-keeping, and
            grant distribution.
          </p>
        </div>
      </section>

      <GrantDetails />

      {/* Benefits */}
      <section className="mx-auto max-w-5xl px-6 pb-16">
        <h2 className="mb-8 font-mono text-xl font-semibold text-t-accent md:text-2xl">
          why_give_through_a_daf
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {benefits.map((benefit) => (
            <div key={benefit.title} className="border-l-4 border-t-accent bg-t-dark-alt p-6">
              <h3 className="mb-3 font-mono text-lg font-semibold text-t-surface">
                {benefit.title}
              </h3>
              <p className="text-sm leading-relaxed text-t-surface/80">{benefit.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-6 pb-16">
        <div className="flex flex-col gap-4 sm:flex-row">
          <Link
            href="/contact"
            className="inline-block bg-t-accent px-8 py-3.5 text-center font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            questions? contact us
          </Link>
          <Link
            href="/donate"
            className="inline-block border border-t-surface/30 bg-transparent px-8 py-3.5 text-center font-mono text-[0.75rem] tracking-[0.06em] text-t-surface/70 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
          >
            &larr; back to donate
          </Link>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="mx-auto max-w-5xl px-6 pb-24">
        <div className="border border-t-accent/20 bg-t-dark-alt/50 p-6">
          <p className="font-mono text-xs leading-relaxed text-t-surface/70">
            {config.org.name} does not operate a donor-advised fund. DAF services are provided by
            the fund sponsor you choose. {config.org.name} does not provide tax or legal advice.
            Please consult with a tax advisor.
          </p>
        </div>
      </section>
    </main>
  )
}

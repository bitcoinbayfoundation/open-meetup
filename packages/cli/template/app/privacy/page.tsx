import { genMetadata } from '@/lib/og'
import { hasText } from '@/lib/text'
import config from '@/site.config'

export const metadata = genMetadata({
  path: '/privacy',
  title: `Privacy Policy | ${config.org.name}`,
  description: `${config.org.name}'s privacy policy. We collect minimal data, never sell your information, and respect your right to financial privacy.`,
})

/** Google Analytics loads only when a GA4 measurement ID is configured; the policy says so only then. */
const usesGoogleAnalytics = hasText(config.analytics?.ga4MeasurementId)

const sections = [
  {
    heading: 'what we collect',
    content: [
      "We keep it minimal. When you subscribe to our newsletter, we store your email address. When you use our contact form, we store your name, email, and message. That's it.",
      usesGoogleAnalytics
        ? "Our website collects basic analytics data (page views, referral source, device type, and actions like newsletter sign-ups, RSVPs and donations) through Vercel Analytics and Google Analytics. We use Google Analytics to measure whether the free search ads we run through Google's Ad Grants program for nonprofits bring people to our classes and events."
        : 'Our website collects basic analytics data (page views, referral source, device type, and actions like newsletter sign-ups, RSVPs and donations) through Vercel Analytics.',
    ],
  },
  {
    heading: 'how we use it',
    content: [
      `Your email is used to send you ${config.org.name} newsletters and event updates — nothing more. Contact form submissions go directly to our team so we can respond to your inquiry.`,
      'We never sell, rent, or trade your personal information to third parties. We never will.',
    ],
  },
  {
    heading: 'third parties',
    content: [
      usesGoogleAnalytics
        ? 'We use a small number of services to operate this website: Vercel for hosting and analytics, Google Analytics to measure our Google Ad Grants search ads, and our email service provider for newsletters. These services process data on our behalf and are bound by their own privacy policies.'
        : 'We use a small number of services to operate this website: Vercel for hosting and analytics, and our email service provider for newsletters. These services process data on our behalf and are bound by their own privacy policies.',
      usesGoogleAnalytics
        ? 'We do not show ads on this site, and we do not embed social media tracking pixels. In Google Analytics we have turned off Google signals and ad personalization, so your visit is not used to build an advertising profile. We have no interest in surveillance capitalism.'
        : 'We do not show ads on this site, and we do not embed social media tracking pixels. We have no interest in surveillance capitalism.',
    ],
  },
  {
    heading: 'cookies',
    content: [
      usesGoogleAnalytics
        ? "We use essential cookies required for the website to function (such as signing in). Google Analytics also sets first-party cookies (such as _ga) to count visits and conversions. We do not use cookies for ad personalization, remarketing, or profiling. To opt out of Google Analytics, turn on your browser's tracking protection or install Google's opt-out add-on at tools.google.com/dlpage/gaoptout."
        : 'We use only essential cookies required for the website to function (such as signing in). We do not use cookies for advertising, remarketing, or profiling.',
    ],
  },
  {
    heading: 'your rights',
    content: [
      'You can unsubscribe from our newsletter at any time using the link in any email. If you want your data deleted entirely, email us and we will remove it promptly.',
      'We believe in your right to privacy — both financial and digital. We build and operate this site with that principle in mind.',
    ],
  },
  {
    heading: 'data security',
    content: [
      'We take reasonable measures to protect the data we hold. Our site is served over HTTPS, and access to any stored data is restricted to authorized team members.',
    ],
  },
  {
    heading: 'changes to this policy',
    content: [
      'If we update this policy, we will post the revised version here with a new date. We will not materially change how we use your data without notice.',
    ],
  },
  {
    heading: 'contact',
    content: [
      `Questions about this policy? Reach out at ${config.contact.email} or use our contact form at ${config.contact.domain}/contact.`,
    ],
  },
]

export default function PrivacyPage() {
  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Terminal prompt */}
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">cat /legal/privacy-policy.txt</span>
        </div>

        {/* Heading */}
        <h1 className="mb-6 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          privacy policy<span className="glow text-t-accent">.</span>
        </h1>

        {/* Intro */}
        <p className="mb-16 max-w-[72ch] font-sans text-[clamp(0.95rem,1.2vw,1.1rem)] leading-[1.8] text-t-surface/60">
          {config.org.name} is a {config.legal.nonprofitStatus} nonprofit based in{' '}
          {config.location.city}, {config.location.state}, that respects your privacy. We collect as
          little data as possible and never monetize your information. This policy explains what we
          collect, why, and what we do with it.
        </p>

        {/* Last updated */}
        <p className="mb-12 font-mono text-[0.65rem] text-t-surface/40">
          last updated: october 2026
        </p>

        {/* Sections */}
        <div className="max-w-[72ch] space-y-10">
          {sections.map((section) => (
            <section key={section.heading} className="border-l-2 border-t-accent/40 pl-6">
              <h2 className="mb-4 font-mono text-[clamp(1.1rem,2vw,1.4rem)] font-bold tracking-tight text-t-surface lowercase">
                {section.heading}
              </h2>
              {section.content.map((paragraph) => (
                <p
                  key={paragraph}
                  className="mb-3 font-sans text-[clamp(0.92rem,1.1vw,1.05rem)] leading-[1.8] text-t-surface/70 last:mb-0"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        {/* Bottom note */}
        <div className="mt-16 max-w-[72ch] border-t border-t-surface/10 pt-8">
          <p className="font-mono text-[0.7rem] text-t-surface/40">
            tl;dr: we never sell your data, we measure only what our nonprofit programs need, and we
            think privacy is a human right.
          </p>
        </div>
      </div>
    </main>
  )
}

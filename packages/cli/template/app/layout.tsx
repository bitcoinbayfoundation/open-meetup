import type { Metadata } from 'next'
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'
import config from '@/site.config'
import { serializeJsonLd } from '@/lib/json-ld'
import { DEFAULT_OG_IMAGE } from '@/lib/og'
import './globals.css'
import Nav from './nav'
import Footer from './footer'
import { HIDDEN_PATHS } from '@/lib/feature-pages'
import Telemetry from './telemetry'
import { hasText } from '@/lib/text'

const plexSans = IBM_Plex_Sans({
  variable: '--font-plex-sans',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
})

const plexMono = IBM_Plex_Mono({
  variable: '--font-plex-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

const shareTitle = `${config.org.name} — ${config.location.city}'s Bitcoin Community`
const shareDescription = `${config.location.city}'s ${config.legal.nonprofitStatus} nonprofit for Bitcoin education, meetups, and community events. Join us in ${config.location.city}, ${config.location.stateAbbrev}.`

export const metadata: Metadata = {
  title: `${config.org.name} — Bitcoin Meetups in ${config.location.city}, ${config.location.stateAbbrev}`,
  description: config.org.description,
  keywords: config.seo.keywords,
  icons: {
    icon: '/favicon.svg',
  },
  openGraph: {
    title: shareTitle,
    description: shareDescription,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${config.org.name} — Bitcoin community in ${config.location.city}, ${config.location.state}`,
      },
    ],
    type: 'website',
    siteName: config.org.name,
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: shareTitle,
    description: shareDescription,
    images: [DEFAULT_OG_IMAGE],
  },
  metadataBase: new URL(
    hasText(process.env.BETTER_AUTH_URL) ? process.env.BETTER_AUTH_URL : config.url,
  ),
  // No canonical here: every page would inherit the homepage's. Pages set
  // their own through genMetadata({ path }).
  other: {
    generator: 'Open Meetup',
  },
}

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'NonprofitOrganization',
  name: config.org.name,
  alternateName: config.org.shortName,
  url: config.url,
  logo: `${config.url}/brand/logo.svg`,
  image: `${config.url}${DEFAULT_OG_IMAGE}`,
  description: config.org.description,
  foundingDate: config.org.foundedDate,
  taxID: config.legal.ein,
  nonprofitStatus: config.legal.nonprofitStatus,
  areaServed: {
    '@type': 'City',
    name: config.location.city,
    containedInPlace: {
      '@type': 'State',
      name: config.location.state,
    },
  },
  address: {
    '@type': 'PostalAddress',
    streetAddress: config.location.streetAddress,
    addressLocality: config.location.locality,
    addressRegion: config.location.stateAbbrev,
    postalCode: config.location.postalCode,
    addressCountry: config.location.country,
  },
  sameAs: [
    ...Object.values(config.socials),
    ...(config.meetup ? [`https://www.meetup.com/${config.meetup.groupSlug}/`] : []),
  ].filter(hasText),
  keywords: config.seo.keywords.join(', '),
  knowsAbout: [
    'Bitcoin',
    'Blockchain Technology',
    'Lightning Network',
    'Digital Currency',
    'Sound Money',
    'Self-Custody',
  ],
}

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: config.org.name,
  alternateName: config.org.shortName,
  url: config.url,
  description: config.org.description,
  publisher: {
    '@type': 'Organization',
    name: config.org.name,
    url: config.url,
  },
  inLanguage: 'en-US',
}

/** The palette from site.config, over the defaults in globals.css. */
const themeCss = `:root {
  --theme-dark: ${config.theme.colors.dark};
  --theme-dark-alt: ${config.theme.colors.darkAlt};
  --theme-primary: ${config.theme.colors.primary};
  --theme-accent: ${config.theme.colors.accent};
  --theme-accent-alt: ${config.theme.colors.accentAlt};
  --theme-highlight: ${config.theme.colors.highlight};
  --theme-warm: ${config.theme.colors.warm};
  --theme-surface: ${config.theme.colors.surface};
  --theme-white: ${config.theme.colors.white};
}`

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexMono.variable} dark scroll-smooth antialiased`}
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="min-h-screen">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd) }}
        />
        <Nav hiddenPaths={HIDDEN_PATHS} />
        {children}
        <Footer hiddenPaths={HIDDEN_PATHS} />
        <Telemetry
          gaId={
            process.env.VERCEL_ENV === 'production' ? config.analytics?.ga4MeasurementId : undefined
          }
        />
      </body>
    </html>
  )
}

import { Html, Head, Body, Container, Section, Img, Text, Link, Preview } from 'react-email'
import config from '../site.config'
import { hasText } from '../lib/text'

const BASE_URL = config.url

/** `#rrggbb` at the given opacity. Email clients don't read CSS variables. */
function withAlpha(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

const theme = config.theme.colors

const colors = {
  dark: theme.dark,
  surface: theme.surface,
  accent: theme.accent,
  dimmed: withAlpha(theme.surface, 0.5),
  faint: withAlpha(theme.surface, 0.35),
  border: withAlpha(theme.surface, 0.15),
  /** The faint fill behind a boxed block (event details, a quoted message). */
  panel: withAlpha(theme.surface, 0.04),
}

const monoFont = config.theme.fonts.mono
const fontStack = `'${monoFont}', 'Menlo', 'Consolas', 'Liberation Mono', monospace`

function EmailHead() {
  const fontCss = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(monoFont)}:wght@400;600&display=swap`
  return (
    <Head>
      {/* Clients that load web fonts (Apple Mail, iOS) use it; the rest fall back. */}
      <link rel="stylesheet" href={fontCss} />
      <meta name="color-scheme" content="dark" />
      <meta name="supported-color-schemes" content="dark" />
    </Head>
  )
}

/** The banner image from site.config.ts, or the org name set in type. */
function Header() {
  const image = config.email.headerImage
  return (
    <Section style={{ marginBottom: '32px' }}>
      {hasText(image) ? (
        <Img
          src={image}
          alt={config.org.name}
          width={552}
          style={{ width: '100%', maxWidth: '552px', height: 'auto', display: 'block' }}
        />
      ) : (
        <Text
          style={{
            fontFamily: fontStack,
            fontSize: '16px',
            fontWeight: 600,
            color: colors.surface,
            margin: 0,
          }}
        >
          <span style={{ color: colors.accent }}>{'>'}</span> {config.org.name}
        </Text>
      )}
    </Section>
  )
}

const SOCIALS: (keyof typeof config.socials)[] = [
  'x',
  'nostr',
  'instagram',
  'youtube',
  'facebook',
  'github',
]

function footerLinks(websiteUrl: string): { label: string; href: string }[] {
  const socials = SOCIALS.flatMap((label) => {
    const href = config.socials[label]
    return hasText(href) ? [{ label, href }] : []
  })
  return [...socials, { label: 'website', href: websiteUrl }]
}

/** Street, then "City, ST 12345": the postal address bulk email must carry. */
function postalAddress(): string[] {
  const { streetAddress, city, stateAbbrev, postalCode } = config.location
  const region = [stateAbbrev, postalCode].filter(hasText).join(' ')
  return [streetAddress, [city, region].filter(hasText).join(', ')].filter(hasText)
}

const footerText = {
  fontFamily: fontStack,
  fontSize: '11px',
  lineHeight: '1.6',
  color: colors.faint,
}

function Footer({
  websiteUrl,
  unsubscribeUrl,
}: {
  websiteUrl: string
  /** Omitted for one-to-one emails: no unsubscribe link. */
  unsubscribeUrl: string | undefined
}) {
  return (
    <>
      <Section style={{ marginTop: '40px' }}>
        <Text
          style={{
            color: colors.border,
            fontFamily: fontStack,
            fontSize: '14px',
            lineHeight: '1',
            margin: '0 0 24px',
            letterSpacing: '0.1em',
          }}
        >
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        </Text>
      </Section>

      <Section>
        <Text style={{ ...footerText, margin: '0 0 12px' }}>
          {[config.org.name, ...postalAddress(), config.org.description].map((line, i) => (
            <span key={line}>
              {i > 0 && <br />}
              {line}
            </span>
          ))}
        </Text>

        <Text style={{ ...footerText, margin: '0 0 16px' }}>
          {footerLinks(websiteUrl).map(({ label, href }, i) => (
            <span key={label}>
              {i > 0 && '  ·  '}
              <Link href={href} style={{ color: colors.dimmed, textDecoration: 'none' }}>
                {label}
              </Link>
            </span>
          ))}
        </Text>

        {unsubscribeUrl !== undefined && (
          <Link
            href={unsubscribeUrl}
            style={{ ...footerText, textDecoration: 'underline', textUnderlineOffset: '2px' }}
          >
            unsubscribe
          </Link>
        )}
      </Section>
    </>
  )
}

interface BaseLayoutProps {
  previewText: string
  children: React.ReactNode
  unsubscribeUrl?: string
  newsletterId?: string
  /** One-to-one emails (claim updates): no unsubscribe link */
  transactional?: boolean
}

export function BaseLayout({
  previewText,
  children,
  unsubscribeUrl = '{{{RESEND_UNSUBSCRIBE_URL}}}',
  newsletterId,
  transactional = false,
}: BaseLayoutProps) {
  const websiteUrl = hasText(newsletterId)
    ? `${BASE_URL}?utm_source=newsletter&utm_medium=email&utm_campaign=${newsletterId}`
    : BASE_URL
  return (
    <Html lang="en" dir="ltr">
      <EmailHead />
      <Preview>{previewText}</Preview>
      <Body
        style={{
          backgroundColor: colors.dark,
          margin: 0,
          padding: 0,
          fontFamily: fontStack,
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        <Container
          style={{
            maxWidth: '600px',
            margin: '0 auto',
            padding: '40px 24px 32px',
          }}
        >
          <Header />

          {children}

          <Footer
            websiteUrl={websiteUrl}
            unsubscribeUrl={transactional ? undefined : unsubscribeUrl}
          />
        </Container>
      </Body>
    </Html>
  )
}

export { colors, fontStack, BASE_URL }

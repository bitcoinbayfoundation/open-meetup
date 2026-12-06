import type { ComponentProps } from 'react'
import { Section, Text, Link, Markdown } from 'react-email'
import { render } from '@react-email/render'
import { SITE_TIMEZONE } from '../lib/datetime'
import type { Newsletter } from '../lib/newsletters'
import { hasText } from '../lib/text'
import { BaseLayout, colors, fontStack } from './base-layout'
import { rewriteMarkdownLinks, wrapTrackingUrl } from './link-tracking'
import { Eyebrow, Headline, PrimaryButton } from './parts'

interface UpcomingEvent {
  date: string
  name: string
  details: string
  url?: string
}

interface NewsletterEmailProps {
  id?: string
  date: string
  title: string
  body: string
  events?: UpcomingEvent[]
  promoText?: string
  promoButtonLabel?: string
  promoButtonUrl?: string
}

type MarkdownStyles = NonNullable<ComponentProps<typeof Markdown>['markdownCustomStyles']>

const bodyMarkdownStyles: MarkdownStyles = {
  h1: {
    fontFamily: fontStack,
    fontSize: '22px',
    fontWeight: '600',
    color: colors.surface,
    lineHeight: '1.3',
    marginTop: '28px',
    marginBottom: '12px',
  },
  h2: {
    fontFamily: fontStack,
    fontSize: '11px',
    fontWeight: '600',
    color: colors.accent,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    marginTop: '24px',
    marginBottom: '12px',
  },
  p: {
    fontFamily: fontStack,
    fontSize: '14px',
    color: colors.surface,
    lineHeight: '1.7',
    marginTop: '0',
    marginBottom: '16px',
  },
  li: {
    fontFamily: fontStack,
    fontSize: '14px',
    color: colors.surface,
    lineHeight: '1.7',
    marginBottom: '4px',
  },
  link: {
    color: colors.accent,
    textDecoration: 'underline',
    textUnderlineOffset: '2px',
  },
  blockQuote: {
    borderLeft: `2px solid ${colors.accent}`,
    paddingLeft: '16px',
    marginLeft: '0',
    fontStyle: 'italic',
    color: colors.dimmed,
  },
  bold: {
    color: colors.surface,
    fontWeight: '600',
  },
  italic: {
    color: colors.dimmed,
  },
  hr: {
    borderColor: colors.border,
    marginTop: '24px',
    marginBottom: '24px',
  },
  image: {
    maxWidth: '100%',
    height: 'auto',
    display: 'block',
    marginTop: '16px',
    marginBottom: '16px',
    borderRadius: '4px',
  },
}

const promoMarkdownStyles: MarkdownStyles = {
  p: {
    fontFamily: fontStack,
    fontSize: '14px',
    color: colors.surface,
    lineHeight: '1.7',
    marginTop: '0',
    marginBottom: '12px',
  },
  li: {
    fontFamily: fontStack,
    fontSize: '14px',
    color: colors.surface,
    lineHeight: '1.7',
    marginBottom: '4px',
  },
  link: {
    color: colors.accent,
    textDecoration: 'underline',
    textUnderlineOffset: '2px',
  },
  bold: {
    color: colors.surface,
    fontWeight: '600',
  },
  italic: {
    color: colors.dimmed,
  },
}

function Masthead({ date, title }: { date: string; title: string }) {
  return (
    <>
      {/* Date stamp */}
      <Section>
        <Text
          style={{
            fontFamily: fontStack,
            fontSize: '12px',
            color: colors.dimmed,
            margin: '0 0 4px',
          }}
        >
          <span style={{ color: colors.accent }}>{date}</span>
        </Text>
      </Section>

      {/* Title */}
      <Section style={{ marginBottom: '28px' }}>
        <Headline>{title}</Headline>
      </Section>
    </>
  )
}

function NewsletterBody({ body }: { body: string }) {
  return (
    <Section style={{ marginBottom: '32px' }}>
      <Markdown
        markdownContainerStyles={{
          fontFamily: fontStack,
          fontSize: '14px',
          color: colors.surface,
          lineHeight: '1.7',
        }}
        markdownCustomStyles={bodyMarkdownStyles}
      >
        {body}
      </Markdown>
    </Section>
  )
}

function Promo({
  text,
  buttonLabel,
  buttonUrl,
}: {
  text: string
  buttonLabel: string | undefined
  buttonUrl: string | undefined
}) {
  return (
    <Section
      style={{
        backgroundColor: colors.panel,
        border: `1px solid ${colors.border}`,
        padding: '20px 24px',
        marginBottom: '32px',
      }}
    >
      <Markdown
        markdownContainerStyles={{
          marginBottom: '16px',
        }}
        markdownCustomStyles={promoMarkdownStyles}
      >
        {text}
      </Markdown>
      {hasText(buttonLabel) && hasText(buttonUrl) && (
        <PrimaryButton href={buttonUrl}>{buttonLabel}</PrimaryButton>
      )}
    </Section>
  )
}

function EventCard({ event, first }: { event: UpcomingEvent; first: boolean }) {
  return (
    <Section
      style={{
        borderLeft: `2px solid ${first ? colors.accent : colors.border}`,
        paddingLeft: '16px',
        marginBottom: '16px',
      }}
    >
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '12px',
          color: colors.accent,
          margin: '0 0 2px',
        }}
      >
        {event.date}
      </Text>
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '14px',
          fontWeight: 600,
          color: colors.surface,
          margin: '0 0 2px',
        }}
      >
        {event.name}
      </Text>
      <Text
        style={{
          fontFamily: fontStack,
          fontSize: '12px',
          color: colors.dimmed,
          margin: '0',
        }}
      >
        {event.details}
      </Text>
    </Section>
  )
}

function UpcomingEvents({ events, id }: { events: UpcomingEvent[]; id: string | undefined }) {
  return (
    <Section style={{ marginBottom: '16px' }}>
      <Eyebrow margin="0 0 16px">{'>'} upcoming events</Eyebrow>
      {events.map((event, i) => {
        const content = <EventCard event={event} first={i === 0} />
        const key = `${event.date}|${event.name}|${event.details}`

        return hasText(event.url) ? (
          <Link
            key={key}
            href={hasText(id) ? wrapTrackingUrl(event.url, id) : event.url}
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            {content}
          </Link>
        ) : (
          <div key={key}>{content}</div>
        )
      })}
    </Section>
  )
}

export function NewsletterEmail({
  id,
  date,
  title,
  body,
  events,
  promoText,
  promoButtonLabel,
  promoButtonUrl,
}: NewsletterEmailProps) {
  // Rewrite outbound links to route through /r/nl:<id> so we can track clicks.
  // No-op when `id` is missing (e.g. previews before the newsletter is saved).
  const bodyTracked = hasText(id) ? rewriteMarkdownLinks(body, id) : body
  const promoTextTracked =
    hasText(id) && hasText(promoText) ? rewriteMarkdownLinks(promoText, id) : promoText
  const promoButtonUrlTracked =
    hasText(id) && hasText(promoButtonUrl) ? wrapTrackingUrl(promoButtonUrl, id) : promoButtonUrl

  return (
    <BaseLayout previewText={title} newsletterId={id}>
      <Masthead date={date} title={title} />
      <NewsletterBody body={bodyTracked} />
      {hasText(promoText) && (
        <Promo
          text={promoTextTracked ?? ''}
          buttonLabel={promoButtonLabel}
          buttonUrl={promoButtonUrlTracked}
        />
      )}
      {events !== undefined && events.length > 0 && <UpcomingEvents events={events} id={id} />}
    </BaseLayout>
  )
}

export default NewsletterEmail

/** A stored newsletter as email HTML, dated `date` (M/D/YY) in the site's timezone. */
export function renderNewsletter(newsletter: Newsletter, date: Date): Promise<string> {
  return render(
    NewsletterEmail({
      id: newsletter.id,
      date: date.toLocaleDateString('en-US', {
        timeZone: SITE_TIMEZONE,
        month: 'numeric',
        day: 'numeric',
        year: '2-digit',
      }),
      title: newsletter.title,
      body: newsletter.body,
      events: newsletter.events,
      promoText: newsletter.promo_text ?? undefined,
      promoButtonLabel: newsletter.promo_button_label ?? undefined,
      promoButtonUrl: newsletter.promo_button_url ?? undefined,
    }),
  )
}

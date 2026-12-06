import { Section, Text, Link } from 'react-email'
import { hasText } from '../lib/text'
import { BaseLayout, colors, fontStack, BASE_URL } from './base-layout'
import { Eyebrow, GhostButton, Headline, Paragraph, PrimaryButton, TerminalPrompt } from './parts'

interface NewEventEmailProps {
  title: string
  date: string
  time: string
  venue: string
  address: string
  description: string
  eventUrl: string
  cost?: string
  meetupUrl?: string
  startAt?: string
  endAt?: string
  slug?: string
}

function formatCalendarDate(d: Date) {
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

function buildGoogleCalendarUrl(
  title: string,
  startAt: string,
  endAt: string | undefined,
  venue: string,
  address: string,
  description: string,
  eventUrl: string,
) {
  const start = new Date(startAt)
  const end = hasText(endAt) ? new Date(endAt) : new Date(start.getTime() + 2 * 60 * 60 * 1000)
  const location = [venue, address].filter(Boolean).join(', ')
  const details = `${description}\n\n${eventUrl}`
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${formatCalendarDate(start)}/${formatCalendarDate(end)}`,
    location,
    details,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function DetailRow({
  label,
  pad,
  last = false,
  children,
}: {
  label: string
  pad: string
  last?: boolean
  children: string
}) {
  return (
    <Text
      style={{
        fontFamily: fontStack,
        fontSize: '12px',
        color: colors.dimmed,
        margin: last ? '0' : '0 0 6px',
      }}
    >
      <span style={{ color: colors.accent }}>{label}</span> {pad} {children}
    </Text>
  )
}

function EventDetails({
  date,
  time,
  venue,
  address,
  cost,
}: Pick<NewEventEmailProps, 'date' | 'time' | 'venue' | 'address'> & { cost: string }) {
  return (
    <Section
      style={{
        backgroundColor: colors.panel,
        border: `1px solid ${colors.border}`,
        padding: '20px 24px',
        marginBottom: '24px',
      }}
    >
      <DetailRow label="date" pad="  ">
        {date}
      </DetailRow>
      <DetailRow label="time" pad="  ">
        {time}
      </DetailRow>
      <DetailRow label="venue" pad="  ">
        {venue}
      </DetailRow>
      <DetailRow label="addr" pad="   ">
        {address}
      </DetailRow>
      <DetailRow label="cost" pad="   " last>
        {cost}
      </DetailRow>
    </Section>
  )
}

const calendarLinkStyle = {
  fontFamily: fontStack,
  fontSize: '12px',
  color: colors.dimmed,
  textDecoration: 'underline',
  textUnderlineOffset: '2px',
}

function AddToCalendar({
  googleCalUrl,
  icsUrl,
}: {
  googleCalUrl: string | undefined
  icsUrl: string | undefined
}) {
  if (googleCalUrl === undefined && icsUrl === undefined) return null
  return (
    <Section style={{ marginTop: '20px' }}>
      <Eyebrow margin="0 0 10px">{'>'} add to calendar</Eyebrow>
      {googleCalUrl !== undefined && (
        <Link href={googleCalUrl} style={{ ...calendarLinkStyle, marginRight: '16px' }}>
          google calendar
        </Link>
      )}
      {icsUrl !== undefined && (
        <Link href={icsUrl} style={calendarLinkStyle}>
          apple / outlook (.ics)
        </Link>
      )}
    </Section>
  )
}

export function NewEventEmail({
  title,
  date,
  time,
  venue,
  address,
  description,
  eventUrl,
  cost = 'free',
  meetupUrl,
  startAt,
  endAt,
  slug,
}: NewEventEmailProps) {
  const googleCalUrl = hasText(startAt)
    ? buildGoogleCalendarUrl(title, startAt, endAt, venue, address, description, eventUrl)
    : undefined
  const icsUrl = hasText(slug) ? `${BASE_URL}/api/events/${slug}/cal` : undefined

  return (
    <BaseLayout previewText={`${title} — ${date} at ${venue}`}>
      <TerminalPrompt file="new_event.txt" />

      <Section style={{ marginBottom: '24px' }}>
        <Eyebrow margin="0 0 8px">upcoming event</Eyebrow>
        <Headline>{title}</Headline>
      </Section>

      <EventDetails date={date} time={time} venue={venue} address={address} cost={cost} />

      <Section style={{ marginBottom: '28px' }}>
        <Paragraph>{description}</Paragraph>
      </Section>

      <Section style={{ marginBottom: '12px' }}>
        <PrimaryButton href={eventUrl}>view event →</PrimaryButton>
      </Section>
      <Section style={{ marginBottom: '12px' }}>
        <GhostButton href={meetupUrl}>rsvp on meetup →</GhostButton>
      </Section>

      <AddToCalendar googleCalUrl={googleCalUrl} icsUrl={icsUrl} />
    </BaseLayout>
  )
}

export default NewEventEmail

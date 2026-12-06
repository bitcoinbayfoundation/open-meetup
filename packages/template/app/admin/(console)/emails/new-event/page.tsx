import { render } from '@react-email/render'
import { NewEventEmail } from '@/emails/new-event'
import { formatSiteDate, formatSiteTime, siteDatetimeLocalToUtc } from '@/lib/datetime'
import config from '@/site.config'
import { EmailFrame } from '../email-frame'

const slug = 'bitcoin-basics-self-custody-workshop'
const startAt = siteDatetimeLocalToUtc('2026-04-17T18:00')
const endAt = siteDatetimeLocalToUtc('2026-04-17T20:00')
const address = [config.location.streetAddress, config.location.city, config.location.stateAbbrev]
  .filter((part) => part !== '')
  .join(', ')

export default async function NewEventPreviewPage() {
  const html = await render(
    <NewEventEmail
      title="Bitcoin Basics: Self-Custody Workshop"
      date={formatSiteDate(startAt)}
      time={`${formatSiteTime(startAt)} — ${formatSiteTime(endAt)}`}
      venue="Community Center"
      address={address}
      description="Learn how to take control of your Bitcoin with hands-on self-custody training. We'll cover hardware wallets, seed phrase management, multisig setups, and best practices for securing your stack. Bring your laptop — this is a workshop, not a lecture."
      eventUrl={`${config.url}/events/${slug}`}
      cost="free"
      startAt={startAt}
      endAt={endAt}
      slug={slug}
    />,
  )
  return (
    <EmailFrame
      file="new-event"
      props="props: { title, date, time, venue, description, ... }"
      html={html}
      height={1000}
      title="New Event Email Preview"
    />
  )
}

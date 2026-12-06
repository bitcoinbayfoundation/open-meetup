import { render } from '@react-email/render'
import { NewsletterEmail } from '@/emails/newsletter'
import config from '@/site.config'
import { EmailFrame } from '../email-frame'

const sampleBody = `What a month it's been. Between the self-custody workshop, a deep-dive developer night and our first Lightning hackathon, the community has been **busy**.

## The Highlights

If you missed the self-custody workshop, we had 30+ people walk through setting up hardware wallets from scratch. Thanks to everyone who brought a spare device to share.

The developer night dove into [Ark protocol](https://ark-protocol.org) and what it means for second-layer scalability. The conversation got heated (in a good way): exactly the kind of high-signal discussion we love.

## What We're Thinking About

There's been a lot of noise in the market lately. We're not going to tell you what to do with your stack; that's the whole point of sovereignty. But we will say this: the fundamentals haven't changed. 21 million. No more.

> "The root problem with conventional currency is all the trust that's required to make it work." — Satoshi Nakamoto

If you're feeling uncertain, come to a meetup. Talk to people who've been through cycles before. That's what community is for.

## Community Spotlight

Congratulations to one of our regulars, who just started accepting Bitcoin over Lightning at their coffee shop. If you're in the area, stop by and pay in sats.`

const eventsUrl = `${config.url}/events`
const sampleEvents = [
  { date: '4/12', name: 'Bitcoin Social', details: '3pm · Local Brewery', url: eventsUrl },
  { date: '4/16', name: 'Developer Night', details: '7pm · Coworking Space', url: eventsUrl },
  { date: '4/22', name: 'Community Service Day', details: '4:30pm · Food Bank', url: eventsUrl },
  { date: '5/3', name: 'Lightning Workshop', details: '6pm · Community Center', url: eventsUrl },
]

export default async function NewsletterPreviewPage() {
  const html = await render(
    <NewsletterEmail
      date="4/10/26"
      title="Spring is for Stacking"
      body={sampleBody}
      events={sampleEvents}
      promoText="Our spring conference is coming up. Early bird tickets are on sale until the end of the month."
      promoButtonLabel="get tickets →"
      promoButtonUrl={eventsUrl}
    />,
  )
  return (
    <EmailFrame
      file="newsletter"
      props="sample newsletter"
      html={html}
      height={1400}
      title="Newsletter Email Preview"
    />
  )
}

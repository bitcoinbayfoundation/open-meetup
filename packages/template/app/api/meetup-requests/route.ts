import { NextResponse } from 'next/server'
import { readJsonObject } from '@/lib/bounty-api'
import { log } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import { MEETUP_TOPICS, OTHER_TOPIC } from '@/lib/portal/config'
import { isValidEmail, trimOrNull } from '@/lib/portal/db-utils'
import { markMeetupRequestNotified, saveMeetupRequest } from '@/lib/portal/meetup-requests'
import { notifyMeetupRequest } from '@/lib/portal/notify'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/meetup-requests')

export async function POST(request: Request) {
  requirePortal()
  try {
    const body = await readJsonObject(request)
    if (!body) return NextResponse.json({ error: 'Send a JSON object.' }, { status: 400 })

    // Honeypot: fake success for bots
    const isBot = Boolean(body.website)
    if (isBot) return NextResponse.json({ success: true })

    const topic = typeof body.topic === 'string' ? body.topic : ''
    if (!MEETUP_TOPICS.includes(topic)) {
      return NextResponse.json({ error: 'Pick a topic.' }, { status: 400 })
    }
    const topic_other = trimOrNull(body.topic_other, 200)
    if (topic === OTHER_TOPIC && topic_other === null) {
      return NextResponse.json({ error: 'Tell us what you want to learn.' }, { status: 400 })
    }
    const email = trimOrNull(body.email, 254)
    if (email !== null && !isValidEmail(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
    }
    const location = trimOrNull(body.location, 200)

    const saved = await saveMeetupRequest({
      topic,
      topic_other: topic === OTHER_TOPIC ? topic_other : null,
      location,
      email,
    })

    const notified = await notifyMeetupRequest({
      topic: topic === OTHER_TOPIC && topic_other !== null ? `${topic}: ${topic_other}` : topic,
      location,
    })
    if (notified) await markMeetupRequestNotified(saved.id)

    await trackServer('meetup_requested', { topic })
    return NextResponse.json({ success: true })
  } catch (err) {
    logger.error('meetup request failed', { err })
    return NextResponse.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
  }
}

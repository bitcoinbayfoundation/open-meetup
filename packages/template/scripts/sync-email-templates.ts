import { config as loadEnv } from 'dotenv'
loadEnv({ path: '.env.local' })

import { Resend } from 'resend'
import { render } from '@react-email/render'
import { WelcomeEmail } from '../emails/welcome'
import { ContactReceiptEmail } from '../emails/contact-receipt'
import { NewPostEmail } from '../emails/new-post'
import { NewEventEmail } from '../emails/new-event'
import { FROM } from '../lib/resend'
import { inSequence } from '../lib/sequence'
import config from '../site.config'

const resend = new Resend(process.env.RESEND_API_KEY)

interface TemplateConfig {
  alias: string
  name: string
  subject: string
  element: React.ReactElement
  variables: { key: string; type: 'string' | 'number'; fallback_value?: string }[]
}

const templates: TemplateConfig[] = [
  {
    alias: 'welcome',
    name: 'Welcome Email',
    subject: `Welcome to ${config.org.name}`,
    element: WelcomeEmail({ name: '{{{NAME}}}' }),
    variables: [{ key: 'NAME', type: 'string', fallback_value: 'there' }],
  },
  {
    alias: 'contact-receipt',
    name: 'Contact Receipt',
    subject: 'We got your message',
    element: ContactReceiptEmail({
      name: '{{{NAME}}}',
      message: '{{{MESSAGE}}}',
    }),
    variables: [
      { key: 'NAME', type: 'string' },
      { key: 'MESSAGE', type: 'string' },
    ],
  },
  {
    alias: 'new-post',
    name: 'New Post Announcement',
    subject: `New from ${config.org.shortName}: {{{TITLE}}}`,
    element: NewPostEmail({
      title: '{{{TITLE}}}',
      excerpt: '{{{EXCERPT}}}',
      author: '{{{AUTHOR}}}',
      postUrl: '{{{POST_URL}}}',
      image: '{{{IMAGE}}}',
    }),
    variables: [
      { key: 'TITLE', type: 'string' },
      { key: 'EXCERPT', type: 'string' },
      { key: 'AUTHOR', type: 'string', fallback_value: config.org.shortName },
      { key: 'POST_URL', type: 'string' },
      { key: 'IMAGE', type: 'string' },
    ],
  },
  {
    alias: 'new-event',
    name: 'New Event Announcement',
    subject: 'Upcoming: {{{TITLE}}}',
    element: NewEventEmail({
      title: '{{{TITLE}}}',
      date: '{{{DATE}}}',
      time: '{{{TIME}}}',
      venue: '{{{VENUE}}}',
      address: '{{{ADDRESS}}}',
      description: '{{{DESCRIPTION}}}',
      eventUrl: '{{{EVENT_URL}}}',
      cost: '{{{COST}}}',
      meetupUrl: '{{{MEETUP_URL}}}',
    }),
    variables: [
      { key: 'TITLE', type: 'string' },
      { key: 'DATE', type: 'string' },
      { key: 'TIME', type: 'string' },
      { key: 'VENUE', type: 'string' },
      { key: 'ADDRESS', type: 'string' },
      { key: 'DESCRIPTION', type: 'string' },
      { key: 'EVENT_URL', type: 'string' },
      { key: 'COST', type: 'string', fallback_value: 'free' },
      { key: 'MEETUP_URL', type: 'string' },
    ],
  },
]

async function syncTemplate(tmpl: TemplateConfig) {
  const html = await render(tmpl.element)

  // Try to update by alias first
  const { error: updateError } = await resend.templates.update(tmpl.alias, {
    name: tmpl.name,
    subject: tmpl.subject,
    from: FROM,
    html,
    variables: tmpl.variables,
  })

  if (updateError === null) {
    await resend.templates.publish(tmpl.alias)
    console.log(`  ↻ Updated & published: ${tmpl.name} (alias: ${tmpl.alias})`)
    return
  }

  // Template doesn't exist — create it
  const { data, error: createError } = await resend.templates.create({
    name: tmpl.name,
    alias: tmpl.alias,
    subject: tmpl.subject,
    from: FROM,
    html,
    variables: tmpl.variables,
  })

  if (createError) {
    console.error(`  ✗ Failed to sync "${tmpl.name}":`, createError.message)
    return
  }

  await resend.templates.publish(data.id)
  console.log(`  + Created & published: ${tmpl.name} (id: ${data.id}, alias: ${tmpl.alias})`)
}

async function sync() {
  console.log('\nSyncing email templates to Resend...\n')

  await inSequence(templates, syncTemplate)

  console.log('\nDone.\n')
}

sync().catch((err: unknown) => {
  console.error('Sync failed:', err)
  process.exit(1)
})

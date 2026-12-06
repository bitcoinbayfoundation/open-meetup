import { z } from 'zod'

const text = z.string().nullish()

/** One upcoming-event row. Stored as sent, so keys beyond these are kept. */
const NewsletterEvent = z.looseObject({
  date: z.string(),
  name: z.string(),
  details: z.string(),
  url: z.string().optional(),
})

/** Newsletter fields besides `title` and `body`, shared by the admin and agent routes. */
export const NewsletterFields = z.object({
  events: z.array(NewsletterEvent).nullish(),
  promo_text: text,
  promo_button_label: text,
  promo_button_url: text,
})

/** The required title, with the message both POST routes send. */
export const newsletterTitle = z.string({ error: 'Title is required' }).min(1, 'Title is required')

/** PATCH body: any subset of the fields. */
export const NewsletterPatch = NewsletterFields.extend({ title: text, body: text })

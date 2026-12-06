import { z } from 'zod'

const text = z.string().nullish()

/** Event fields an agent may send besides `title` and `start_at`. */
const EventFields = z.object({
  description: text,
  hosts: text,
  end_at: text,
  venue_name: text,
  venue_address: text,
  image: text,
  meetup_url: text,
  price: text,
  status: text,
  meta_title: text,
  meta_description: text,
  og_image: text,
})

/** POST body: `title` and `start_at` are checked first, in that order. */
export const NewEvent = z.object({
  title: z.string({ error: 'Title is required' }).min(1, 'Title is required'),
  start_at: z.string({ error: 'start_at is required' }).min(1, 'start_at is required'),
  ...EventFields.shape,
  is_free: z.boolean().nullish(),
})

/** PATCH body: any subset of the fields. */
export const EventPatch = EventFields.extend({
  title: text,
  start_at: text,
  is_free: z.boolean().optional(),
})

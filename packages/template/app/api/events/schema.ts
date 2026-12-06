import { z } from 'zod'

const text = z.string().nullish()

/** Event fields the editor sends besides `title` and `start_at`. */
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

/** What to do with the saved event: post it to Meetup, email it to a segment. */
const PublishOptions = z.object({
  post_to_meetup: z.boolean().nullish(),
  broadcast: z.boolean().nullish(),
  broadcast_segment_id: text,
})

/** POST body: `title` and `start_at` are checked first, in that order. */
export const NewEvent = z.object({
  title: z.string({ error: 'Title is required' }).min(1, 'Title is required'),
  start_at: z.string({ error: 'Start date is required' }).min(1, 'Start date is required'),
  ...EventFields.shape,
  is_free: z.boolean().nullish(),
  ...PublishOptions.shape,
})

/** PUT body: any subset of the fields. */
export const EventPatch = EventFields.extend({
  title: text,
  start_at: text,
  is_free: z.boolean().optional(),
  ...PublishOptions.shape,
})
export type EventPatch = z.infer<typeof EventPatch>

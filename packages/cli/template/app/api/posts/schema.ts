import { z } from 'zod'

const text = z.string().nullish()

/** Post fields the editor sends besides `title`. */
const PostFields = z.object({
  body: text,
  excerpt: text,
  featured_image: text,
  status: text,
  published_at: text,
  meta_title: text,
  meta_description: text,
  og_image: text,
  author_id: text,
  /** Email the saved post to this Resend segment. */
  broadcast: z.boolean().nullish(),
  broadcast_segment_id: text,
})

/** POST body: `title` is checked first. */
export const NewPost = z.object({
  title: z.string({ error: 'Title is required' }).min(1, 'Title is required'),
  ...PostFields.shape,
  featured: z.boolean().nullish(),
  tags: z.array(z.string()).nullish(),
})

/** PUT body: any subset of the fields. */
export const PostPatch = PostFields.extend({
  title: text,
  featured: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
})

import { z } from 'zod'
import { RESOURCE_CATEGORIES } from '@/lib/resources'

const text = z.string().nullish()

/** Resource fields an agent may send besides `title`, `url` and `category`. */
const ResourceFields = z.object({
  description: text,
  author: text,
  image: text,
  status: text,
})

/** POST body: `title`, `url` and `category` are checked first, in that order. */
export const NewResource = z.object({
  title: z.string({ error: 'Title is required' }).min(1, 'Title is required'),
  url: z.string({ error: 'URL is required' }).min(1, 'URL is required'),
  category: z.enum(RESOURCE_CATEGORIES, {
    error: 'Category is required (documentaries, books, articles, websites, podcasts)',
  }),
  ...ResourceFields.shape,
  featured: z.boolean().nullish(),
  tags: z.array(z.string()).nullish(),
})

/** PATCH body: any subset of the fields. */
export const ResourcePatch = ResourceFields.extend({
  title: text,
  url: text,
  category: z.enum(RESOURCE_CATEGORIES).nullish(),
  featured: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
})

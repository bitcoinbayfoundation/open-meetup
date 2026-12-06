import { z } from 'zod'
import config from '@/site.config'
import raw from '@/content/partners.json'

const Partner = z.object({
  name: z.string(),
  url: z.url(),
  description: z.string(),
  /** A path under public/ or a media library URL. */
  logo: z.string().optional(),
})

export type Partner = z.infer<typeof Partner>

/** The partners in content/partners.json. Empty hides the partners page, its links and the home page strip. */
export const partners: Partner[] = z.array(Partner).parse(raw)

/** The partner's link, tagged so the partner can see the visits came from us. */
export function partnerHref(partner: Partner): string {
  const url = new URL(partner.url)
  url.searchParams.set('utm_source', config.contact.domain)
  url.searchParams.set('utm_medium', 'web')
  return url.toString()
}

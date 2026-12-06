import { z } from 'zod'
import rawFaqs from '@/content/faqs.json'
import rawTiers from '@/content/donation-tiers.json'

const Faq = z.object({ question: z.string().min(1), answer: z.string().min(1) })

const FaqsByPage = z.object({
  home: z.array(Faq),
  about: z.array(Faq),
  donate: z.array(Faq),
  education: z.array(Faq),
})

export type Faq = z.infer<typeof Faq>

/** One way to pay for a tier: a recurring amount in US dollars and its checkout link. */
const TierPrice = z.object({
  interval: z.enum(['month', 'year']),
  amount: z.number().positive(),
  /** A hosted recurring checkout, such as a Square, Zaprite or Stripe payment link. */
  link: z.url(),
})

const DonationTier = z.object({
  name: z.string().min(1),
  description: z.string(),
  /** What a member at this tier gets. */
  perks: z.array(z.string()).default([]),
  prices: z.array(TierPrice).min(1),
})

export type TierPrice = z.infer<typeof TierPrice>
export type DonationTier = z.infer<typeof DonationTier>

/** FAQs per page from content/faqs.json. An empty list hides that page's FAQ section. */
export const faqs = FaqsByPage.parse(rawFaqs)

/** Recurring membership tiers on /donate. An empty file hides the section. */
export const donationTiers: DonationTier[] = z.array(DonationTier).parse(rawTiers)

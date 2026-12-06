import type { Metadata } from 'next'
import config from '@/site.config'
import { faqs } from '@/lib/content'
import { getUpcomingEvents } from '@/lib/events'
import { serializeJsonLd } from '@/lib/json-ld'
import { getPublicGallery } from '@/lib/media'
import { getPublishedPosts } from '@/lib/posts'
import { Ticker } from './home-client'
import NewsletterForm from './newsletter-form'
import { HeroSection } from './home-hero'
import { WhatWeDoSection, MissionSection, SupportersSection, AboutSection } from './home-story'
import { FaqSection, ShopSection, InActionSection, PostsSection, CtaSection } from './home-explore'

export const revalidate = 60

export const metadata: Metadata = {
  alternates: { canonical: config.url },
}

/** Media library folder whose newest image becomes the hero background. */
const HERO_FOLDER = 'home'

const homeFaqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.home.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
}

export default async function Home() {
  const [events, posts, gallery] = await Promise.all([
    getUpcomingEvents(),
    getPublishedPosts(),
    getPublicGallery(),
  ])
  const hero = gallery.find((g) => g.folder === HERO_FOLDER)?.images.at(0)
  const photos = gallery
    .filter((g) => g.folder !== HERO_FOLDER)
    .flatMap((g) => g.images)
    .toSorted((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 6)

  return (
    <>
      {faqs.home.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeFaqJsonLd) }}
        />
      )}
      {/* ━━━ HERO ━━━ */}
      <HeroSection backgroundSrc={hero?.url} />

      {/* ━━━ TICKER ━━━ */}
      <Ticker />

      {/* ━━━ WHAT WE DO ━━━ */}
      <WhatWeDoSection />

      {/* ━━━ MISSION ━━━ */}
      <MissionSection />

      {/* ━━━ SUPPORTERS ━━━ */}
      <SupportersSection />

      {/* ━━━ ABOUT — crawlable context, with what's next ━━━ */}
      <AboutSection events={events.slice(0, 3)} />

      {/* ━━━ SIGNUP ━━━ */}
      <section className="grain flow-root bg-t-dark">
        <div className="mx-auto max-w-[1400px] px-6 pb-24 lg:px-12 lg:pb-32">
          <NewsletterForm formLocation="home" />
        </div>
      </section>

      {/* ━━━ LATEST POSTS ━━━ */}
      <PostsSection posts={posts.slice(0, 3)} />

      {/* ━━━ FAQ ━━━ */}
      <FaqSection faqs={faqs.home} />

      {/* ━━━ SHOP WITH BITCOIN ━━━ */}
      <ShopSection />

      {/* ━━━ IN ACTION ━━━ */}
      <InActionSection photos={photos} />

      {/* ━━━ CTA ━━━ */}
      <CtaSection />
    </>
  )
}

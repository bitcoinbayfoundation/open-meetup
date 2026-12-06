import Image from 'next/image'
import Link from 'next/link'
import config from '@/site.config'
import type { Faq } from '@/lib/content'
import { formatSiteDate } from '@/lib/datetime'
import type { Media } from '@/lib/media'
import type { Post } from '@/lib/posts'
import { isPageEnabled } from '@/lib/feature-pages'
import { hasText } from '@/lib/text'
import BTCMapStats from './btcmap-stats'
import { Reveal } from './home-client'

export function FaqSection({ faqs }: { faqs: Faq[] }) {
  if (faqs.length === 0) return null

  return (
    <section className="overflow-hidden bg-t-surface text-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-24 lg:px-12 lg:py-36">
        <Reveal>
          <span className="mb-6 inline-block bg-t-accent/10 px-3 py-1 font-mono text-[0.55rem] tracking-[0.3em] text-t-accent uppercase">
            frequently asked
          </span>
          <h2 className="mb-12 font-mono text-[clamp(2rem,4vw,3.2rem)] leading-[0.92] font-bold tracking-[-0.02em] text-t-dark lowercase">
            questions<span className="text-t-accent">.</span>
          </h2>
        </Reveal>
        <div className="max-w-[72ch] space-y-4">
          {faqs.map((faq, i) => (
            <Reveal key={faq.question} delay={i * 80}>
              <details className="group border-l-4 border-l-t-accent bg-t-white p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between font-mono text-[0.85rem] font-semibold text-t-dark">
                  <span>{faq.question}</span>
                  <span className="ml-4 shrink-0 text-lg text-t-accent transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-4 border-t border-t-dark/10 pt-4 font-sans text-[0.9rem] leading-[1.75] text-t-dark/70">
                  {faq.answer}
                </p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Live merchant counts from BTC Map around `location.mapCenter`. Hidden until it is set. */
export function ShopSection() {
  const center = config.location.mapCenter
  if (center === undefined) return null

  return (
    <section className="overflow-hidden bg-t-surface text-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-24 lg:px-12 lg:py-36">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <Reveal>
              <span className="mb-6 inline-block bg-t-accent/10 px-3 py-1 font-mono text-[0.55rem] tracking-[0.3em] text-t-accent uppercase">
                bitcoin map
              </span>
              <h2 className="font-mono text-[clamp(2.2rem,5.5vw,5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-dark lowercase">
                shop with
                <br />
                <span className="text-t-accent">bitcoin.</span>
              </h2>
              <p className="mt-6 max-w-[38ch] font-sans text-[clamp(0.95rem,1.2vw,1.1rem)] leading-[1.7] text-t-dark/60">
                Businesses accept Bitcoin in the {config.location.areaDescription} — restaurants,
                retailers, services, and more. The circular economy is already here.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/map"
                  className="bg-t-dark px-8 py-3.5 font-mono text-[0.75rem] font-semibold tracking-[0.04em] text-t-surface lowercase transition-all duration-200 hover:bg-t-accent"
                >
                  → explore the map
                </Link>
              </div>
            </Reveal>
          </div>
          <Reveal delay={200}>
            <BTCMapStats lat={center.lat} lng={center.lng} />
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/** Tall tiles span two rows and carry a dark fade; the pattern repeats every three tiles. */
function MosaicTile({ image, tall }: { image: Media; tall: boolean }) {
  return (
    <div className={`group relative ${tall ? 'row-span-2' : 'aspect-[4/3]'} overflow-hidden`}>
      <Image
        src={image.url}
        alt={hasText(image.alt) ? image.alt : `${config.org.name} community`}
        fill
        sizes="(max-width: 768px) 50vw, 25vw"
        className="object-cover transition-transform duration-500 group-hover:scale-105"
      />
      {tall && <div className="absolute inset-0 bg-gradient-to-t from-t-dark/60 to-transparent" />}
    </div>
  )
}

/** The latest photos from the media library. Hidden while it has none. */
export function InActionSection({ photos }: { photos: Media[] }) {
  if (photos.length === 0) return null

  return (
    <section className="grain overflow-hidden bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 pt-24 pb-8 lg:px-12 lg:pt-40">
        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Reveal>
              <div className="mb-6 flex items-center gap-3">
                <span className="bg-t-accent/10 px-3 py-1 font-mono text-[0.55rem] tracking-[0.3em] text-t-accent uppercase">
                  photo gallery
                </span>
              </div>
              <h2 className="font-mono text-[clamp(2.2rem,5.5vw,5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
                community
                <br />
                <span className="text-t-accent">in action.</span>
              </h2>
            </Reveal>
          </div>
          <div className="lg:col-span-5">
            <Reveal delay={200}>
              <p className="max-w-[40ch] font-sans text-[clamp(0.92rem,1.2vw,1.05rem)] leading-[1.7] text-t-surface/60">
                Meetups, workshops, and community events — see what happens when bitcoiners get
                together.
              </p>
            </Reveal>
          </div>
        </div>
      </div>

      <Reveal delay={300}>
        <div className="mx-auto max-w-[1400px] px-6 pb-6 lg:px-12">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:gap-3">
            {photos.map((image, i) => (
              <MosaicTile key={image.id} image={image} tall={i % 3 === 0} />
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal delay={400}>
        <div className="mx-auto max-w-[1400px] px-6 pb-24 lg:px-12 lg:pb-40">
          <Link
            href="/photos"
            className="group flex items-center justify-between border border-t-surface/20 p-6 transition-all duration-300 hover:border-t-accent/40 lg:p-8"
          >
            <div>
              <p className="mb-2 font-mono text-[0.6rem] text-t-surface/50">
                <span className="text-t-accent">$</span> ls /gallery --all
              </p>
              <p className="font-mono text-[clamp(1rem,2vw,1.4rem)] font-bold text-t-surface lowercase transition-colors group-hover:text-t-accent">
                browse the full gallery →
              </p>
            </div>
            <span className="hidden font-mono text-[0.7rem] text-t-surface/40 transition-colors group-hover:text-t-accent lg:block">
              meetups · workshops · community
            </span>
          </Link>
        </div>
      </Reveal>
    </section>
  )
}

/** The newest posts. Hidden while there are none. */
export function PostsSection({ posts }: { posts: Post[] }) {
  if (posts.length === 0) return null

  return (
    <section className="overflow-hidden bg-t-surface text-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-24 lg:px-12 lg:py-36">
        <Reveal>
          <span className="mb-6 inline-block bg-t-accent/10 px-3 py-1 font-mono text-[0.55rem] tracking-[0.3em] text-t-accent uppercase">
            latest posts
          </span>
          <h2 className="mb-12 font-mono text-[clamp(2rem,4vw,3.2rem)] leading-[0.92] font-bold tracking-[-0.02em] text-t-dark lowercase">
            from the <span className="text-t-accent">community.</span>
          </h2>
        </Reveal>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {posts.map((post, i) => (
            <Reveal key={post.id} delay={i * 100}>
              <Link
                href={`/posts/${post.slug}`}
                className="group block h-full border-l-4 border-l-t-accent bg-t-white p-8 transition-transform duration-300 hover:translate-x-1"
              >
                <span className="mb-4 block font-mono text-[0.6rem] tracking-[0.15em] text-t-dark/40">
                  {formatSiteDate(post.published_at ?? post.created_at)}
                </span>
                <h3 className="font-mono text-[1.2rem] leading-tight font-bold tracking-[-0.01em] text-t-dark lowercase transition-colors group-hover:text-t-accent">
                  {post.title}
                </h3>
                {hasText(post.excerpt) && (
                  <p className="mt-3 font-sans text-[0.9rem] leading-[1.75] text-t-dark/60">
                    {post.excerpt}
                  </p>
                )}
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function CtaSection() {
  const donate = isPageEnabled('/donate')

  return (
    <section className="grain scanlines bg-t-dark">
      <div className="mx-auto max-w-[1000px] px-6 py-32 text-center lg:px-12 lg:py-48">
        <Reveal>
          <div className="mb-8 font-mono text-[0.6rem] text-t-surface/50">
            <span className="text-t-accent">$</span> ./join-the-movement.sh
          </div>
          <h2 className="font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            join the
            <br />
            <span className="glow text-t-accent">movement.</span>
          </h2>
          <p className="mx-auto mt-8 max-w-[40ch] font-sans text-[clamp(1rem,1.3vw,1.15rem)] leading-[1.7] text-t-surface/60">
            {donate ? 'Donate, attend' : 'Attend'} a meetup, or just spread the word. Every action
            compounds.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            {donate && (
              <Link
                href="/donate"
                className="bg-t-accent px-10 py-4 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
              >
                → donate now
              </Link>
            )}
            <Link
              href="/events"
              className="border border-t-surface/30 px-10 py-4 font-mono text-[0.78rem] tracking-[0.06em] text-t-surface/70 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
            >
              see events
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

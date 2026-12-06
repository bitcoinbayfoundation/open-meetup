import Image from 'next/image'
import Link from 'next/link'
import config from '@/site.config'
import { Reveal, TypeWriter, MouseGlow } from './home-client'

const slug = config.org.shortName.toLowerCase().replace(/\s+/g, '-')

function HeroBackground({ src }: { src: string }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Image src={src} alt="" fill preload sizes="100vw" className="object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-t-dark/50 via-t-dark/60 to-t-dark/95" />
    </div>
  )
}

/** The landing screen. `backgroundSrc` is a photo from the media library's home folder. */
export function HeroSection({ backgroundSrc }: { backgroundSrc?: string }) {
  const words = config.org.shortName.split(/\s+/)
  const facts = [
    `est. ${config.org.foundedDate.split('-')[0]}`,
    config.legal.nonprofitStatus,
    `${config.location.city}, ${config.location.stateAbbrev}`,
  ]

  return (
    <section className="scanlines relative flex min-h-screen flex-col justify-end overflow-hidden bg-t-dark">
      {backgroundSrc !== undefined && <HeroBackground src={backgroundSrc} />}
      <MouseGlow />
      <div className="pointer-events-auto relative z-10 mx-auto w-full max-w-[1400px] px-6 pb-12 lg:px-12 lg:pb-20">
        <Reveal>
          <div className="mb-4 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
            <span className="text-t-accent">$</span>
            <TypeWriter
              text={`cat /${slug}/mission.txt`}
              delay={500}
              className="text-t-surface/70"
            />
          </div>
        </Reveal>

        {/* No Reveal wrapper — H1 must paint immediately for LCP */}
        <div className="fade-up">
          <h1 className="font-mono text-[clamp(4rem,12vw,11rem)] leading-[0.85] font-bold tracking-[-0.03em] text-t-surface lowercase">
            {words.map((word, i) => (
              <span key={word}>
                {i > 0 && <br />}
                {word}
              </span>
            ))}
            <span className="glow text-t-accent">.</span>
          </h1>
        </div>

        <Reveal delay={500}>
          <div className="mt-8 max-w-[44ch] border-l-2 border-t-accent pl-5">
            <p className="font-sans text-[clamp(0.95rem,1.3vw,1.15rem)] leading-[1.7] text-t-surface/70">
              {config.org.tagline}. {config.org.mission}
            </p>
          </div>
        </Reveal>

        <Reveal delay={700}>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/events"
              className="group bg-t-accent px-8 py-3.5 font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
            >
              → upcoming events
            </Link>
            <Link
              href="/about"
              className="border border-t-surface/30 px-8 py-3.5 font-mono text-[0.75rem] tracking-[0.06em] text-t-surface/70 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
            >
              our story
            </Link>
            <span className="ml-4 hidden font-mono text-[0.6rem] text-t-surface/50 lg:inline">
              {facts.join(' · ')}
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

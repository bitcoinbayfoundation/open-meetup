import { notFound } from 'next/navigation'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'

export const metadata = genMetadata({
  path: '/media',
  title: `Media — ${config.org.name}`,
  description: `${config.org.name} media coverage, podcasts, and press mentions.`,
})

export default function MediaPage() {
  if (config.media === undefined) notFound()
  return (
    <main className="min-h-screen bg-t-dark">
      {/* Terminal header */}
      <div className="mx-auto max-w-[1400px] px-6 pt-24 pb-4 lg:px-12 lg:pt-32">
        <div className="mb-4 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">open /media/archive</span>
        </div>
        <h1 className="font-mono text-[clamp(2.4rem,6vw,5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          media<span className="glow text-t-accent">.</span>
        </h1>
        <p className="mt-6 max-w-2xl font-sans text-sm leading-relaxed text-t-surface/70">
          {config.org.name} in the press, on podcasts, and across the web. Browse our media archive
          below — featuring interviews, event coverage, panel discussions, and community highlights
          from {config.location.city}&apos;s Bitcoin meetups and events.
        </p>
      </div>

      {/* Iframe embed */}
      <div className="w-full" style={{ height: 'calc(100vh - 72px)' }}>
        <iframe
          src={config.media.embedUrl}
          className="size-full border-0"
          title={`Media — ${config.org.name}`}
          allow="clipboard-write"
        />
      </div>
    </main>
  )
}

import Image from 'next/image'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'

export const metadata = genMetadata({
  path: '/brand',
  title: `Brand Kit — ${config.org.name}`,
  description: `Download ${config.org.name} logos, brand colors, and media assets. Official branding resources for ${config.location.city}'s Bitcoin nonprofit.`,
})

const colors = [
  { name: 'accent', hex: config.theme.colors.accent, desc: 'primary accent · buttons · links' },
  { name: 'dark', hex: config.theme.colors.dark, desc: 'background' },
  { name: 'dark alt', hex: config.theme.colors.darkAlt, desc: 'cards · secondary bg' },
  { name: 'primary', hex: config.theme.colors.primary, desc: 'primary dark' },
  { name: 'accent alt', hex: config.theme.colors.accentAlt, desc: 'errors · warnings' },
  { name: 'highlight', hex: config.theme.colors.highlight, desc: 'highlights · info' },
  { name: 'warm', hex: config.theme.colors.warm, desc: 'warm accent' },
  { name: 'surface', hex: config.theme.colors.surface, desc: 'text · light surfaces' },
]

const downloads = [{ label: 'logo', file: '/brand/logo.svg', desc: 'primary logo' }]

const guidelines = [
  {
    rule: 'use the logo on dark backgrounds',
    detail: 'The logo is designed for the dark backgrounds the site uses.',
  },
  {
    rule: "don't modify the logo",
    detail: "Don't stretch, rotate, recolor, or add effects to the logo. Use it as provided.",
  },
  {
    rule: 'maintain clear space',
    detail: 'Keep adequate padding around the logo on all sides.',
  },
  {
    rule: `${config.theme.colors.accent} is the primary accent`,
    detail:
      'Use the accent color for CTAs, highlights, and emphasis. Pair with surface text on dark backgrounds.',
  },
]

function LogosSection() {
  return (
    <section className="mb-20 border-t border-t-surface/10 pt-12">
      <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span> ls ./logos
      </p>
      <h2 className="mb-10 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
        logos<span className="text-t-accent">.</span>
      </h2>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {downloads.map((d) => (
          <div
            key={d.label}
            className="group border border-t-surface/10 transition-colors hover:border-t-accent/30"
          >
            <div className="relative flex h-40 items-center justify-center bg-t-surface/5 p-6">
              <Image
                src={d.file}
                alt={d.label}
                width={160}
                height={160}
                className="max-h-28 w-auto object-contain"
              />
            </div>
            <div className="border-t border-t-surface/10 p-4">
              <p className="mb-1 font-mono text-sm text-t-surface lowercase">{d.label}</p>
              <p className="mb-3 font-sans text-[0.75rem] text-t-surface/40">{d.desc}</p>
              <a
                href={d.file}
                download
                className="font-mono text-[0.68rem] text-t-accent lowercase transition-colors hover:text-t-surface"
              >
                download
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function ColorsSection() {
  return (
    <section className="mb-20 border-t border-t-surface/10 pt-12">
      <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span> cat ./colors.json
      </p>
      <h2 className="mb-10 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
        colors<span className="text-t-accent">.</span>
      </h2>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
        {colors.map((c) => (
          <div key={c.name} className="group">
            <div
              className="mb-3 h-24 border border-t-surface/10"
              style={{ backgroundColor: c.hex }}
            />
            <p className="font-mono text-sm text-t-surface lowercase">{c.name}</p>
            <p className="font-mono text-[0.7rem] text-t-accent">{c.hex}</p>
            <p className="mt-1 font-sans text-[0.65rem] text-t-surface/40">{c.desc}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function TypographySection() {
  return (
    <section className="mb-20 border-t border-t-surface/10 pt-12">
      <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span> fc-list --brand
      </p>
      <h2 className="mb-10 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
        typography<span className="text-t-accent">.</span>
      </h2>

      <div className="grid max-w-[800px] grid-cols-1 gap-8 md:grid-cols-2">
        <div className="border border-t-surface/10 p-6">
          <p className="mb-4 font-mono text-[0.6rem] text-t-surface/40">headings + ui</p>
          <p className="mb-2 font-mono text-2xl font-bold text-t-surface lowercase">
            {config.theme.fonts.mono.toLowerCase()}
          </p>
          <p className="font-mono text-sm text-t-surface/60">AaBbCcDdEeFf 0123456789</p>
        </div>
        <div className="border border-t-surface/10 p-6">
          <p className="mb-4 font-mono text-[0.6rem] text-t-surface/40">body text</p>
          <p className="mb-2 font-sans text-2xl font-bold text-t-surface">
            {config.theme.fonts.sans}
          </p>
          <p className="font-sans text-sm text-t-surface/60">AaBbCcDdEeFf 0123456789</p>
        </div>
      </div>
    </section>
  )
}

function GuidelinesSection() {
  return (
    <section className="border-t border-t-surface/10 pt-12">
      <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span> cat ./guidelines.txt
      </p>
      <h2 className="mb-10 font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
        guidelines<span className="text-t-accent">.</span>
      </h2>

      <div className="max-w-[60ch] space-y-6">
        {guidelines.map((g) => (
          <div key={g.rule} className="border-l-2 border-t-surface/10 pl-5">
            <p className="mb-1 font-mono text-sm font-bold text-t-surface lowercase">{g.rule}</p>
            <p className="font-sans text-[0.85rem] leading-relaxed text-t-surface/50">{g.detail}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function BrandPage() {
  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Header */}
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">cat /brand/README.md</span>
        </div>

        <h1 className="mb-8 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          brand<span className="glow text-t-accent">.</span>
        </h1>

        <div className="mb-20 max-w-[72ch]">
          <div className="border-l-2 border-t-accent/40 pl-6">
            <p className="font-sans text-[clamp(0.95rem,1.2vw,1.1rem)] leading-[1.8] text-t-surface/70">
              Everything you need to represent {config.org.name}. Download our logos, grab our
              colors, and keep things consistent.
            </p>
          </div>
        </div>

        {/* ── Logos ── */}
        <LogosSection />

        {/* ── Colors ── */}
        <ColorsSection />

        {/* ── Typography ── */}
        <TypographySection />

        {/* ── Usage guidelines ── */}
        <GuidelinesSection />
      </div>
    </main>
  )
}

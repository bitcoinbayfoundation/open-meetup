import type { ReactNode } from 'react'
import Image from 'next/image'
import { hasText } from '@/lib/text'

/* ── the signers we support, most used first ── */

/** How a signer signs: in the browser (NIP-07), by Nostr Connect from a phone or web app (NIP-46), or a pasted bunker link. */
export type Method = 'extension' | 'connect' | 'bunker'

/** A drawn icon for the rows that aren't one app. */
type Glyph = 'extension' | 'qr' | 'link'

export interface SignerOption {
  id: string
  name: string
  /** the app's own icon, from public/signers/ (128 px), or a drawn glyph */
  icon: { logo: string } | { glyph: Glyph }
  /** one line: where it runs */
  where: string
  method: Method
  /** shown before "all supported signers" */
  popular?: boolean
  /** where to get it, for an extension that isn't installed */
  get?: string
}

export const SIGNERS: SignerOption[] = [
  {
    id: 'amber',
    name: 'Amber',
    icon: { logo: '/signers/amber.png' },
    where: 'Android',
    method: 'connect',
    popular: true,
  },
  {
    id: 'primal',
    name: 'Primal',
    icon: { logo: '/signers/primal.png' },
    where: 'iPhone and Android',
    method: 'connect',
    popular: true,
  },
  {
    id: 'nsecapp',
    name: 'nsec.app',
    icon: { logo: '/signers/nsecapp.png' },
    where: 'any browser',
    method: 'connect',
    popular: true,
  },
  {
    id: 'alby',
    name: 'Alby',
    icon: { logo: '/signers/alby.png' },
    where: 'browser extension',
    method: 'extension',
    get: 'https://getalby.com',
  },
  {
    id: 'nos2x',
    name: 'nos2x',
    icon: { logo: '/signers/nos2x.png' },
    where: 'browser extension',
    method: 'extension',
    get: 'https://github.com/fiatjaf/nos2x',
  },
  {
    id: 'keysband',
    name: 'Keys.band',
    icon: { logo: '/signers/keysband.png' },
    where: 'browser extension',
    method: 'extension',
    get: 'https://keys.band',
  },
  {
    id: 'connect',
    name: 'Any Nostr Connect app',
    icon: { glyph: 'qr' },
    where: 'scan a QR',
    method: 'connect',
  },
  {
    id: 'bunker',
    name: 'Bunker link',
    icon: { glyph: 'link' },
    where: 'paste a bunker:// link',
    method: 'bunker',
  },
]

export const GROUPS: { method: Method; title: string }[] = [
  { method: 'extension', title: 'in this browser' },
  { method: 'connect', title: 'on your phone or another app' },
  { method: 'bunker', title: 'paste a link' },
]

const GLYPHS: Record<Glyph, ReactNode> = {
  // a puzzle piece: whatever extension the browser has
  extension: (
    <path d="M9 3h4v2a2 2 0 1 0 4 0V3h4v6h-2a2 2 0 1 0 0 4h2v8h-6v-2a2 2 0 1 0-4 0v2H5v-6h2a2 2 0 1 0 0-4H5V9h4z" />
  ),
  qr: (
    <>
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
      <path
        d="M14 14h2v2h-2zM18 14h2v2h-2zM16 16h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"
        fill="currentColor"
        stroke="none"
      />
    </>
  ),
  link: (
    <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
  ),
}

function Tile({ icon, lit }: { icon: SignerOption['icon']; lit?: boolean }) {
  if ('logo' in icon) {
    return (
      <Image
        src={icon.logo}
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 object-contain"
      />
    )
  }
  return (
    <span
      aria-hidden
      className={`grid size-10 shrink-0 place-items-center ${lit === true ? 'bg-t-accent text-t-dark' : 'bg-t-primary text-t-surface'}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {GLYPHS[icon.glyph]}
      </svg>
    </span>
  )
}

function Row({
  title,
  where,
  icon,
  tag,
  lit,
  onClick,
  href,
}: {
  title: string
  where: string
  icon: SignerOption['icon']
  tag?: ReactNode
  lit?: boolean
  onClick?: () => void
  href?: string
}) {
  const body = (
    <>
      <Tile icon={icon} lit={lit} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[0.88rem] text-t-surface">{title}</span>
        <span className="block truncate font-mono text-[0.7rem] text-t-surface/50">{where}</span>
      </span>
      {tag}
    </>
  )
  const cls = `flex w-full items-center gap-3 border px-3 py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-t-accent ${
    lit === true
      ? 'border-t-accent/70 bg-t-accent/10 hover:bg-t-accent/15'
      : 'border-t-surface/12 hover:border-t-surface/40 hover:bg-t-surface/[0.04]'
  }`
  return hasText(href) ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  )
}

const Tag = ({ children, lit }: { children: ReactNode; lit?: boolean }) => (
  <span
    className={`shrink-0 px-1.5 py-0.5 font-mono text-[0.6rem] tracking-[0.08em] uppercase ${lit === true ? 'bg-t-accent text-t-dark' : 'border border-t-surface/20 text-t-surface/55'}`}
  >
    {children}
  </span>
)

/** The row for the extension this browser has, once one is detected. */
export function DetectedExtension({ onClick }: { onClick: () => void }) {
  return (
    <Row
      title="Your browser extension"
      where="Alby, nos2x, Keys.band…"
      icon={{ glyph: 'extension' }}
      lit
      tag={<Tag lit>detected</Tag>}
      onClick={onClick}
    />
  )
}

/** One signer: a link to get an extension this browser lacks, or a button that picks it. */
export function SignerRow({
  o,
  hasExtension,
  onChoose,
}: {
  o: SignerOption
  hasExtension: boolean
  onChoose: (o: SignerOption) => void
}) {
  return o.method === 'extension' && !hasExtension && hasText(o.get) ? (
    <Row title={o.name} where={o.where} icon={o.icon} href={o.get} tag={<Tag>get it ↗</Tag>} />
  ) : (
    <Row
      title={o.name}
      where={o.where}
      icon={o.icon}
      onClick={() => onChoose(o)}
      tag={o.method === 'connect' ? <Tag>QR</Tag> : undefined}
    />
  )
}

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import s from './explorer.module.css'

/** Drawn at 24px: a block, a list, a key, a ledger. */
const ICONS: Record<string, ReactNode> = {
  chain: <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />,
  bounties: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  claims: <path d="M15 7a4 4 0 1 1-3.9 4.9L4 19v-3h2v-2h2l1.1-1.1A4 4 0 0 1 15 7zM16 10h.01" />,
  ledger: <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6" />,
}

const TABS = [
  {
    id: 'chain',
    label: 'chain',
    href: '/get-involved',
    match: (p: string) => p === '/get-involved',
  },
  {
    id: 'bounties',
    label: 'bounties',
    href: '/bounties',
    match: (p: string) => p.startsWith('/bounties'),
  },
  {
    id: 'claims',
    label: 'your claims',
    href: '/claims',
    match: (p: string) => p.startsWith('/claims'),
  },
  {
    id: 'ledger',
    label: 'ledger',
    href: '/ledger',
    match: (p: string) => p.startsWith('/ledger') || p.startsWith('/contributors'),
  },
]

/**
 * The explorer's tab bar on a phone, as mempool.space keeps its sections at
 * the thumb: fixed to the bottom, the current section lit.
 */
export function ExplorerTabs() {
  const path = usePathname()
  return (
    <nav
      aria-label="Explorer"
      className={`${s.tabs} fixed inset-x-0 bottom-0 z-40 border-t border-t-surface/12 bg-t-dark-alt/95 backdrop-blur-sm sm:hidden`}
    >
      <ul className="grid grid-cols-4">
        {TABS.map((t) => {
          const here = t.match(path)
          return (
            <li key={t.id}>
              <Link
                href={t.href}
                aria-current={here ? 'page' : undefined}
                className={`relative flex flex-col items-center gap-1 pt-2.5 pb-2 font-mono text-[0.6rem] lowercase transition-colors ${
                  here ? 'text-t-accent' : 'text-t-surface/60 active:text-t-surface'
                }`}
              >
                {here && (
                  <span aria-hidden className="absolute inset-x-5 top-0 h-[2px] bg-t-accent" />
                )}
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  {ICONS[t.id]}
                </svg>
                {t.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import config from '@/site.config'
import { isShown, isUnder, PORTAL_PATHS } from '@/lib/site-links'

type NavLink = { label: string; href: string }

/** Top links from site.config, minus pages whose feature is off. */
function navLinks(hiddenPaths: string[]): NavLink[] {
  return config.nav.links
    .map((slug) => ({ label: slug.replace(/-/g, ' '), href: `/${slug}` }))
    .filter((link) => isShown(link.href, hiddenPaths))
}

/** Everything under "get involved": the live board and the pages about the program. */
type MenuItem = { label: string; href: string; blurb: string }

const GET_INVOLVED_MENU: { title: string; items: MenuItem[] }[] = [
  {
    title: 'Bounties',
    items: [
      { label: 'Board', href: '/get-involved', blurb: "Open work, the pool, who's active" },
      { label: 'All bounties', href: '/bounties', blurb: 'Every bounty and what it pays' },
      { label: 'Ledger', href: '/ledger', blurb: 'Every sat paid, in public' },
      { label: 'Your claims', href: '/claims', blurb: 'Sign in with nostr to see yours' },
    ],
  },
  {
    title: 'The program',
    items: [
      {
        label: 'How it works',
        href: '/get-involved/how-it-works',
        blurb: 'Get set up, claim, get paid',
      },
      {
        label: 'Fund a bounty',
        href: '/get-involved/fund',
        blurb: 'Back the work, or name your own',
      },
      {
        label: 'Node Leads',
        href: '/get-involved/node-leads',
        blurb: 'Run a track, with a budget',
      },
      { label: 'Volunteer', href: '/volunteer', blurb: 'Help at events, no bounty needed' },
    ],
  },
]

/** Every portal page keeps "get involved" lit. */
function isActive(pathname: string, href: string): boolean {
  if (href === '/get-involved') return isUnder(pathname, PORTAL_PATHS)
  return pathname === href
}

const PRODUCTION_HOSTS = new Set([config.contact.domain, `www.${config.contact.domain}`])

const subscribeToOrigin = () => () => {}
const getOrigin = () => window.location.origin
const getServerOrigin = () => ''

function environmentLabel(host: string): 'staging' | 'preview' | 'dev' {
  if (host.includes('staging')) return 'staging'
  if (host.includes('vercel.app')) return 'preview'
  return 'dev'
}

function EnvironmentPill() {
  const origin = useSyncExternalStore(subscribeToOrigin, getOrigin, getServerOrigin)
  if (origin === '') return null
  const host = new URL(origin).hostname
  if (PRODUCTION_HOSTS.has(host)) return null
  const env = { label: environmentLabel(host), url: origin }

  const colors: Record<string, string> = {
    preview: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    staging: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    dev: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  }

  return (
    <div className="group absolute top-2 right-2 z-10">
      <span
        className={`rounded-full border px-2 py-0.5 font-mono text-[0.55rem] tracking-widest uppercase ${colors[env.label]}`}
      >
        {env.label}
      </span>
      <span className="pointer-events-none absolute top-full right-0 mt-1.5 rounded-sm border border-t-surface/10 bg-t-dark/95 px-3 py-1.5 font-mono text-[0.55rem] whitespace-nowrap text-t-surface/60 opacity-0 transition-opacity group-hover:opacity-100">
        {env.url}
      </span>
    </div>
  )
}

/** Locks body scroll while the menu is open. */
function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [locked])
}

/** While the mobile menu is open: focus moves in and stays in, Escape or a wide screen closes it. */
function useMenuFocusTrap(
  open: boolean,
  setOpen: (open: boolean) => void,
  menuButtonRef: RefObject<HTMLButtonElement | null>,
  menuRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return

    const menuButton = menuButtonRef.current
    const openMenu = menuRef.current
    if (!menuButton || !openMenu) return
    const menuElement: HTMLElement = openMenu

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const desktopMedia = window.matchMedia('(min-width: 1280px)')

    menuElement.querySelector<HTMLElement>('a[href]')?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        return
      }

      if (event.key !== 'Tab') return

      const focusableElements = [
        menuButton,
        ...menuElement.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ]
      const first = focusableElements.at(0)
      const last = focusableElements.at(-1)
      if (!first || !last) return

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      } else if (
        !(document.activeElement instanceof HTMLElement) ||
        !focusableElements.includes(document.activeElement)
      ) {
        event.preventDefault()
        first.focus()
      }
    }

    function handleDesktopLayout(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    desktopMedia.addEventListener('change', handleDesktopLayout)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      desktopMedia.removeEventListener('change', handleDesktopLayout)
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [open, setOpen, menuButtonRef, menuRef])
}

function DesktopLinks({ pathname, links }: { pathname: string; links: NavLink[] }) {
  return (
    <div className="hidden items-center gap-6 xl:flex">
      {links.map((link) =>
        link.href === '/get-involved' ? (
          <GetInvolvedMenu key={link.href} pathname={pathname} />
        ) : (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive(pathname, link.href) ? 'page' : undefined}
            className={`px-2 py-1 font-mono text-[0.8rem] whitespace-nowrap lowercase transition-colors duration-200 ${
              isActive(pathname, link.href)
                ? 'text-t-accent'
                : 'text-t-surface/70 hover:text-t-accent'
            }`}
          >
            {link.label}
          </Link>
        ),
      )}
    </div>
  )
}

function MobileMenu({
  pathname,
  links,
  showDonate,
  open,
  menuRef,
  close,
}: {
  pathname: string
  links: NavLink[]
  showDonate: boolean
  open: boolean
  menuRef: RefObject<HTMLElement | null>
  close: () => void
}) {
  return (
    <div
      id="mobile-navigation"
      aria-hidden={!open}
      inert={!open ? true : undefined}
      className={`fixed top-[72px] right-0 bottom-0 left-0 z-40 overflow-y-auto overscroll-contain bg-t-dark/98 backdrop-blur-lg transition-all duration-300 xl:hidden ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <nav
        ref={menuRef}
        aria-label="Mobile navigation"
        className="flex min-h-full items-center justify-center"
      >
        <div className="my-auto flex flex-col items-center gap-1 py-6">
          {links.map((link, i) =>
            link.href === '/get-involved' ? (
              <details
                key={link.href}
                open={isActive(pathname, link.href)}
                className={`group/gi flex w-full flex-col items-center transition-all duration-300 ${open ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}
                style={{ transitionDelay: open ? `${i * 50 + 100}ms` : '0ms' }}
              >
                <summary
                  className={`flex cursor-pointer list-none items-center justify-center gap-3 px-6 py-2.5 font-mono text-[1.25rem] tracking-wide lowercase ${
                    isActive(pathname, link.href) ? 'text-t-accent' : 'text-t-surface/80'
                  }`}
                >
                  {link.label}
                  <span
                    aria-hidden
                    className="text-t-accent transition-transform group-open/gi:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <div className="mb-3 flex flex-col items-center gap-0.5 border-y border-t-surface/10 py-2">
                  {GET_INVOLVED_MENU.flatMap((col) => col.items).map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onNavigate={close}
                      aria-current={pathname === item.href ? 'page' : undefined}
                      className={`px-6 py-1.5 font-mono text-[1rem] ${pathname === item.href ? 'text-t-accent' : 'text-t-surface/70 hover:text-t-accent'}`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </details>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                onNavigate={close}
                aria-current={isActive(pathname, link.href) ? 'page' : undefined}
                className={`px-6 py-2.5 font-mono text-[1.25rem] tracking-wide lowercase transition-all duration-300 ${
                  isActive(pathname, link.href)
                    ? 'text-t-accent'
                    : 'text-t-surface/80 hover:text-t-accent'
                } ${open ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}
                style={{ transitionDelay: open ? `${i * 50 + 100}ms` : '0ms' }}
              >
                {link.label}
              </Link>
            ),
          )}
          {showDonate && (
            <Link
              href="/donate"
              onNavigate={close}
              aria-current={pathname === '/donate' ? 'page' : undefined}
              className={`mt-4 bg-t-accent px-10 py-3 font-mono text-[0.9rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-300 hover:bg-t-surface hover:text-t-dark ${
                open ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
              }`}
              style={{ transitionDelay: open ? `${links.length * 50 + 150}ms` : '0ms' }}
            >
              donate
            </Link>
          )}
        </div>
      </nav>
    </div>
  )
}

function Navigation({ pathname, hiddenPaths }: { pathname: string; hiddenPaths: string[] }) {
  const links = navLinks(hiddenPaths)
  const showDonate = isShown('/donate', hiddenPaths)
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 80)
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  useBodyScrollLock(open)
  useMenuFocusTrap(open, setOpen, menuButtonRef, menuRef)

  // Hide main nav on admin pages (admin has its own nav)
  if (pathname.startsWith('/admin')) return null

  return (
    <>
      <nav
        className={`fixed top-0 right-0 left-0 z-50 transition-all duration-300 ${
          scrolled || open
            ? 'border-b border-t-surface/10 bg-t-dark/95 backdrop-blur-md'
            : 'bg-transparent'
        }`}
      >
        <div className="mx-auto flex h-[72px] max-w-[1400px] items-center justify-between px-6 lg:px-12">
          <Link href="/" className="group flex items-center gap-3">
            <Image src="/brand/logo.svg" alt={config.org.shortName} width={38} height={38} />
            <Wordmark className="text-[0.9rem]" />
          </Link>

          {/* Desktop links */}
          <DesktopLinks pathname={pathname} links={links} />

          <div className="flex items-center gap-4">
            {showDonate && (
              <Link
                href="/donate"
                aria-current={pathname === '/donate' ? 'page' : undefined}
                className="hidden bg-t-accent px-6 py-2.5 font-mono text-[0.8rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark xl:block"
              >
                donate
              </Link>
            )}

            {/* Hamburger button */}
            <button
              ref={menuButtonRef}
              onClick={() => setOpen(!open)}
              className="relative flex size-10 flex-col items-center justify-center gap-[5px] xl:hidden"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-navigation"
            >
              <span
                className={`block h-[1.5px] w-5 bg-t-surface transition-all duration-300 ${
                  open ? 'translate-y-[6.5px] rotate-45' : ''
                }`}
              />
              <span
                className={`block h-[1.5px] w-5 bg-t-surface transition-all duration-300 ${
                  open ? 'scale-x-0 opacity-0' : ''
                }`}
              />
              <span
                className={`block h-[1.5px] w-5 bg-t-surface transition-all duration-300 ${
                  open ? '-translate-y-[6.5px] -rotate-45' : ''
                }`}
              />
            </button>
          </div>
        </div>
        <EnvironmentPill />
      </nav>

      {/* Mobile menu overlay */}
      <MobileMenu
        pathname={pathname}
        links={links}
        showDonate={showDonate}
        open={open}
        menuRef={menuRef}
        close={() => setOpen(false)}
      />
    </>
  )
}

/**
 * "get involved" on a wide screen: the link goes to the board, and hovering
 * or tabbing to it opens every bounty page. CSS only: hover and focus-within.
 */
function GetInvolvedMenu({ pathname }: { pathname: string }) {
  const active = isActive(pathname, '/get-involved')
  return (
    <div className="group relative">
      <Link
        href="/get-involved"
        aria-current={active ? 'page' : undefined}
        aria-haspopup="true"
        className={`flex items-center gap-1.5 px-2 py-1 font-mono text-[0.8rem] whitespace-nowrap lowercase transition-colors duration-200 ${
          active
            ? 'text-t-accent'
            : 'text-t-surface/70 group-focus-within:text-t-accent hover:text-t-accent'
        }`}
      >
        get involved
        <span
          aria-hidden
          className="text-[0.6rem] transition-transform group-focus-within:rotate-180 group-hover:rotate-180"
        >
          ▾
        </span>
      </Link>
      <div className="invisible absolute top-full left-1/2 z-50 w-[640px] -translate-x-1/2 pt-4 opacity-0 transition-opacity duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <div className="grid grid-cols-2 border border-t-2 border-t-surface/12 border-t-t-accent bg-t-dark-alt shadow-[0_30px_60px_rgba(0,0,0,0.45)]">
          {GET_INVOLVED_MENU.map((col, c) => (
            <div
              key={col.title}
              className={`p-6 ${c > 0 ? 'border-l border-t-surface/[0.08]' : ''}`}
            >
              <p className="mb-3 font-mono text-[0.7rem] tracking-[0.14em] text-t-surface/45 uppercase">
                {col.title}
              </p>
              {col.items.map((item) => {
                const here = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={here ? 'page' : undefined}
                    className={`-mx-3.5 block px-3.5 py-2.5 transition-colors hover:bg-t-surface/5 focus-visible:bg-t-surface/5 ${here ? 'bg-t-surface/5' : ''}`}
                  >
                    <span
                      className={`block font-mono text-[0.95rem] font-semibold ${here ? 'text-t-accent' : 'text-t-surface'}`}
                    >
                      {item.label}
                    </span>
                    <span className="mt-0.5 block font-sans text-[0.85rem] text-t-surface/55">
                      {item.blurb}
                    </span>
                  </Link>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** The short name in two tones: every word but the last, then the last in the accent. */
export function Wordmark({ className }: { className: string }) {
  const words = config.org.shortName.split(' ')
  return (
    <span className={`font-mono font-bold tracking-tight ${className}`}>
      {words.length > 1 && <span className="text-t-surface">{words.slice(0, -1).join(' ')}</span>}
      <span className="text-t-accent">{words.at(-1)}</span>
    </span>
  )
}

/** `hiddenPaths`: pages whose feature is off, decided on the server (lib/feature-pages). */
export default function Nav({ hiddenPaths }: { hiddenPaths: string[] }) {
  const pathname = usePathname()
  return <Navigation key={pathname} pathname={pathname} hiddenPaths={hiddenPaths} />
}

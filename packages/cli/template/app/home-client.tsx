'use client'

import { Fragment, useEffect, useRef, useState, useCallback, type ReactNode } from 'react'
import config from '@/site.config'

/* ══════════════════════════════════════════════
   REVEAL — fade-up on scroll
   ══════════════════════════════════════════════ */

export function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      return
    }

    let timeout: number | undefined
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          timeout = window.setTimeout(() => setVisible(true), delay)
          obs.unobserve(el)
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px -30px 0px' },
    )
    obs.observe(el)
    return () => {
      if (timeout !== undefined) window.clearTimeout(timeout)
      obs.disconnect()
    }
  }, [delay])

  return (
    <div ref={ref} className={`${visible ? 'fade-up' : ''} ${className}`}>
      {children}
    </div>
  )
}

/* ══════════════════════════════════════════════
   TYPEWRITER — terminal typing effect
   ══════════════════════════════════════════════ */

export function TypeWriter({
  text,
  className = '',
  delay = 0,
}: {
  text: string
  className?: string
  delay?: number
}) {
  const [displayed, setDisplayed] = useState(text)
  const [started, setStarted] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight && rect.bottom > 0) return

    let timeout: number | undefined
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          timeout = window.setTimeout(() => setStarted(true), delay)
          obs.unobserve(el)
        }
      },
      { threshold: 0.1 },
    )
    obs.observe(el)
    return () => {
      if (timeout !== undefined) window.clearTimeout(timeout)
      obs.disconnect()
    }
  }, [delay])

  useEffect(() => {
    if (!started) return
    let i = 0
    const iv = setInterval(() => {
      i++
      setDisplayed(text.slice(0, i))
      if (i >= text.length) clearInterval(iv)
    }, 45)
    return () => clearInterval(iv)
  }, [started, text])

  return (
    <span ref={ref} className={className}>
      {displayed}
      <span className="cursor text-t-accent">█</span>
    </span>
  )
}

/* ══════════════════════════════════════════════
   MOUSE GLOW
   ══════════════════════════════════════════════ */

export function MouseGlow() {
  const ref = useRef<HTMLDivElement>(null)
  const onMove = useCallback((e: React.MouseEvent) => {
    if (ref.current) {
      ref.current.style.background = `radial-gradient(600px circle at ${e.clientX}px ${e.clientY}px, color-mix(in srgb, var(--theme-accent) 6%, transparent), transparent 60%)`
    }
  }, [])
  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      className="pointer-events-auto absolute inset-0 z-[1]"
      style={{ pointerEvents: 'none' }}
    />
  )
}

/* ══════════════════════════════════════════════
   HORIZONTAL TICKER
   ══════════════════════════════════════════════ */

const tickerItems = [
  `${config.legal.nonprofitStatus} nonprofit`,
  'bitcoin education for all',
  'community meetups & events',
  'sound money is a human right',
  'open to all skill levels',
  "verify, don't trust",
]

/** The strip is the list twice over, so the CSS scroll can loop without a seam. */
const TICKER_COPIES = ['first', 'second']

export function Ticker() {
  return (
    <div className="overflow-hidden border-y border-t-accent/20 bg-t-dark">
      <div className="ticker-track flex w-max py-4">
        {TICKER_COPIES.flatMap((copy) =>
          tickerItems.map((text) => (
            <Fragment key={`${copy}-${text}`}>
              <span className="shrink-0 px-6 font-mono text-[0.7rem] tracking-[0.2em] text-t-surface/70 uppercase">
                {text}
              </span>
              <span className="shrink-0 px-6 font-mono text-[0.7rem] text-t-accent">★</span>
            </Fragment>
          )),
        )}
      </div>
    </div>
  )
}

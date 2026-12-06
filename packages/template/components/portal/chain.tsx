'use client'

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { Block } from '@/lib/portal/explorer'
import { formatSats } from '@/lib/portal/config'
import { hasText } from '@/lib/text'
import s from './explorer.module.css'

const REFRESH_MS = 30_000
const GAP = 46
const PADDING = 60
/** Room kept left of the divider, so it stays put when a claim is paid and the pending side shrinks. */
const PENDING_SLOTS = 24

const kindClass = { open: s.open, held: s.held, review: s.review, paid: s.paid }

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000))
  if (mins < 2) return 'just now'
  if (mins < 60) return `${mins} minutes ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.round(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

const shortSats = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n))
/** Bigger bounty, fuller block. */
const fill = (sats: number) => Math.round(18 + 72 * Math.min(1, Math.sqrt(sats / 250_000)))

function lines(b: Block): { note: string; when: string; over: string } {
  if (b.kind === 'paid')
    return {
      note: b.track.replace('-', ' '),
      when: hasText(b.at) ? ago(b.at) : '',
      over: `#${String(b.height).padStart(4, '0')}`,
    }
  if (b.kind === 'review') return { note: 'in review', when: 'being checked', over: b.label }
  if (b.kind === 'held') return { note: 'held', when: 'waiting on proof', over: b.label }
  return {
    note: b.isMax ? `up to ${shortSats(b.sats)}` : b.track.replace('-', ' '),
    when: 'claim it',
    over: b.label,
  }
}

/**
 * The blocks strip: waiting bounties left of the divider, paid ones right,
 * like mempool.space. Each block keeps its element across refreshes, so when
 * a claim is paid it glides across the divider and everything shifts a slot.
 */
/** The block the current page is about: a claim page's claim, or a bounty page's open bounty. */
function selectedFrom(pathname: string): string | undefined {
  const [, root, slug, claimId] = pathname.split('/')
  if (root !== 'bounties' || !hasText(slug)) return undefined
  return hasText(claimId) ? claimId : `open:${slug}`
}

/** One id order for every block, whichever side it is on. */
function byId(p: { b: Block }, q: { b: Block }): number {
  if (p.b.id < q.b.id) return -1
  if (p.b.id > q.b.id) return 1
  return 0
}

type Geometry = { w: number; o: number }

/**
 * The block size, read from CSS (smaller on phones) and again on resize, and
 * whether the blocks have slid in yet: once, right after the first paint.
 */
function useBlockGeometry(scroller: RefObject<HTMLDivElement | null>) {
  const [geo, setGeo] = useState<Geometry>({ w: 125, o: 155 })
  const [arrived, setArrived] = useState(false)
  useLayoutEffect(() => {
    const read = () => {
      const el = scroller.current
      if (!el) return
      const cs = getComputedStyle(el)
      setGeo({
        w: parseFloat(cs.getPropertyValue('--w')),
        o: parseFloat(cs.getPropertyValue('--o')),
      })
    }
    read()
    addEventListener('resize', read)
    const t = requestAnimationFrame(() => setArrived(true))
    return () => {
      removeEventListener('resize', read)
      cancelAnimationFrame(t)
    }
  }, [scroller])
  return { geo, arrived }
}

/** One block: a bounty or a claim, at `x` once the strip has arrived. */
function ChainBlock({
  b,
  at,
  dragged,
}: {
  b: Block
  at: number
  /** true while the pointer is dragging the strip: then a click doesn't follow the link */
  dragged: () => boolean
}) {
  const l = lines(b)
  const transform = `translateX(${at}px)`
  return (
    <div
      className={`${s.block} ${kindClass[b.kind]}`}
      style={{
        transform,
        ['--x' as string]: transform,
        ['--h' as string]: `${fill(b.sats)}%`,
      }}
    >
      <div className={`${s.fill} ${s.fillWaiting}`} />
      <div className={`${s.fill} ${s.fillPaid}`} />
      <div className={s.body}>
        <span className={s.amt}>{formatSats(b.sats)}</span>
        <span className={s.note}>{l.note}</span>
        <span className={s.what}>{b.title}</span>
        <span className={s.when} suppressHydrationWarning>
          {l.when}
        </span>
      </div>
      <span className={s.over}>{l.over}</span>
      {b.kind === 'paid' && <span className={s.who}>{b.who ?? 'anonymous'}</span>}
      <Link
        href={b.href}
        className={s.hit}
        aria-label={`${b.title}, ${formatSats(b.sats)} sats, ${b.kind === 'paid' ? 'paid' : b.kind}`}
        onClick={(e) => dragged() && e.preventDefault()}
        draggable={false}
      />
    </div>
  )
}

export function Chain({ pending, chain }: { pending: Block[]; chain: Block[] }) {
  const router = useRouter()
  const selected = selectedFrom(usePathname())
  const scroller = useRef<HTMLDivElement>(null)
  const { geo, arrived } = useBlockGeometry(scroller)
  const [, tick] = useState(0)

  // keep the page live: pull new state every 30 s and when the tab comes back
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && router.refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    const clock = setInterval(() => tick((n) => n + 1), 60_000)
    return () => {
      clearInterval(timer)
      clearInterval(clock)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [router])

  const x0 = PADDING + Math.max(pending.length, PENDING_SLOTS) * geo.o + GAP // the divider
  const xFor = (side: 'pending' | 'chain', i: number) =>
    side === 'pending' ? x0 - GAP - geo.w - i * geo.o : x0 + GAP + 22 + i * geo.o
  const width = x0 + GAP + 22 + chain.length * geo.o + PADDING

  // open centred on the divider: on the first layout and when the block size changes,
  // so later refreshes keep the visitor's scroll. The track runs at least half the
  // scroller past the divider (below), so a short paid side can't clamp the scroll.
  const centredFor = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el || centredFor.current === geo.o) return
    centredFor.current = geo.o
    el.scrollLeft = x0 - el.clientWidth / 2
  })

  // drag to scroll; a drag is not a click
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    const el = scroller.current
    if (!el) return
    drag.current = { x: e.clientX, left: el.scrollLeft, moved: false }
    el.classList.add(s.dragging)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    const el = scroller.current
    if (!d || !el) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 4) d.moved = true
    el.scrollLeft = d.left - dx
  }
  const endDrag = () => {
    scroller.current?.classList.remove(s.dragging)
    setTimeout(() => (drag.current = null), 0)
  }
  const onWheel = (e: React.WheelEvent) => {
    const el = scroller.current
    if (el && Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY
  }
  const dragged = () => drag.current?.moved === true

  // One DOM order for every block, whichever side it is on. When a claim is
  // paid it changes side; if its node moved in the DOM, the browser would drop
  // its transition and the block would jump instead of gliding over.
  const placed = [
    ...pending.map((b, i) => ({ b, x: xFor('pending', i) })),
    ...chain.map((b, i) => ({ b, x: xFor('chain', i) })),
  ].toSorted(byId)
  const sel = placed.find((p) => p.b.id === selected)

  return (
    <div
      ref={scroller}
      className={s.chainScroll}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
      onWheel={onWheel}
      aria-label="Bounties waiting on the left, paid on the right. Drag or scroll sideways."
    >
      <div className={s.track} style={{ width: `max(${width}px, calc(${x0}px + 50%))` }}>
        <div className={s.divider} style={{ left: x0 }} />
        {placed.map(({ b, x }) => (
          <ChainBlock
            key={b.id}
            b={b}
            // before the first paint, everything sits at the divider and slides out to its slot
            at={arrived ? x : x0 + (b.kind === 'paid' ? GAP : -GAP - geo.w)}
            dragged={dragged}
          />
        ))}
        <div
          className={s.arrow}
          style={
            sel
              ? { opacity: 0.85, transform: `translateX(${sel.x + geo.w / 2 - 14}px)` }
              : undefined
          }
        />
      </div>
    </div>
  )
}

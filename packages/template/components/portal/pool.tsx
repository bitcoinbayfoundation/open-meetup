'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import type { Block, BlockKind } from '@/lib/portal/explorer'
import { formatSats, trackLabel } from '@/lib/portal/config'
import s from './explorer.module.css'

// The pool holds only what isn't paid; `paid` is here so every block kind has an entry
const STATUS: Record<BlockKind, string> = {
  open: 'open',
  held: 'held',
  review: 'in review',
  paid: 'paid',
}
const tone: Record<BlockKind, string> = {
  open: s.sqOpen,
  held: s.sqHeld,
  review: s.sqReview,
  paid: '',
}
const TIP_TONE: Record<BlockKind, string> = {
  open: 'text-t-surface/55',
  held: 'text-t-accent',
  review: 'text-t-warm',
  paid: 'text-t-surface/55',
}

type Rect = { x: number; y: number; w: number; h: number }
type Tile = Rect & { key: string; b: Block }

/**
 * Squarified treemap (Bruls, Huizing, van Wijk) of `weights` into the unit
 * square: every rectangle as close to square as the row allows, and together
 * they fill it exactly. Returns rectangles in the order of `weights`, which
 * must be sorted largest first.
 */
/** How far from square the worst rectangle in a row laid along `side` would be. */
function worst(row: number[], side: number): number {
  const sum = row.reduce((a, b) => a + b, 0)
  return Math.max(
    ...row.map((a) => Math.max((side * side * a) / (sum * sum), (sum * sum) / (side * side * a))),
  )
}

function squarify(weights: number[]): Rect[] {
  const weight = weights.reduce((a, b) => a + b, 0)
  const total = weight === 0 ? 1 : weight
  const areas = weights.map((w) => w / total)
  const out: Rect[] = []
  let r: Rect = { x: 0, y: 0, w: 1, h: 1 }
  let i = 0
  while (i < areas.length) {
    const side = Math.min(r.w, r.h)
    const row = [areas[i++]]
    while (i < areas.length && worst([...row, areas[i]], side) <= worst(row, side))
      row.push(areas[i++])
    const sum = row.reduce((a, b) => a + b, 0)
    if (r.w >= r.h) {
      // a column down the left edge
      const w = sum / r.h
      let y = r.y
      for (const a of row) {
        out.push({ x: r.x, y, w, h: a / w })
        y += a / w
      }
      r = { x: r.x + w, y: r.y, w: r.w - w, h: r.h }
    } else {
      // a row across the top
      const h = sum / r.w
      let x = r.x
      for (const a of row) {
        out.push({ x, y: r.y, w: a / h, h })
        x += a / h
      }
      r = { x: r.x, y: r.y + h, w: r.w, h: r.h - h }
    }
  }
  return out
}

const pct = (n: number) => `${n * 100}%`

/**
 * Everything not paid yet, as one perfect square, like mempool's goggles:
 * one tile per open spot or live claim. Bigger awards get bigger tiles, but
 * by the square root of their sats, so the small ones stay visible; the
 * square matters more than exact proportions. Hover shows what a tile is;
 * click opens it.
 */
export function Pool({ pending }: { pending: Block[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ b: Block; x: number; y: number } | null>(null)

  const tiles = useMemo<Tile[]>(() => {
    // one tile per open spot: a bounty with 4 spots left shows 4 tiles
    const items = pending
      .flatMap((b) =>
        b.kind === 'open' ? Array<Block>(Math.max(1, Math.min(b.spotsLeft ?? 1, 8))).fill(b) : [b],
      )
      .toSorted((a, b) => b.sats - a.sats)
    const rects = squarify(items.map((b) => Math.sqrt(Math.max(b.sats, 1))))
    return items.map((b, i) => {
      const { x, y, w, h } = rects[i]
      return { x, y, w, h, key: `${b.id}:${i}`, b }
    })
  }, [pending])

  if (tiles.length === 0) {
    return (
      <div className="grid aspect-square w-full place-items-center bg-t-dark-alt p-8 text-center font-mono text-[0.9rem] text-t-surface/55">
        Nothing waiting. Every bounty is paid.
      </div>
    )
  }

  return (
    <div ref={ref} className="relative aspect-square w-full" onMouseLeave={() => setTip(null)}>
      {tiles.map(({ key, b, x, y, w, h }) => (
        <Link
          key={key}
          href={b.href}
          className="absolute p-[2px]"
          style={{ left: pct(x), top: pct(y), width: pct(w), height: pct(h) }}
          aria-label={`${b.title}, ${formatSats(b.sats)} sats, ${STATUS[b.kind]}`}
          onMouseMove={(e) => {
            if (!ref.current) return
            const box = ref.current.getBoundingClientRect()
            const left = e.clientX - box.left + 14
            setTip({
              b,
              x: left + 220 > box.width ? left - 248 : left,
              y: e.clientY - box.top + 14,
            })
          }}
        >
          <span className={`block size-full ${s.sq} ${tone[b.kind]}`} />
        </Link>
      ))}
      <div
        className={`${s.tip} ${tip ? s.tipOn : ''}`}
        style={tip ? { left: tip.x, top: tip.y } : undefined}
        aria-hidden="true"
      >
        {tip && (
          <>
            <b className="block text-[0.8rem] text-t-surface">{tip.b.title}</b>
            {tip.b.isMax ? 'up to ' : ''}
            {formatSats(tip.b.sats)} sats
            <br />
            <span className="text-t-surface/55">{trackLabel(tip.b.track)} · </span>
            <span className={TIP_TONE[tip.b.kind]}>{STATUS[tip.b.kind]}</span>
          </>
        )}
      </div>
    </div>
  )
}

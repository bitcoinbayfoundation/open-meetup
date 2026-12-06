'use client'

import { useId, useRef, useState, type PointerEvent } from 'react'
import { formatSats } from '@/lib/portal/config'
import { hasText } from '@/lib/text'
import s from './explorer.module.css'

export interface FlowLeg {
  label: string
  /** a word for the second line, like "patron" */
  note?: string
  /** sats; 0 draws a short stub, like mempool's zero-value outputs */
  sats: number
}

/*
 * The geometry of mempool.space's transaction bowtie (tx-bowtie-graph), at the
 * size it draws on a desktop transaction page.
 */
const W = 1068
const H = 250
const CONNECTOR = 100 // the faded stub at each edge, past the strand's notch
const MID = 10 // half the width of the middle segment
const BAND = 100 // the middle's thickness: the whole award
const NOTCH_GAP = 10 // between a connector's tip and its strand's notch
const ZERO_LEN = 60
const ZERO_THICK = 20
/**
 * mempool runs two colors of the same brightness, edge to middle, so the
 * gradient is a gentle shift. Here: the brand orange easing toward yellow.
 */
const EDGE = 'var(--theme-accent)'
const CENTRE = 'color-mix(in srgb, var(--theme-accent) 65%, var(--theme-warm))'

type Side = 'in' | 'out'

/** A leg with its strand: thickness, its y at the edge (outer) and in the middle (inner). */
interface Strand extends FlowLeg {
  side: Side
  thickness: number
  outer: number
  inner: number
}

/** x measured from the strand's own edge, so one set of maths draws both sides. */
const at = (side: Side, x: number) => (side === 'in' ? x : W - x)

/**
 * mempool's layout: strands spread over the full height at the edge, in order,
 * and stacked by value in the middle band. A lone strand sits centred.
 */
function place(side: Side, legs: FlowLeg[], total: number): Strand[] {
  const thick = legs.map((l) =>
    l.sats === 0 ? ZERO_THICK : Math.min(BAND + 0.5, Math.max(1, (BAND * l.sats) / total) + 1),
  )
  const sum = thick.reduce((a, b) => a + b, 0)
  const spacing = legs.length > 1 ? Math.max(4, (H - sum) / (legs.length - 1)) : 0
  const top = H / 2 - BAND / 2
  let outer = 0
  let inner = top
  return legs.map((leg, i) => {
    const t = thick[i]
    const y = legs.length === 1 ? H / 2 : outer + t / 2
    outer += t + spacing
    if (leg.sats === 0) return { ...leg, side, thickness: t, outer: y, inner: y }
    const w = (BAND * leg.sats) / total
    const yIn = Math.min(top + BAND + 0.5 - t / 2, Math.max(top + t / 2, inner + w / 2))
    inner += w
    return { ...leg, side, thickness: t, outer: y, inner: yIn }
  })
}

/** The strand's centre line, from its notch to the middle; drawn with its thickness as stroke. */
function linePath(st: Strand, pad: number): string {
  const x = (v: number) => at(st.side, v)
  const start = st.thickness / 2 + CONNECTOR
  const curveStart = Math.max(start + 5, pad + CONNECTOR)
  const end = W / 2 - MID * 0.9 + 1
  const curveEnd = end - 10
  const c = (curveStart + curveEnd) / 2
  return `M ${x(start)} ${st.outer} L ${x(curveStart)} ${st.outer} C ${x(c)} ${st.outer}, ${x(c)} ${st.inner}, ${x(curveEnd)} ${st.inner} L ${x(end)} ${st.inner}`
}

/** The chevron cut into the strand's outer end: an input points in, an output points out. */
function notchPath(st: Strand): string {
  const x = (v: number) => at(st.side, v)
  const h = st.thickness / 2
  const start = h + CONNECTOR
  const { outer: y } = st
  return st.side === 'in'
    ? `M ${x(CONNECTOR)} ${y - h} L ${x(start)} ${y} L ${x(CONNECTOR)} ${y + h} L ${x(start + 1)} ${y + h} L ${x(start + 1)} ${y - h} Z`
    : `M ${x(start + 1)} ${y - h} L ${x(start)} ${y - h} L ${x(CONNECTOR)} ${y} L ${x(start)} ${y + h} L ${x(start + 1)} ${y + h} Z`
}

/** The faded stub at the edge, its tip parallel to the notch. */
function connectorPath(st: Strand): string {
  const x = (v: number) => at(st.side, v)
  const h = st.thickness / 2
  const tip = CONNECTOR - NOTCH_GAP
  const { outer: y } = st
  return st.side === 'in'
    ? `M ${x(tip)} ${y - h} L ${x(tip + h)} ${y} L ${x(tip)} ${y + h} L ${x(-10)} ${y + h} L ${x(-10)} ${y - h} Z`
    : `M ${x(tip + h)} ${y - h} L ${x(tip)} ${y} L ${x(tip + h)} ${y + h} L ${x(-10)} ${y + h} L ${x(-10)} ${y - h} Z`
}

/** A zero-sat leg (the public ledger entry): a short rounded stub that carries nothing. */
function zeroPath(st: Strand): string {
  const start = CONNECTOR / 2 + NOTCH_GAP + ZERO_THICK / 2
  return `M ${at(st.side, start)} ${st.outer} L ${at(st.side, start + ZERO_LEN)} ${st.outer}`
}

/**
 * Where a bounty's sats come from and where they go, drawn as mempool.space
 * draws a transaction: inputs merge into one band and split to the outputs.
 * Hover a strand for its name and amount. While the bounty is open, sats move
 * along the strands; paid, they rest.
 */
export function Flow({
  inputs,
  outputs,
  live,
  label,
}: {
  inputs: FlowLeg[]
  outputs: FlowLeg[]
  live: boolean
  label: string
}) {
  const sum = inputs.reduce((acc, l) => acc + l.sats, 0)
  const total = sum === 0 ? 1 : sum
  const strands = [...place('in', inputs, total), ...place('out', outputs, total)]
  return (
    <>
      <FlowList inputs={inputs} outputs={outputs} live={live} label={label} />
      <div className="hidden sm:block">
        <Bowtie strands={strands} live={live} label={label} />
      </div>
    </>
  )
}

type Hover = { strand: Strand; x: number; y: number; flip: boolean }

function Bowtie({ strands, live, label }: { strands: Strand[]; live: boolean; label: string }) {
  const id = `flow${useId().replace(/[^a-z0-9]/gi, '')}`
  const panel = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<Hover | null>(null)

  const paid = strands.filter((st) => st.sats > 0)
  const pad = (side: Side) =>
    Math.max(0, ...paid.filter((st) => st.side === side).map((st) => st.thickness / 2))
  const joined = paid.some((st) => st.side === 'in') && paid.some((st) => st.side === 'out')

  const track = (strand: Strand) => (e: PointerEvent) => {
    const r = panel.current?.getBoundingClientRect()
    if (!r) return
    const x = e.clientX - r.left
    setHover({ strand, x, y: e.clientY - r.top, flip: x > r.width / 2 })
  }
  const hovered = (st: Strand) => hover?.strand === st

  return (
    <div ref={panel} className={s.flowPanel}>
      <svg className={s.flow} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <FlowGradients id={id} />
        {joined && (
          <path
            d={`M ${W / 2 - MID} ${H / 2 + 0.25} L ${W / 2 + MID} ${H / 2 + 0.25}`}
            stroke={CENTRE}
            strokeWidth={BAND + 0.5}
          />
        )}
        {strands.map((st) => (
          <g
            key={`${st.side}-${st.label}`}
            className={s.strand}
            onPointerMove={track(st)}
            onPointerLeave={() => setHover(null)}
          >
            {st.sats === 0 ? (
              <path
                d={zeroPath(st)}
                stroke={hovered(st) ? 'white' : EDGE}
                strokeWidth={ZERO_THICK}
                strokeLinecap="round"
              />
            ) : (
              <>
                <path
                  d={connectorPath(st)}
                  fill={`url(#${id}-${st.side}-connector${hovered(st) ? '-hover' : ''})`}
                  opacity={0.75}
                />
                {/* the notch shares the line's gradient, so the two meet without a seam */}
                <path d={notchPath(st)} fill={`url(#${id}-${st.side})`} />
                <path
                  d={linePath(st, pad(st.side))}
                  fill="none"
                  stroke={`url(#${id}-${st.side}${hovered(st) ? '-hover' : ''})`}
                  strokeWidth={st.thickness}
                />
              </>
            )}
          </g>
        ))}
        {live &&
          paid.map((st) => (
            <path
              key={`moving-${st.side}-${st.label}`}
              className={s.moving}
              d={linePath(st, pad(st.side))}
              stroke="var(--theme-surface)"
              strokeOpacity={0.6}
              strokeWidth={2}
              fill="none"
              pointerEvents="none"
            />
          ))}
      </svg>
      {hover && <FlowTip hover={hover} />}
    </div>
  )
}

type Stop = [offset: number, color: string, opacity?: number]

const stops = (list: Stop[]) =>
  list.map(([offset, color, opacity = 1]) => (
    <stop key={offset} offset={offset} style={{ stopColor: color, stopOpacity: opacity }} />
  ))

/** Horizontal gradients in drawing units: edge color at the edges, centre color in the middle. */
function FlowGradients({ id }: { id: string }) {
  const span = (name: string, x1: number, x2: number, list: Stop[]) => (
    <linearGradient
      id={`${id}-${name}`}
      gradientUnits="userSpaceOnUse"
      x1={x1}
      x2={x2}
      y1={0}
      y2={0}
    >
      {stops(list)}
    </linearGradient>
  )
  return (
    <defs>
      {span('in', CONNECTOR, W / 2, [
        [0, EDGE],
        [1, CENTRE],
      ])}
      {span('out', W - CONNECTOR, W / 2, [
        [0, EDGE],
        [1, CENTRE],
      ])}
      {span('in-hover', CONNECTOR, W / 2, [
        [0, EDGE],
        [0.02, EDGE],
        [0.3, 'white'],
        [1, CENTRE],
      ])}
      {span('out-hover', W - CONNECTOR, W / 2, [
        [0, EDGE],
        [0.02, EDGE],
        [0.3, 'white'],
        [1, CENTRE],
      ])}
      {span('in-connector', -10, CONNECTOR, [
        [0, EDGE, 0],
        [0.8, EDGE],
      ])}
      {span('out-connector', W + 10, W - CONNECTOR, [
        [0, EDGE, 0],
        [0.8, EDGE],
      ])}
      {span('in-connector-hover', -10, CONNECTOR, [
        [0, 'white'],
        [0.8, EDGE],
      ])}
      {span('out-connector-hover', W + 10, W - CONNECTOR, [
        [0, 'white'],
        [0.8, EDGE],
      ])}
    </defs>
  )
}

/** The hovered strand's name and amount, beside the pointer, as mempool's bowtie tooltip. */
function FlowTip({ hover }: { hover: Hover }) {
  const { strand: st } = hover
  return (
    <div
      className={s.flowTip}
      style={{
        left: hover.x,
        top: hover.y,
        transform: hover.flip ? 'translate(calc(-100% - 14px), 14px)' : 'translate(14px, 14px)',
      }}
    >
      <span className="text-t-surface/50">{st.side === 'in' ? 'input' : 'output'}</span>
      <span>
        {st.label}
        {hasText(st.note) && <span className="text-t-surface/50"> · {st.note}</span>}
      </span>
      <span>
        {formatSats(st.sats)} sats
        {st.sats === 0 && <span className="text-t-surface/50"> · public record</span>}
      </span>
    </div>
  )
}

/**
 * The same flow on a phone, where the diagram would be too small to read:
 * inputs, the band running down, outputs, read top to bottom.
 */
function FlowList({
  inputs,
  outputs,
  live,
  label,
}: {
  inputs: FlowLeg[]
  outputs: FlowLeg[]
  live: boolean
  label: string
}) {
  const leg = (l: FlowLeg, mark: string) => (
    <li key={l.label} className="flex items-center gap-3 py-1.5">
      <span
        aria-hidden
        className="grid size-5 shrink-0 place-items-center bg-t-accent text-[11px] font-bold text-t-dark"
      >
        {mark}
      </span>
      <span className="min-w-0 flex-1 truncate">
        {l.label}
        {hasText(l.note) && <span className="text-t-surface/50"> · {l.note}</span>}
      </span>
      <span className="shrink-0">{formatSats(l.sats)}</span>
    </li>
  )
  return (
    <div className="font-mono text-[0.8rem] sm:hidden" role="img" aria-label={label}>
      <ul>{inputs.filter((l) => l.sats > 0).map((l) => leg(l, '→'))}</ul>
      <div
        aria-hidden
        className={`my-1 ml-[9px] h-7 w-[3px] ${live ? s.flowDown : 'bg-t-accent'}`}
      />
      <ul>
        {outputs
          .filter((l) => l.sats > 0)
          .map((l) => leg({ ...l, label: l.label.replace(/^⚡\s*/, '') }, '⚡'))}
        {outputs
          .filter((l) => l.sats === 0)
          .map((l) => (
            <li key={l.label} className="flex items-center gap-3 py-1.5 text-t-surface/55">
              <span
                aria-hidden
                className="grid size-5 shrink-0 place-items-center bg-t-surface/10 text-[11px]"
              >
                ≡
              </span>
              <span className="min-w-0 flex-1 truncate">{l.label} · public record</span>
              <span className="shrink-0">0</span>
            </li>
          ))}
      </ul>
    </div>
  )
}

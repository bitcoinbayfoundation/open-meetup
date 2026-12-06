import type { ReactNode } from 'react'
import { formatUsd, isBtcMethod, methodLabel, statusColor } from './zaprite-format'
import type { Summary } from './zaprite-types'

function Cell({
  label,
  labelTone = 'text-t-surface/40',
  last = false,
  children,
}: {
  label: string
  labelTone?: string
  last?: boolean
  children: ReactNode
}) {
  return (
    <div className={last ? 'p-5' : 'border-t-surface/10 p-5 sm:border-r'}>
      <p className={`mb-1 font-mono text-[0.55rem] tracking-wider uppercase ${labelTone}`}>
        {label}
      </p>
      {children}
    </div>
  )
}

const bigNumber = 'font-mono text-[1.4rem] font-bold tracking-tight'

/** Revenue headline */
function Headline({ summary }: { summary: Summary }) {
  return (
    <div className="grid grid-cols-2 border-b border-t-surface/10 sm:grid-cols-5">
      <Cell label="total revenue">
        <p className={`${bigNumber} text-t-surface`}>{formatUsd(summary.totalRevenueCents)}</p>
      </Cell>
      <Cell label="fiat payments">
        <p className={`${bigNumber} text-t-surface`}>{formatUsd(summary.fiatRevenueCents)}</p>
      </Cell>
      <Cell label="bitcoin payments" labelTone="text-t-accent/60">
        <p className={`${bigNumber} text-t-accent`}>
          {summary.btcRevenueSats >= 100_000_000
            ? `₿ ${(summary.btcRevenueSats / 100_000_000).toFixed(8)}`
            : `${summary.btcRevenueSats.toLocaleString()} sats`}
        </p>
        {summary.btcRevenueCents > 0 && (
          <p className="mt-0.5 font-mono text-[0.65rem] text-t-surface/40">
            ≈ {formatUsd(summary.btcRevenueCents)} USD
          </p>
        )}
      </Cell>
      <Cell label="bitcoin ratio" labelTone="text-t-accent/60">
        <p className={`${bigNumber} text-t-accent`}>{(summary.btcRatio * 100).toFixed(1)}%</p>
        <p className="mt-0.5 font-mono text-[0.6rem] text-t-surface/35">
          {summary.btcTxCount} btc / {summary.fiatTxCount} fiat
        </p>
      </Cell>
      <Cell label="orders" last>
        <p className={`${bigNumber} text-t-surface`}>
          {summary.paidOrderCount.toLocaleString()}{' '}
          <span className="text-[0.75rem] font-normal text-t-surface/40">
            / {summary.totalOrders.toLocaleString()}
          </span>
        </p>
      </Cell>
    </div>
  )
}

function StatusPill({
  status,
  label,
  count,
  active,
  onClick,
}: {
  status: string
  label: string
  count: ReactNode
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono text-[0.65rem] lowercase transition-colors ${
        active
          ? 'border-t-accent bg-t-accent/10 text-t-accent'
          : `${statusColor(status)} hover:bg-t-surface/5`
      }`}
    >
      {label}
      <span className="font-bold">{count}</span>
    </button>
  )
}

/** Status + methods row */
function StatusRow({
  summary,
  statusFilter,
  onStatus,
}: {
  summary: Summary
  statusFilter: string
  onStatus: (status: string) => void
}) {
  const toggle = (status: string) => onStatus(statusFilter === status ? '' : status)
  return (
    <div className="flex flex-wrap items-center gap-2 p-4">
      {Object.entries(summary.byStatus)
        .toSorted(([, a], [, b]) => b.count - a.count)
        .map(([status, data]) => (
          <StatusPill
            key={status}
            status={status}
            label={status.toLowerCase()}
            count={data.count}
            active={statusFilter === status}
            onClick={() => toggle(status)}
          />
        ))}
      {summary.pendingCount > 0 && (
        <StatusPill
          status="PENDING"
          label="pending"
          count={summary.pendingCount.toLocaleString()}
          active={statusFilter === 'PENDING'}
          onClick={() => toggle('PENDING')}
        />
      )}

      <span className="mx-1 text-t-surface/15">|</span>

      {Object.entries(summary.byMethod)
        .toSorted(([, a], [, b]) => b - a)
        .map(([method, count]) => (
          <span
            key={method}
            className={`font-mono text-[0.6rem] ${
              isBtcMethod(method) ? 'text-t-accent/70' : 'text-t-surface/40'
            }`}
          >
            {methodLabel(method)} <span className="font-semibold text-t-surface/60">{count}</span>
          </span>
        ))}
    </div>
  )
}

/** Summary stats: computing, then the totals, or nothing when they failed to load. */
export function SummaryPanel({
  summary,
  loading,
  statusFilter,
  onStatus,
}: {
  summary: Summary | null
  loading: boolean
  statusFilter: string
  onStatus: (status: string) => void
}) {
  if (loading) {
    return (
      <p className="mb-8 animate-pulse font-mono text-[0.75rem] text-t-surface/45">
        computing totals across all orders...
      </p>
    )
  }
  if (summary === null) return null
  return (
    <div className="mb-10 border border-t-surface/15">
      <Headline summary={summary} />
      <StatusRow summary={summary} statusFilter={statusFilter} onStatus={onStatus} />
    </div>
  )
}

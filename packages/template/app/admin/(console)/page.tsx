import type { ReactNode } from 'react'
import Link from 'next/link'
import { SectionCards, type StatCard } from '@/components/admin/section-cards'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getUpcomingEvents } from '@/lib/events'
import { getOrderStats } from '@/lib/orders'
import { getClaimCounts, listClaims, type ClaimWithBounty } from '@/lib/portal/claims'
import { isPortalEnabled } from '@/lib/portal/enabled'
import { isStoreEnabled } from '@/lib/products'
import { isDbConfigured } from '@/lib/db'
import { CLAIM_STATUS_LABELS, OWED, type ClaimStatus } from '@/lib/portal/config'
import { shortNpub } from '@/lib/portal/npub'
import { requireAdmin } from '@/lib/require-admin'
import { ageLabel, StatusPill } from './bounties/ui'

/** Claims a reviewer still has to act on, most urgent first (listClaims orders them). */
const QUEUE: ClaimStatus[] = [...OWED, 'in_review', 'needs_info']
const QUEUE_ROWS = 8

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

async function storeCards(): Promise<StatCard[]> {
  const store = await getOrderStats()
  return [
    {
      label: 'orders to ship',
      value: String(store.needsFulfillment),
      href: '/admin/store/orders',
      flag: store.needsFulfillment > 0 ? 'ship' : undefined,
      footer: 'fulfill store orders',
      detail: `${store.shipped} shipped · ${store.delivered} delivered`,
    },
    {
      label: 'store revenue',
      value: `$${(store.totalRevenueCents / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
      href: '/admin/store',
      footer: 'manage products',
      detail: `across ${plural(store.total, 'order')}`,
    },
  ]
}

async function claimsSection(): Promise<{ card: StatCard; queue: ReactNode }> {
  const [claimCounts, claims] = await Promise.all([
    getClaimCounts(),
    listClaims({ statuses: QUEUE, limit: QUEUE_ROWS }),
  ])
  const owed = OWED.reduce((n, s) => n + claimCounts[s], 0)
  const queued = QUEUE.reduce((n, s) => n + claimCounts[s], 0)
  return {
    card: {
      label: 'claims in review',
      value: String(claimCounts.in_review),
      href: '/admin/bounties?filter=in_review',
      flag: claimCounts.in_review > 0 ? 'review' : undefined,
      footer: 'review bounty claims',
      detail: `${owed} approved and waiting on payout`,
    },
    queue: <ClaimsQueue queued={queued} claims={claims} />,
  }
}

export default async function AdminPage() {
  await requireAdmin()
  const [claims, store, events] = await Promise.all([
    isPortalEnabled ? claimsSection() : null,
    isStoreEnabled && isDbConfigured ? storeCards() : [],
    getUpcomingEvents(),
  ])
  const rsvps = events.reduce((n, e) => n + e.rsvp_count, 0)

  const cards: StatCard[] = [
    ...(claims ? [claims.card] : []),
    ...store,
    {
      label: 'upcoming events',
      value: String(events.length),
      href: '/admin/events',
      footer: 'manage events',
      detail: `${plural(rsvps, 'rsvp')} so far`,
    },
  ]

  return (
    <main className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <h1 className="sr-only">dashboard</h1>
      <SectionCards cards={cards} />
      {claims && <div className="px-4 lg:px-6">{claims.queue}</div>}
    </main>
  )
}

/** The claims a reviewer has to act on, most urgent first. */
function ClaimsQueue({ queued, claims }: { queued: number; claims: ClaimWithBounty[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-mono lowercase">claims queue</CardTitle>
        <CardDescription className="font-mono lowercase">
          {queued === 0 ? 'nothing waiting on a reviewer' : `${queued} waiting on a reviewer`}
        </CardDescription>
        <CardAction>
          <Link
            href="/admin/bounties"
            className="font-mono text-xs text-primary lowercase hover:underline"
          >
            all claims →
          </Link>
        </CardAction>
      </CardHeader>
      {claims.length > 0 && (
        <div className="px-(--card-spacing)">
          <Table className="font-mono">
            <TableHeader>
              <TableRow>
                <TableHead>bounty</TableHead>
                <TableHead>claimant</TableHead>
                <TableHead>status</TableHead>
                <TableHead className="text-right">age</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {claims.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="max-w-[24rem] truncate">
                    <Link href={`/admin/bounties/claims/${c.id}`} className="hover:text-primary">
                      {c.bounty_title}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {c.name} <span className="text-xs">({shortNpub(c.pubkey)})</span>
                  </TableCell>
                  <TableCell>
                    <StatusPill
                      status={c.status}
                      label={CLAIM_STATUS_LABELS[c.status].toLowerCase()}
                    />
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {ageLabel(c.submitted_at ?? c.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  )
}

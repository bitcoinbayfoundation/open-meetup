import { requireAdmin } from '@/lib/require-admin'
import {
  getBadgesDue,
  getPayoutTotalsThisYear,
  listLedgerEntries,
  listSupporters,
} from '@/lib/portal/ledger'
import { iso, PageShell } from '../ui'
import LedgerAdmin from './ledger-admin'
import { requirePortal } from '@/lib/portal/enabled'

export default async function AdminLedgerPage() {
  requirePortal()
  await requireAdmin()
  const [entries, supporters, badges, totals] = await Promise.all([
    listLedgerEntries(),
    listSupporters(),
    getBadgesDue(),
    getPayoutTotalsThisYear(),
  ])

  return (
    <PageShell prompt="tail ./ledger" title="ledger" section="ledger">
      <LedgerAdmin
        entries={entries.map((e) => ({
          id: e.id,
          date: e.entry_date,
          contributor: e.contributor,
          description: e.description,
          track: e.track,
          sats: e.sats,
          kind: e.kind,
          createdAt: iso(e.created_at),
        }))}
        supporters={supporters}
        badges={badges}
        totals={totals}
        year={new Date().getFullYear()}
      />
    </PageShell>
  )
}

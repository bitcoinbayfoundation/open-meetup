import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { isUuid, notFound, unauthorized } from '@/lib/bounty-api'
import { revalidateBountyPages } from '@/lib/portal/bounties'
import { deleteLedgerEntry } from '@/lib/portal/ledger'
import { requirePortal } from '@/lib/portal/enabled'

export async function DELETE(
  _request: Request,
  ctx: RouteContext<'/api/admin/ledger-entries/[id]'>,
) {
  requirePortal()
  if (!(await requireAdminApi())) return unauthorized()
  const { id } = await ctx.params
  if (!isUuid(id) || !(await deleteLedgerEntry(id))) return notFound('Ledger entry')
  revalidateBountyPages()
  return NextResponse.json({ ok: true })
}

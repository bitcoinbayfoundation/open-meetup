import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { isUuid, notFound, unauthorized } from '@/lib/bounty-api'
import { revalidateBountyPages } from '@/lib/portal/bounties'
import { deleteSupporter } from '@/lib/portal/ledger'
import { requirePortal } from '@/lib/portal/enabled'

export async function DELETE(_request: Request, ctx: RouteContext<'/api/admin/supporters/[id]'>) {
  requirePortal()
  if (!(await requireAdminApi())) return unauthorized()
  const { id } = await ctx.params
  if (!isUuid(id) || !(await deleteSupporter(id))) return notFound('Supporter')
  revalidateBountyPages()
  return NextResponse.json({ ok: true })
}

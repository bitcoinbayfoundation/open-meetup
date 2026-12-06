import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/require-admin'
import { getBountyById } from '@/lib/portal/bounties'
import { isUuid } from '@/lib/bounty-api'
import BountyEditor from '../../bounty-editor'
import { requirePortal } from '@/lib/portal/enabled'

export default async function EditBountyPage(ctx: { params: Promise<{ id: string }> }) {
  requirePortal()
  await requireAdmin()
  const { id } = await ctx.params
  if (!isUuid(id)) notFound()
  const bounty = await getBountyById(id)
  if (!bounty) notFound()
  return <BountyEditor bounty={bounty} />
}

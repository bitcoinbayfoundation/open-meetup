import { requireAdmin } from '@/lib/require-admin'
import BountyEditor from '../bounty-editor'
import { requirePortal } from '@/lib/portal/enabled'

export default async function NewBountyPage() {
  requirePortal()
  await requireAdmin()
  return <BountyEditor />
}

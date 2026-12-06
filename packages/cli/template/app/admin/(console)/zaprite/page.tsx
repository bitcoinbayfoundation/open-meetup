import { IntegrationMissingPage, ZAPRITE } from '@/components/admin/integration-notice'
import { requireAdmin } from '@/lib/require-admin'
import { isZapriteConfigured } from '@/lib/zaprite'
import ZapriteAdmin from './zaprite-admin'

export default async function ZapriteAdminPage() {
  await requireAdmin()
  if (!isZapriteConfigured) return <IntegrationMissingPage title="zaprite" integration={ZAPRITE} />
  return <ZapriteAdmin />
}

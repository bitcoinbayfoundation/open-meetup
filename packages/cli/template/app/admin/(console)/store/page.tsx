import { IntegrationNotice, ZAPRITE } from '@/components/admin/integration-notice'
import { requireAdmin } from '@/lib/require-admin'
import { getAllProducts } from '@/lib/products'
import { isZapriteConfigured } from '@/lib/zaprite'
import AdminProductList from './product-list'

export default async function AdminStorePage() {
  await requireAdmin()
  const products = await getAllProducts()
  const notice = isZapriteConfigured ? null : (
    <IntegrationNotice integration={ZAPRITE}>
      <p className="mb-3 text-[0.75rem] text-t-surface/60">
        You can still add products. The public store opens once checkout is set up.
      </p>
    </IntegrationNotice>
  )
  return <AdminProductList products={products} notice={notice} />
}

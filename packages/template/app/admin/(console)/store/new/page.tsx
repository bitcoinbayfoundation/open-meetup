import { requireAdmin } from '@/lib/require-admin'
import ProductEditor from '../editor'

export default async function NewProductPage() {
  await requireAdmin()
  return <ProductEditor />
}

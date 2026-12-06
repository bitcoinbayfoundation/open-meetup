import { requireAdmin } from '@/lib/require-admin'
import { getAllOrders } from '@/lib/orders'
import AdminOrderList from './order-list'

export default async function AdminOrdersPage() {
  await requireAdmin()
  const { items, total } = await getAllOrders()
  return <AdminOrderList orders={items} total={total} />
}

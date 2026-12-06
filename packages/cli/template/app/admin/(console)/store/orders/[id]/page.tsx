import { requireAdmin } from '@/lib/require-admin'
import { getOrderById } from '@/lib/orders'
import { notFound } from 'next/navigation'
import OrderDetail from './order-detail'

export default async function OrderDetailPage(ctx: { params: Promise<{ id: string }> }) {
  await requireAdmin()

  const { id } = await ctx.params
  const order = await getOrderById(id)
  if (!order) notFound()

  return <OrderDetail order={order} />
}

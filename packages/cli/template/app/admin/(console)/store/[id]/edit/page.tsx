import { requireAdmin } from '@/lib/require-admin'
import { getProductById } from '@/lib/products'
import { notFound } from 'next/navigation'
import ProductEditor from '../../editor'

export default async function EditProductPage(ctx: { params: Promise<{ id: string }> }) {
  await requireAdmin()

  const { id } = await ctx.params
  const product = await getProductById(id)
  if (!product) notFound()

  return <ProductEditor product={product} />
}

import { notFound } from 'next/navigation'
import { isStoreEnabled } from '@/lib/products'

export default function AdminStoreLayout({ children }: { children: React.ReactNode }) {
  if (!isStoreEnabled) notFound()
  return children
}

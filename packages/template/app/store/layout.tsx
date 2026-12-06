import { notFound } from 'next/navigation'
import { isStoreOpen } from '@/lib/products'

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  if (!isStoreOpen) notFound()
  return children
}

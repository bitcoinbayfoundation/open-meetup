import { genMetadata } from '@/lib/og'
import config from '@/site.config'

export const metadata = genMetadata({
  path: '/store/thank-you',
  title: `Order Confirmed — ${config.org.name}`,
  description: `Thanks for supporting ${config.org.name}.`,
  noIndex: true,
})

export default function StoreThankYouLayout({ children }: { children: React.ReactNode }) {
  return children
}

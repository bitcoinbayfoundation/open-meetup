import type { Metadata } from 'next'
import EmailsNav from './emails-nav'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function EmailsLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex-1 bg-t-dark">
      <EmailsNav />
      <div className="pt-8">{children}</div>
    </main>
  )
}

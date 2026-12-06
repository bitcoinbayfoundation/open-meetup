'use client'

import { usePathname, useRouter } from 'next/navigation'

const templates = [
  { name: '', label: 'All Templates' },
  { name: 'welcome', label: 'Welcome' },
  { name: 'contact-receipt', label: 'Contact Receipt' },
  { name: 'new-post', label: 'New Post' },
  { name: 'new-event', label: 'New Event' },
  { name: 'newsletter', label: 'Newsletter' },
]

export default function EmailsNav() {
  const pathname = usePathname()
  const router = useRouter()

  const current =
    templates.find((t) => t.name !== '' && pathname === `/admin/emails/${t.name}`)?.name ?? ''

  return (
    <div className="sticky top-(--header-height) z-20 border-b border-t-surface/10 bg-t-dark/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[800px] items-center gap-3 px-4 py-2.5">
        <span className="font-mono text-xs text-t-accent">emails/</span>
        <select
          value={current}
          onChange={(e) => {
            const val = e.target.value
            router.push(val !== '' ? `/admin/emails/${val}` : '/admin/emails')
          }}
          className="cursor-pointer appearance-none border border-t-surface/15 bg-t-surface/5 px-3 py-1.5 font-mono text-xs text-t-surface focus:border-t-accent focus:outline-none"
        >
          {templates.map((t) => (
            <option key={t.name} value={t.name}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { track } from '@vercel/analytics'
import { hasText } from '@/lib/text'

/**
 * Prints the missing path in the 404 prompt and records it, so broken links
 * show up as `not_found` events instead of only as page views.
 */
export default function NotFoundPath() {
  const path = usePathname()

  useEffect(() => {
    if (navigator.webdriver) return
    track('not_found', {
      path: path.slice(0, 255),
      referrer: hasText(document.referrer) ? new URL(document.referrer).hostname : 'direct',
    })
  }, [path])

  return <span className="break-all text-t-surface/70">{path}</span>
}

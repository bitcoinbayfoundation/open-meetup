'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { track } from '@vercel/analytics'
import { hasText } from '@/lib/text'

/**
 * Route-level error boundary. Server errors are already logged by
 * instrumentation.ts with the same digest shown here; errors thrown in the
 * browser are only visible through the `error_boundary` event.
 */
export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    if (navigator.webdriver) return
    track('error_boundary', {
      path: window.location.pathname,
      digest: error.digest ?? 'client',
      message: error.message.slice(0, 200),
    })
  }, [error])

  return (
    <main className="grain min-h-screen bg-t-dark text-t-surface">
      <section className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44">
        <div className="mb-2 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">bitcoin-cli verifychain</span>
        </div>
        <p className="mb-10 font-mono text-[0.65rem] text-t-accent-alt">
          error: this page failed validation
          {hasText(error.digest) && (
            <span className="text-t-surface/40"> · ref {error.digest}</span>
          )}
        </p>

        <h1 className="font-mono text-[clamp(3rem,10vw,8rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          reorg<span className="glow text-t-accent">.</span>
        </h1>

        <p className="mt-8 max-w-xl text-lg leading-relaxed text-t-surface/60">
          Something broke on our side. It&apos;s been logged. Try again, or head back to a block we
          know is good.
        </p>

        <div className="mt-10 flex flex-wrap gap-4">
          <button
            type="button"
            onClick={() => unstable_retry()}
            className="bg-t-accent px-8 py-3.5 font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            retry →
          </button>
          <Link
            href="/"
            className="border border-t-surface/30 px-8 py-3.5 font-mono text-[0.75rem] tracking-[0.06em] text-t-surface/70 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
          >
            cd ~
          </Link>
        </div>
      </section>
    </main>
  )
}

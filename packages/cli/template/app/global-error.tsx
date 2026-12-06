'use client'

import Link from 'next/link'
import './globals.css'
import { hasText } from '@/lib/text'
import config from '@/site.config'

/**
 * Last-resort boundary for errors in the root layout itself. It replaces the
 * whole document, so it can't rely on the nav, footer or fonts.
 */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-t-dark font-mono text-t-surface antialiased">
        <title>{`${config.org.name} — offline`}</title>
        <main className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12">
          <p className="mb-10 text-[0.65rem] text-t-accent-alt">
            fatal: node halted
            {hasText(error.digest) && (
              <span className="text-t-surface/40"> · ref {error.digest}</span>
            )}
          </p>
          <h1 className="text-[clamp(3rem,10vw,8rem)] leading-[0.88] font-bold tracking-[-0.03em] lowercase">
            halted<span className="text-t-accent">.</span>
          </h1>
          <p className="mt-8 max-w-xl leading-relaxed text-t-surface/60">
            The site hit an error it couldn&apos;t recover from. It&apos;s been logged.
          </p>
          <div className="mt-10 flex flex-wrap gap-4 text-[0.75rem] lowercase">
            <button
              type="button"
              onClick={() => unstable_retry()}
              className="bg-t-accent px-8 py-3.5 text-t-surface hover:bg-t-surface hover:text-t-dark"
            >
              restart →
            </button>
            <Link
              href="/"
              className="border border-t-surface/30 px-8 py-3.5 hover:border-t-accent hover:text-t-accent"
            >
              cd ~
            </Link>
          </div>
        </main>
      </body>
    </html>
  )
}

import type { ReactNode } from 'react'
import Link from 'next/link'

export interface Integration {
  /** What the operator knows it as, e.g. 'Resend'. */
  name: string
  /** What turns it on: env vars or site.config fields. */
  needs: string[]
  /** The /docs tab that walks through setting it up. */
  docsTab: string
}

export const RESEND: Integration = {
  name: 'Resend',
  needs: ['RESEND_API_KEY'],
  docsTab: 'resend',
}

export const MEETUP: Integration = {
  name: 'Meetup',
  needs: [
    'meetup.groupSlug in site.config.ts',
    'MEETUP_CLIENT_ID',
    'MEETUP_CLIENT_SECRET',
    'MEETUP_OAUTH_REFRESH_TOKEN',
  ],
  docsTab: 'meetup',
}

export const BLOB: Integration = {
  name: 'Vercel Blob',
  needs: ['BLOB_READ_WRITE_TOKEN'],
  docsTab: 'vercel',
}

export const ZAPRITE: Integration = {
  name: 'Zaprite',
  needs: ['ZAPRITE_API_KEY'],
  docsTab: 'zaprite',
}

/** Says which integration a page is missing, what turns it on, and where the setup guide is. */
export function IntegrationNotice({
  integration,
  children,
}: {
  integration: Integration
  /** What still works without it, or a shortcut to setting it up. */
  children?: ReactNode
}) {
  return (
    <div className="mb-8 border border-t-warm/30 bg-t-warm/5 p-5 font-mono">
      <p className="mb-2 text-sm text-t-warm">{integration.name} isn&apos;t set up.</p>
      <p className="mb-3 text-[0.75rem] text-t-surface/60">
        Set {integration.needs.join(', ')} to turn it on.
      </p>
      {children}
      <Link
        href={`/docs?tab=${integration.docsTab}`}
        className="text-[0.7rem] text-t-accent lowercase hover:underline"
      >
        setup guide →
      </Link>
    </div>
  )
}

/** A whole admin page that can't work without the integration. */
export function IntegrationMissingPage({
  title,
  integration,
  children,
}: {
  title: string
  integration: Integration
  children?: ReactNode
}) {
  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <h1 className="mb-10 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          {title}
          <span className="glow text-t-accent">.</span>
        </h1>
        <IntegrationNotice integration={integration}>{children}</IntegrationNotice>
      </div>
    </main>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { listOwnClaims } from '@/lib/portal/claims'
import { getClaimant } from '@/lib/portal/nostr-session'
import { shortId } from '@/lib/portal/explorer'
import { shortNpub } from '@/lib/portal/npub'
import { CLAIM_STATUS_LABELS } from '@/lib/portal/config'
import { Box, ExplorerBody, TitleRow, dateLabel } from '@/components/portal/explorer-ui'
import { SignInButton, SignOutButton } from '@/components/portal/nostr-sign-in'
import { requirePortal } from '@/lib/portal/enabled'
import config from '@/site.config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: `Your claims | ${config.org.name}`,
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

/** Every claim the signed-in pubkey filed. */
export default async function MyClaimsPage() {
  requirePortal()
  const claimant = await getClaimant()
  if (!claimant) {
    return (
      <ExplorerBody>
        <TitleRow title="your claims" />
        <Box className="py-5">
          <SignInButton intro="Sign in with nostr to see your claims." />
        </Box>
      </ExplorerBody>
    )
  }

  const claims = await listOwnClaims(claimant.pubkey)
  return (
    <ExplorerBody>
      <TitleRow
        title="your claims"
        badge={
          <span className="flex items-center gap-3 font-mono text-[0.72rem] text-t-surface/55">
            {shortNpub(claimant.pubkey)}
            <SignOutButton />
          </span>
        }
      />
      <Box>
        {claims.length === 0 ? (
          <p className="py-5 font-mono text-sm text-t-surface/70">
            No claims yet.{' '}
            <Link href="/get-involved" className="text-t-highlight hover:text-t-surface">
              Pick a bounty →
            </Link>
          </p>
        ) : (
          <ul>
            {claims.map((c, i) => (
              <li key={c.id} className={i > 0 ? 'border-t border-t-surface/10' : ''}>
                <Link
                  href={`/claims/${c.id}`}
                  className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3 font-mono text-[0.82rem] hover:text-t-accent"
                >
                  <span className="text-t-surface">{c.bounty_title}</span>
                  <span className="text-right text-t-surface/70">
                    {CLAIM_STATUS_LABELS[c.status].toLowerCase()}
                  </span>
                  <span className="text-[0.72rem] text-t-highlight">{shortId(c.id)}</span>
                  <span className="text-right text-[0.72rem] text-t-surface/50">
                    {dateLabel(c.created_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Box>
    </ExplorerBody>
  )
}

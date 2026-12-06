import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { getExplorer } from '@/lib/portal/explorer'
import { isZapriteConfigured } from '@/lib/zaprite'
import { FundBountyForm } from '@/components/portal/fund-bounty-form'
import { ProgramPage } from '@/components/portal/program-ui'
import { requirePortal } from '@/lib/portal/enabled'

export const revalidate = 30

export const metadata = genMetadata({
  title: `Fund a Bounty | ${config.org.name}`,
  description: `Fund an open ${config.org.shortName} bounty, or name your own. Your name goes on the flow of every payout it funds.`,
  path: '/get-involved/fund',
})

/** ?bounty=<slug> picks that bounty: a bounty page's "Fund this bounty" lands here. */
export default async function FundPage({
  searchParams,
}: {
  searchParams: Promise<{ bounty?: string }>
}) {
  requirePortal()
  const [{ bounty }, explorer] = await Promise.all([searchParams, getExplorer()])
  const open = explorer.pending
    .filter((b) => b.kind === 'open')
    .map((b) => ({ slug: b.slug, title: b.title }))
  return (
    <ProgramPage title="fund a bounty" aside="back the work, or name your own">
      {isZapriteConfigured ? (
        <FundBountyForm bounties={open} initialSlug={bounty} />
      ) : (
        <p className="max-w-[640px] font-sans text-[1.02rem] leading-relaxed text-t-surface/75">
          Funding a bounty online isn&apos;t set up yet. To back one, email{' '}
          <a
            href={`mailto:${config.contact.email}`}
            className="text-t-highlight underline underline-offset-4 hover:text-t-accent"
          >
            {config.contact.email}
          </a>
          .
        </p>
      )}
    </ProgramPage>
  )
}

import Link from 'next/link'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { requirePortal } from '@/lib/portal/enabled'
import { VOLUNTEER_INTRO } from '@/lib/portal/volunteer-form'
import { PageHeader, PortalPage } from '@/components/portal/ui'
import VolunteerForm from './volunteer-form'

export const metadata = genMetadata({
  path: '/volunteer',
  title: `Volunteer with ${config.org.name}`,
  description: `Help ${config.org.name} grow Bitcoin education and adoption in ${config.location.areaDescription}. Pick an area, from meetups and merchant onboarding to schools and local officials, and a lead will reach out.`,
})

export default function VolunteerPage() {
  requirePortal()
  return (
    <PortalPage narrow>
      <PageHeader script="volunteer" title="volunteer">
        {VOLUNTEER_INTRO.map((p) => (
          <p key={p} className="mb-4">
            {p}
          </p>
        ))}
        <p className="font-mono text-[0.75rem] text-t-surface/55">
          Want paid work right now? Pick a bounty on the{' '}
          <Link href="/bounties" className="text-t-accent transition-colors hover:text-t-surface">
            bounty board
          </Link>
          .
        </p>
      </PageHeader>
      <VolunteerForm />
    </PortalPage>
  )
}

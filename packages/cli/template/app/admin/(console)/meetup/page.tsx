import Link from 'next/link'
import { IntegrationMissingPage, MEETUP } from '@/components/admin/integration-notice'
import { isMeetupConfigured } from '@/lib/meetup'
import { requireAdmin } from '@/lib/require-admin'
import config from '@/site.config'
import MeetupDebug from './meetup-debug'

export default async function MeetupAdminPage() {
  await requireAdmin()
  const groupSlug = config.meetup?.groupSlug
  if (!isMeetupConfigured || groupSlug === undefined) {
    return (
      <IntegrationMissingPage title="meetup" integration={MEETUP}>
        <p className="mb-3 text-[0.75rem] text-t-surface/60">
          Have a client ID and secret?{' '}
          <Link href="/admin/meetup/auth" className="text-t-accent hover:underline">
            Get the refresh token
          </Link>
          .
        </p>
      </IntegrationMissingPage>
    )
  }
  return <MeetupDebug groupSlug={groupSlug} />
}

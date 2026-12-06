import { getBaseUrl } from '@/lib/get-host'
import { requireAdmin } from '@/lib/require-admin'
import { hasText } from '@/lib/text'
import MeetupAuthClient from './meetup-auth-client'

export default async function MeetupAuthPage({ searchParams }: PageProps<'/admin/meetup/auth'>) {
  await requireAdmin()
  const { code } = await searchParams

  const clientId = process.env.MEETUP_CLIENT_ID ?? ''
  return (
    <MeetupAuthClient
      clientId={clientId}
      hasClientId={hasText(clientId)}
      hasClientSecret={hasText(process.env.MEETUP_CLIENT_SECRET)}
      redirectUri={`${getBaseUrl()}/admin/meetup/auth`}
      // Meetup sends the admin back here with ?code= after they authorize
      initialCode={typeof code === 'string' ? code : ''}
    />
  )
}

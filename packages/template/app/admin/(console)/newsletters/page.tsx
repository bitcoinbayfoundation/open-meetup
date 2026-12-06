import { IntegrationNotice, RESEND } from '@/components/admin/integration-notice'
import { getAllNewsletters } from '@/lib/newsletters'
import { requireAdmin } from '@/lib/require-admin'
import { isResendConfigured } from '@/lib/resend'
import NewslettersPage from './newsletters-page'

export default async function AdminNewslettersRoute() {
  await requireAdmin()
  const newsletters = await getAllNewsletters()
  const notice = isResendConfigured ? null : (
    <IntegrationNotice integration={RESEND}>
      <p className="mb-3 text-[0.75rem] text-t-surface/60">
        You can still write drafts. Sending and the subscriber list need Resend.
      </p>
    </IntegrationNotice>
  )
  return <NewslettersPage newsletters={newsletters} notice={notice} />
}

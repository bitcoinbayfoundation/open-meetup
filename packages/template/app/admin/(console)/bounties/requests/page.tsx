import { requireAdmin } from '@/lib/require-admin'
import { getMeetupRequestTally, listMeetupRequests } from '@/lib/portal/meetup-requests'
import { formatDate, iso, PageShell, SectionHeading } from '../ui'
import { hasText } from '@/lib/text'
import RequestList from './request-list'
import { requirePortal } from '@/lib/portal/enabled'

export default async function AdminMeetupRequestsPage() {
  requirePortal()
  await requireAdmin()
  const [tally, requests] = await Promise.all([getMeetupRequestTally(), listMeetupRequests()])

  return (
    <PageShell prompt="tail ./meetup-requests" title="requests" section="requests">
      <section className="mb-14">
        <SectionHeading aside="new requests only">tally by topic</SectionHeading>
        {tally.length === 0 ? (
          <p className="font-mono text-[0.7rem] text-t-surface/45">no open requests.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tally.map((t) => (
              <div key={t.topic} className="border border-t-surface/20 p-4">
                <p className="font-mono text-2xl font-bold text-t-accent">{t.open}</p>
                <p className="font-mono text-[0.78rem] text-t-surface/90">{t.topic}</p>
                <p className="font-mono text-[0.6rem] text-t-surface/45">
                  {t.with_email} left an email
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeading aside={`${requests.length} total`}>all requests</SectionHeading>
        <RequestList
          requests={requests.map((r) => ({
            id: r.id,
            topic:
              r.topic === 'Something else' && hasText(r.topic_other)
                ? `${r.topic}: ${r.topic_other}`
                : r.topic,
            location: r.location,
            email: r.email,
            status: r.status,
            date: formatDate(iso(r.created_at)),
          }))}
        />
      </section>
    </PageShell>
  )
}

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/require-admin'
import { isUuid } from '@/lib/bounty-api'
import { formatSiteDateTime } from '@/lib/datetime'
import { hasText } from '@/lib/text'
import { ALL_PAGES, displayAnswer } from '@/lib/portal/volunteer-form'
import { countSignupsByEmail, getVolunteer } from '@/lib/portal/volunteers'
import VolunteerActions from './volunteer-actions'
import { requirePortal } from '@/lib/portal/enabled'

export default async function AdminVolunteerPage(props: { params: Promise<{ id: string }> }) {
  requirePortal()
  await requireAdmin()
  const { id } = await props.params
  if (!isUuid(id)) notFound()
  const v = await getVolunteer(id)
  if (!v) notFound()
  const signups = await countSignupsByEmail(v.email)

  const sections = ALL_PAGES.map((page) => ({
    page,
    rows: page.questions
      .map((q) => ({ q, value: displayAnswer(q, v.answers) }))
      .filter((r) => r.value !== ''),
  })).filter((s) => s.rows.length > 0)

  return (
    <main className="scanlines flex-1 bg-t-dark text-t-surface">
      <div className="mx-auto max-w-[1000px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <Link href="/admin/volunteers" className="text-t-surface/70 hover:text-t-accent">
            cat ./volunteers/{v.name.toLowerCase().replace(/\s+/g, '-')}
          </Link>
        </div>
        <h1 className="mb-3 font-mono text-[clamp(2rem,5vw,3.25rem)] leading-[0.95] font-bold tracking-[-0.03em] text-t-surface">
          {v.name}
          <span className="glow text-t-accent">.</span>
        </h1>
        <p className="mb-2 font-mono text-[0.72rem] text-t-surface/60">
          <a href={`mailto:${v.email}`} className="text-t-accent hover:underline">
            {v.email}
          </a>
          {hasText(v.phone) && <> · {v.phone}</>} · signed up {formatSiteDateTime(v.created_at)}
          {!v.newsletter && <> · no newsletter</>}
        </p>
        {signups > 1 && (
          <p className="mb-2 font-mono text-[0.7rem] text-t-warm">
            {signups} signups from this email. Check the list for the others.
          </p>
        )}

        <VolunteerActions id={v.id} status={v.status} notes={v.staff_notes ?? ''} />

        <div className="flex flex-col gap-10">
          {sections.map(({ page, rows }) => (
            <section key={page.id}>
              <h2 className="mb-4 border-b border-t-surface/15 pb-2 font-mono text-sm font-semibold tracking-widest text-t-accent uppercase">
                {page.title}
              </h2>
              <dl className="flex flex-col gap-4">
                {rows.map(({ q, value }) => (
                  <div
                    key={q.id}
                    className="grid gap-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6"
                  >
                    <dt className="font-mono text-[0.7rem] text-t-surface/55">{q.title}</dt>
                    <dd className="text-sm break-words whitespace-pre-wrap text-t-surface/90">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </main>
  )
}

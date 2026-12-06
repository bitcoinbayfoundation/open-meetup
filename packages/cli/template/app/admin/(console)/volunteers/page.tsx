import Link from 'next/link'
import { requireAdmin } from '@/lib/require-admin'
import { formatSiteDateTime } from '@/lib/datetime'
import { hasText } from '@/lib/text'
import { AREAS } from '@/lib/portal/volunteer-form'
import { listVolunteers, VOLUNTEER_STATUSES, type VolunteerRow } from '@/lib/portal/volunteers'
import { requirePortal } from '@/lib/portal/enabled'

export default async function AdminVolunteersPage(props: {
  searchParams: Promise<{ status?: string; area?: string }>
}) {
  requirePortal()
  await requireAdmin()
  const { status, area } = await props.searchParams
  const all = await listVolunteers()
  const shown = all.filter(
    (v) =>
      (!hasText(status) || v.status === status) &&
      (!hasText(area) || v.main_area === area || v.other_areas.includes(area)),
  )
  const byArea = AREAS.map((a) => ({
    area: a,
    count: all.filter((v) => v.main_area === a && v.status !== 'archived').length,
  }))

  const href = (next: { status?: string; area?: string }) => {
    const params = new URLSearchParams()
    const s = 'status' in next ? next.status : status
    const a = 'area' in next ? next.area : area
    if (hasText(s)) params.set('status', s)
    if (hasText(a)) params.set('area', a)
    const q = params.toString()
    return `/admin/volunteers${q !== '' ? `?${q}` : ''}`
  }

  return (
    <main className="scanlines flex-1 bg-t-dark text-t-surface">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">ls ./volunteers</span>
        </div>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            volunteers<span className="glow text-t-accent">.</span>
          </h1>
          <a
            href="/api/admin/volunteers/export"
            download
            className="border border-t-surface/25 px-4 py-2 font-mono text-[0.72rem] text-t-surface/75 lowercase transition-colors hover:border-t-accent/50 hover:text-t-accent"
          >
            export csv
          </a>
        </div>
        <p className="mb-10 max-w-2xl font-mono text-[0.68rem] text-t-surface/55">
          signups from{' '}
          <Link href="/volunteer" className="text-t-accent transition-colors hover:text-t-surface">
            /volunteer
          </Link>
          . reach out, then mark them contacted. node lead interest is flagged.
        </p>

        <div className="mb-8 grid grid-cols-2 gap-px border border-t-surface/10 bg-t-surface/10 sm:grid-cols-4">
          {byArea.map(({ area: a, count }) => (
            <Link
              key={a}
              href={href({ area: area === a ? undefined : a })}
              className={`bg-t-dark p-4 transition-colors hover:bg-t-dark-alt ${area === a ? 'outline outline-t-accent' : ''}`}
            >
              <div className="font-mono text-2xl font-bold text-t-surface">{count}</div>
              <div className="font-mono text-[0.65rem] text-t-surface/55 lowercase">{a}</div>
            </Link>
          ))}
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {[undefined, ...VOLUNTEER_STATUSES].map((s) => (
            <Link
              key={s ?? 'all'}
              href={href({ status: s })}
              className={`border px-3 py-1 font-mono text-[0.68rem] lowercase transition-colors ${
                status === s
                  ? 'border-t-accent text-t-accent'
                  : 'border-t-surface/20 text-t-surface/60 hover:text-t-surface'
              }`}
            >
              {s ?? 'all'} (
              {s !== undefined ? all.filter((v) => v.status === s).length : all.length})
            </Link>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="font-mono text-sm text-t-surface/50">no volunteers here yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {shown.map((v) => (
              <VolunteerItem key={v.id} v={v} />
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}

function VolunteerItem({ v }: { v: VolunteerRow }) {
  const lead = v.node_lead === 'Yes' || v.node_lead === 'Maybe, tell me more'
  return (
    <li>
      <Link
        href={`/admin/volunteers/${v.id}`}
        className="flex flex-wrap items-center gap-x-6 gap-y-2 border border-t-surface/20 p-4 transition-colors hover:border-t-accent/40"
      >
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-3">
            <span className="font-mono font-bold text-t-surface">{v.name}</span>
            <span className="border border-t-surface/30 px-2 py-0.5 font-mono text-[0.6rem] text-t-surface/60 lowercase">
              {v.status}
            </span>
            {lead && (
              <span className="border border-t-accent/50 px-2 py-0.5 font-mono text-[0.6rem] text-t-accent lowercase">
                node lead: {v.node_lead === 'Yes' ? 'yes' : 'maybe'}
              </span>
            )}
          </div>
          <p className="truncate font-mono text-[0.68rem] text-t-surface/55">
            {v.main_area}
            {v.other_areas.length > 0 && ` · also ${v.other_areas.join(', ')}`}
          </p>
        </div>
        <div className="shrink-0 text-right font-mono text-[0.65rem] text-t-surface/45">
          <div>{v.email}</div>
          <div>{formatSiteDateTime(v.created_at)}</div>
        </div>
      </Link>
    </li>
  )
}

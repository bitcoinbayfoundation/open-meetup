import { requireAdminApi } from '@/lib/require-admin'
import { log } from '@/lib/logger'
import { ALL_PAGES, displayAnswer } from '@/lib/portal/volunteer-form'
import { listVolunteers } from '@/lib/portal/volunteers'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/admin/volunteers/export')

function csvCell(value: string): string {
  // Leading = + - @ would run as a formula in a spreadsheet
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Admin: every volunteer signup as CSV, one column per question. */
export async function GET() {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return new Response('Unauthorized', { status: 401 })

  const volunteers = await listVolunteers()
  const questions = ALL_PAGES.flatMap((p) => p.questions)
  const header = ['signed_up', 'status', 'staff_notes', ...questions.map((q) => q.title)]
  const rows = volunteers.map((v) => [
    new Date(v.created_at).toISOString(),
    v.status,
    v.staff_notes ?? '',
    ...questions.map((q) => displayAnswer(q, v.answers)),
  ])

  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')
  logger.info('volunteers exported', { userId: session.user.id, count: volunteers.length })
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="volunteers-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}

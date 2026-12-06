import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { log } from '@/lib/logger'
import { isUuid, readJsonObject } from '@/lib/bounty-api'
import { updateVolunteer, VOLUNTEER_STATUSES, type VolunteerStatus } from '@/lib/portal/volunteers'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/admin/volunteers/[id]')

function isVolunteerStatus(value: unknown): value is VolunteerStatus {
  return VOLUNTEER_STATUSES.some((s) => s === value)
}

/** Admin: set a volunteer's status or staff notes. */
export async function PATCH(request: Request, ctx: RouteContext<'/api/admin/volunteers/[id]'>) {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await ctx.params
  if (!isUuid(id)) return NextResponse.json({ error: 'Volunteer not found' }, { status: 404 })
  const body = (await readJsonObject(request)) ?? {}

  const fields: { status?: VolunteerStatus; staff_notes?: string | null } = {}
  if (body.status !== undefined) {
    if (!isVolunteerStatus(body.status)) {
      return NextResponse.json(
        { error: `status must be one of: ${VOLUNTEER_STATUSES.join(', ')}` },
        { status: 400 },
      )
    }
    fields.status = body.status
  }
  if (body.staff_notes !== undefined) {
    if (typeof body.staff_notes !== 'string') {
      return NextResponse.json({ error: 'staff_notes must be text' }, { status: 400 })
    }
    const notes = body.staff_notes.trim().slice(0, 4000)
    fields.staff_notes = notes === '' ? null : notes
  }

  const updated = await updateVolunteer(id, fields)
  if (!updated) return NextResponse.json({ error: 'Volunteer not found' }, { status: 404 })
  logger.info('volunteer updated', { id, userId: session.user.id, status: fields.status })
  return NextResponse.json({ id: updated.id, status: updated.status })
}

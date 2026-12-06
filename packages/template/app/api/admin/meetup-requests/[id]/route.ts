import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminApi } from '@/lib/require-admin'
import { badRequest, isUuid, notFound, readJsonObject, unauthorized } from '@/lib/bounty-api'
import { setMeetupRequestStatus, type MeetupRequest } from '@/lib/portal/meetup-requests'
import { requirePortal } from '@/lib/portal/enabled'

const Status = z.enum(['new', 'scheduled', 'dismissed'] satisfies MeetupRequest['status'][])

/** Body: { status: "new" | "scheduled" | "dismissed" }. */
export async function PATCH(
  request: Request,
  ctx: RouteContext<'/api/admin/meetup-requests/[id]'>,
) {
  requirePortal()
  if (!(await requireAdminApi())) return unauthorized()

  const { id } = await ctx.params
  if (!isUuid(id)) return notFound('Request')
  const body = await readJsonObject(request)
  const parsed = Status.safeParse(body?.status)
  if (!parsed.success) return badRequest('status must be new, scheduled, or dismissed')
  const status = parsed.data
  if (!(await setMeetupRequestStatus(id, status))) return notFound('Request')
  return NextResponse.json({ ok: true, status })
}

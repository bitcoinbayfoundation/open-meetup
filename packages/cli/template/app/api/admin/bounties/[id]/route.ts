import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { badRequest, isUuid, notFound, readJsonObject, unauthorized } from '@/lib/bounty-api'
import { deleteBounty, parseBountyInput, updateBounty } from '@/lib/portal/bounties'
import { log } from '@/lib/logger'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/admin/bounties/[id]')

export async function PATCH(request: Request, ctx: RouteContext<'/api/admin/bounties/[id]'>) {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return unauthorized()

  const { id } = await ctx.params
  if (!isUuid(id)) return notFound('Bounty')
  const body = await readJsonObject(request)
  if (!body) return badRequest('Send a JSON object.')
  const { fields, errors } = parseBountyInput(body, true)
  if (errors.length > 0) return badRequest(errors.join('; '))

  const bounty = await updateBounty(id, fields)
  if (!bounty) return notFound('Bounty')
  logger.info('bounty updated', { id, userId: session.user.id })
  return NextResponse.json(bounty)
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/admin/bounties/[id]'>) {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return unauthorized()

  const { id } = await ctx.params
  if (!isUuid(id)) return notFound('Bounty')
  const result = await deleteBounty(id)
  if (result === 'not_found') return notFound('Bounty')
  if (result === 'has_claims') {
    return NextResponse.json(
      {
        error: 'This bounty has claims, so it cannot be deleted. Set its status to closed instead.',
        code: 'has_claims',
      },
      { status: 409 },
    )
  }
  logger.info('bounty deleted', { id, userId: session.user.id })
  return NextResponse.json({ ok: true })
}

import { NextResponse } from 'next/server'
import { requireApiKey } from '@/lib/require-api-key'
import { badRequest, isUuid, notFound, readJsonObject } from '@/lib/bounty-api'
import { getAllBounties, parseBountyInput, updateBounty } from '@/lib/portal/bounties'
import { log } from '@/lib/logger'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/agent/bounties/[id]')

export async function GET(request: Request, ctx: RouteContext<'/api/agent/bounties/[id]'>) {
  requirePortal()
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await ctx.params
  if (!isUuid(id)) return notFound('Bounty')
  const bounty = (await getAllBounties()).find((b) => b.id === id)
  return bounty ? NextResponse.json(bounty) : notFound('Bounty')
}

/** Update any subset of fields. Set status "closed" to take a bounty off the board. Deleting is admin only. */
export async function PATCH(request: Request, ctx: RouteContext<'/api/agent/bounties/[id]'>) {
  requirePortal()
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await ctx.params
  if (!isUuid(id)) return notFound('Bounty')
  const body = await readJsonObject(request)
  if (!body) return badRequest('Send a JSON object.')
  const { fields, errors } = parseBountyInput(body, true)
  if (errors.length > 0) return badRequest(errors.join('; '))
  if (Object.keys(fields).length === 0) return badRequest('Send at least one field to change.')

  const bounty = await updateBounty(id, fields)
  if (!bounty) return notFound('Bounty')
  logger.info('bounty updated', { id, userId: auth.userId })
  return NextResponse.json(bounty)
}

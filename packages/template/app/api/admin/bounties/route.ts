import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { badRequest, readJsonObject, unauthorized } from '@/lib/bounty-api'
import { createBounty, parseBountyInput } from '@/lib/portal/bounties'
import { log } from '@/lib/logger'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/admin/bounties')

export async function POST(request: Request) {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return unauthorized()

  const body = await readJsonObject(request)
  if (!body) return badRequest('Send a JSON object.')
  const { fields, errors } = parseBountyInput(body, false)
  if (errors.length > 0) return badRequest(errors.join('; '))

  const bounty = await createBounty(fields)
  logger.info('bounty created', { id: bounty.id, userId: session.user.id })
  return NextResponse.json(bounty, { status: 201 })
}

import { NextResponse } from 'next/server'
import { requireApiKey } from '@/lib/require-api-key'
import { badRequest, readJsonObject } from '@/lib/bounty-api'
import { createBounty, getAllBounties, parseBountyInput } from '@/lib/portal/bounties'
import { log } from '@/lib/logger'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/agent/bounties')

/** All bounties, drafts included, with claim counts (taken, claimed, in_review, paid). */
export async function GET(request: Request) {
  requirePortal()
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const bounties = await getAllBounties()
  logger.info('bounties fetched', { count: bounties.length, userId: auth.userId })
  return NextResponse.json(bounties)
}

export async function POST(request: Request) {
  requirePortal()
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const body = await readJsonObject(request)
  if (!body) return badRequest('Send a JSON object.')
  const { fields, errors } = parseBountyInput(body, false)
  if (errors.length > 0) return badRequest(errors.join('; '))

  const bounty = await createBounty(fields)
  logger.info('bounty created', { id: bounty.id, userId: auth.userId })
  return NextResponse.json(bounty, { status: 201 })
}

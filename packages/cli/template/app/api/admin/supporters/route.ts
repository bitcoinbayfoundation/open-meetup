import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { badRequest, readJsonObject, unauthorized } from '@/lib/bounty-api'
import { revalidateBountyPages } from '@/lib/portal/bounties'
import { createSupporter } from '@/lib/portal/ledger'
import { requirePortal } from '@/lib/portal/enabled'

/** Body: { display_name, monthly_usd }. Opt-in only: add a donor only when they asked to be listed. */
export async function POST(request: Request) {
  requirePortal()
  if (!(await requireAdminApi())) return unauthorized()

  const body = await readJsonObject(request)
  if (!body) return badRequest('Send a JSON object.')
  const name = typeof body.display_name === 'string' ? body.display_name.trim() : ''
  if (name === '' || name.length > 60)
    return badRequest('display_name is required (60 characters or fewer)')
  const usd = Number(body.monthly_usd)
  if (!Number.isInteger(usd) || usd <= 0)
    return badRequest('monthly_usd must be a positive whole number')

  const supporter = await createSupporter(name, usd)
  revalidateBountyPages()
  return NextResponse.json(supporter, { status: 201 })
}

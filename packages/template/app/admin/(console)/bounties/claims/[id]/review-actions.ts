'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { z } from 'zod'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'

export type Notice = { kind: 'ok' | 'warn' | 'error'; text: string }

/** What the reviewer can send to POST /api/admin/bounty-claims/[id]. */
export type ActionBody =
  | { action: 'pay'; award_sats: number; destination_rev: number; totp: string; note?: string }
  | { action: 'release'; attempt_id: string; note: string; totp: string }
  | { action: 'request_info' | 'close' | 'note'; note: string }
  | { action: 'start_review' | 'settle' | 'resend' }

const ActionResult = z.object({
  message: z.string().nullish(),
  notified: z.boolean().nullish(),
  claim: z.object({ status: z.string().nullish() }).nullish(),
})
type ActionResult = z.infer<typeof ActionResult>

/** Actions whose success needs no word about the nostr DM. */
const QUIET_ACTIONS = new Set(['note', 'start_review', 'settle'])

async function readResult(res: Response): Promise<ActionResult> {
  const parsed = ActionResult.safeParse(await res.json().catch(() => null))
  return parsed.success ? parsed.data : {}
}

function successNotice(data: ActionResult, action: string, success: string): Notice {
  if (hasText(data.message)) {
    return { kind: data.claim?.status === 'paid' ? 'ok' : 'warn', text: data.message }
  }
  if (QUIET_ACTIONS.has(action)) return { kind: 'ok', text: success }
  if (data.notified === true) {
    return { kind: 'ok', text: `${success} The claimant was DMed on nostr.` }
  }
  return {
    kind: 'warn',
    text: `${success} The nostr DM did not go out (see the timeline). Resend it, or reach the claimant another way.`,
  }
}

/** The calls a reviewer makes on one claim, with the busy flag and the notice they leave behind. */
export function useClaimActions(claimId: string, recipient: string, showOnLedger: boolean) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [onLedger, setOnLedger] = useState(showOnLedger)

  async function act(body: ActionBody, success: string): Promise<boolean> {
    setBusy(true)
    setNotice(null)
    try {
      const res = await fetch(`/api/admin/bounty-claims/${claimId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        setNotice({ kind: 'error', text: await readApiError(res, 'Request failed.') })
        return false
      }
      setNotice(successNotice(await readResult(res), body.action, success))
      router.refresh()
      return true
    } catch {
      setNotice({ kind: 'error', text: 'Network error. Nothing was saved.' })
      return false
    } finally {
      setBusy(false)
    }
  }

  // Reviewers can hide a name; only the claimant can put it on the ledger
  async function hideFromLedger() {
    if (
      !confirm(
        `Show ${recipient} as Anonymous on the public ledger? Only the claimant can undo this.`,
      )
    )
      return
    setBusy(true)
    setNotice(null)
    const res = await fetch(`/api/admin/bounty-claims/${claimId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ show_on_ledger: false }),
    })
    if (res.ok) {
      setOnLedger(false)
      setNotice({ kind: 'ok', text: 'The claimant now shows as Anonymous on the ledger.' })
      router.refresh()
    } else {
      setNotice({ kind: 'error', text: await readApiError(res, 'Request failed.') })
    }
    setBusy(false)
  }

  return { busy, notice, onLedger, act, hideFromLedger }
}

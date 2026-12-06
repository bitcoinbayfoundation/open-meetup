import {
  MAX_AWARD_SATS,
  OPEN_CLAIM_STATUSES,
  PAYABLE,
  formatSats,
  type ClaimStatus,
} from '@/lib/portal/config'
import { hasText } from '@/lib/text'

/** The latest payment attempt on a claim. */
export type Payment = {
  id: string
  state: string
  error: string | null
  ageS: number
  failedBy: string | null
}

export type PanelProps = {
  claimId: string
  status: ClaimStatus
  bountyTitle: string
  bountyAward: number
  awardIsMax: boolean
  defaultSats: number
  recipient: string
  showOnLedger: boolean
  /** where the sats go, as the claimant set it, and its revision */
  destinationLabel: string | null
  destinationRev: number
  /** the latest payment attempt, if any */
  payment: Payment | null
  /** seconds after which a payment the node has no record of may be released */
  absentAfterS: number
}

export type Tab = 'pay' | 'ask' | 'close'

export const codeOk = (v: string) => /^\d{6}$/.test(v.trim())

/** What the reviewer may do with a claim in its current status. */
export function capabilities(p: PanelProps) {
  const isOpen = OPEN_CLAIM_STATUSES.includes(p.status)
  return {
    isOpen,
    canPay: PAYABLE.includes(p.status),
    canClose: isOpen || p.status === 'approved',
    canRelease:
      p.status === 'paying' && p.payment?.state === 'sending' && p.payment.ageS >= p.absentAfterS,
    canStartReview: ['claimed', 'needs_info'].includes(p.status),
    canResend: ['claimed', 'in_review', 'needs_info', 'approved', 'paid', 'closed'].includes(
      p.status,
    ),
  }
}

export function tabsFor(p: PanelProps): { id: Tab; label: string }[] {
  const { canPay, isOpen, canClose } = capabilities(p)
  return [
    ...(canPay
      ? [{ id: 'pay' as const, label: p.status === 'approved' ? 'pay again' : 'pay' }]
      : []),
    ...(isOpen ? [{ id: 'ask' as const, label: 'ask for info' }] : []),
    ...(canClose ? [{ id: 'close' as const, label: 'close' }] : []),
  ]
}

/** Why the amount can't be paid, in the same order the server checks it. */
function satsProblemOf(satsNum: number, p: PanelProps): string | null {
  if (!Number.isInteger(satsNum) || satsNum <= 0) {
    return 'The award must be a positive whole number of sats.'
  }
  if (satsNum > MAX_AWARD_SATS) return `No award can exceed ${formatSats(MAX_AWARD_SATS)} sats.`
  if (p.awardIsMax && satsNum > p.bountyAward) {
    return `The award is capped at ${formatSats(p.bountyAward)} sats.`
  }
  return null
}

/** The amount being typed, and whether it can be paid right now. */
export function payDraft(p: PanelProps, sats: string, totp: string, awardReason: string) {
  const satsNum = Number(sats)
  const satsProblem = satsProblemOf(satsNum, p)
  const satsValid = satsProblem === null
  // A fixed award paid at another amount (anchor merchants) needs a reason
  const offAmount = !p.awardIsMax && satsNum !== p.bountyAward
  const payReady =
    satsValid &&
    hasText(p.destinationLabel) &&
    codeOk(totp) &&
    (!offAmount || awardReason.trim().length > 0)
  return { satsNum, satsProblem, satsValid, offAmount, payReady }
}

export type PayDraft = ReturnType<typeof payDraft>

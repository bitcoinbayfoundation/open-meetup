'use client'

import { useState, type SubmitEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { BountyRow } from '@/lib/portal/bounties'
import { TRACKS } from '@/lib/portal/config'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'
import { dangerButton, ErrorBox, inputClass, labelClass, PageShell, primaryButton } from './ui'

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center transition-colors ${
          checked ? 'bg-t-accent' : 'bg-t-surface/15'
        }`}
      >
        <span
          className={`inline-block size-3.5 transform bg-t-surface transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
      <div>
        <p className="font-mono text-[0.72rem] text-t-surface/80">{label}</p>
        {hasText(hint) && <p className="font-mono text-[0.6rem] text-t-surface/45">{hint}</p>}
      </div>
    </div>
  )
}

type MerchantWindow = 'ever' | 'quarter'

const isMerchantWindow = (v: string): v is MerchantWindow => v === 'ever' || v === 'quarter'

/** The editor's fields, as the inputs hold them (numbers stay strings until the API parses them). */
interface BountyForm {
  title: string
  slug: string
  track: string
  awardSats: string
  awardIsMax: boolean
  description: string
  proof: string
  rules: string
  asksMerchant: boolean
  merchantWindow: MerchantWindow
  asksAmount: boolean
  spots: string
  fundedBy: string
  status: string
  sortOrder: string
}

const EMPTY_FORM: BountyForm = {
  title: '',
  slug: '',
  track: TRACKS[0].id,
  awardSats: '',
  awardIsMax: false,
  description: '',
  proof: '',
  rules: '',
  asksMerchant: false,
  merchantWindow: 'ever',
  asksAmount: false,
  spots: '',
  fundedBy: '',
  status: 'draft',
  sortOrder: '100',
}

function formFromBounty(bounty: BountyRow): BountyForm {
  return {
    title: bounty.title,
    slug: bounty.slug,
    track: bounty.track,
    awardSats: String(bounty.award_sats),
    awardIsMax: bounty.award_is_max,
    description: bounty.description,
    proof: bounty.proof,
    rules: bounty.rules,
    asksMerchant: bounty.asks_merchant,
    merchantWindow: bounty.merchant_window,
    asksAmount: bounty.asks_amount,
    spots: bounty.spots != null ? String(bounty.spots) : '',
    fundedBy: bounty.funded_by ?? '',
    status: bounty.status,
    sortOrder: String(bounty.sort_order),
  }
}

/** The first thing wrong with the form, or null when it can be sent. */
function formProblem(form: BountyForm): string | null {
  if (form.title.trim() === '') return 'Title is required.'
  if (form.awardSats.trim() === '') return 'Award is required.'
  return null
}

function requestBody(form: BountyForm, existing: boolean) {
  const body = {
    title: form.title,
    track: form.track,
    award_sats: form.awardSats,
    award_is_max: form.awardIsMax,
    description: form.description,
    proof: form.proof,
    rules: form.rules,
    asks_merchant: form.asksMerchant,
    merchant_window: form.merchantWindow,
    asks_amount: form.asksAmount,
    spots: form.spots.trim() === '' ? null : form.spots,
    funded_by: form.fundedBy.trim() === '' ? null : form.fundedBy,
    status: form.status,
    sort_order: form.sortOrder,
  }
  // A blank slug on a new bounty is derived from the title
  return existing || form.slug.trim() !== '' ? { ...body, slug: form.slug } : body
}

type SetField = <K extends keyof BountyForm>(key: K, value: BountyForm[K]) => void

function TextArea({
  label,
  value,
  onChange,
  rows,
  maxLength,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  rows: number
  maxLength: number
}) {
  return (
    <label>
      <span className={labelClass}>{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        maxLength={maxLength}
        className={`${inputClass} resize-y`}
      />
    </label>
  )
}

function NumberField({
  label,
  value,
  min,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  min: number
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <label>
      <span className={labelClass}>{label}</span>
      <input
        type="number"
        min={min}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={inputClass}
      />
    </label>
  )
}

function BasicsFields({ form, set }: { form: BountyForm; set: SetField }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <label>
        <span className={labelClass}>track</span>
        <select
          value={form.track}
          onChange={(e) => set('track', e.target.value)}
          className={inputClass}
        >
          {TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={labelClass}>slug (blank: made from the title)</span>
        <input
          type="text"
          value={form.slug}
          onChange={(e) => set('slug', e.target.value)}
          placeholder="onboard-a-merchant"
          className={inputClass}
        />
      </label>
      <NumberField
        label="award, sats"
        value={form.awardSats}
        min={1}
        onChange={(v) => set('awardSats', v)}
        placeholder="50000"
      />
      <NumberField
        label="spots (blank: unlimited)"
        value={form.spots}
        min={1}
        onChange={(v) => set('spots', v)}
      />
    </div>
  )
}

function ClaimFormFields({ form, set }: { form: BountyForm; set: SetField }) {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <Toggle
          checked={form.asksMerchant}
          onChange={(v) => set('asksMerchant', v)}
          label="Claim form asks for a merchant"
          hint="Also blocks a second claim on the same merchant."
        />
        <Toggle
          checked={form.asksAmount}
          onChange={(v) => set('asksAmount', v)}
          label="Claim form asks for an amount"
          hint="For reimbursements."
        />
      </div>

      {form.asksMerchant && (
        <label className="sm:w-1/2">
          <span className={labelClass}>merchant lock</span>
          <select
            value={form.merchantWindow}
            onChange={(e) => {
              if (isMerchantWindow(e.target.value)) set('merchantWindow', e.target.value)
            }}
            className={inputClass}
          >
            <option value="ever">once per merchant, ever</option>
            <option value="quarter">once per merchant per quarter</option>
          </select>
        </label>
      )}
    </>
  )
}

function ListingFields({ form, set }: { form: BountyForm; set: SetField }) {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-3">
        <label>
          <span className={labelClass}>status</span>
          <select
            value={form.status}
            onChange={(e) => set('status', e.target.value)}
            className={inputClass}
          >
            <option value="draft">draft (hidden)</option>
            <option value="open">open</option>
            <option value="closed">closed</option>
          </select>
        </label>
        <label>
          <span className={labelClass}>funded by (optional)</span>
          <input
            type="text"
            value={form.fundedBy}
            onChange={(e) => set('fundedBy', e.target.value)}
            maxLength={80}
            placeholder="patron name"
            className={inputClass}
          />
        </label>
        <NumberField
          label="sort order"
          value={form.sortOrder}
          min={0}
          onChange={(v) => set('sortOrder', v)}
        />
      </div>
      <p className="-mt-3 font-mono text-[0.6rem] text-t-surface/40">
        lower sort numbers show first. drafts stay off the site. closed bounties show as closed.
      </p>
    </>
  )
}

function TextFields({ form, set }: { form: BountyForm; set: SetField }) {
  return (
    <>
      <TextArea
        label="what to do"
        value={form.description}
        onChange={(v) => set('description', v)}
        rows={5}
        maxLength={2000}
      />
      <TextArea
        label="proof we need"
        value={form.proof}
        onChange={(v) => set('proof', v)}
        rows={3}
        maxLength={1000}
      />
      <TextArea
        label="rules"
        value={form.rules}
        onChange={(v) => set('rules', v)}
        rows={3}
        maxLength={1000}
      />
    </>
  )
}

function submitLabel(saving: boolean, existing: boolean): string {
  if (saving) return 'saving...'
  return existing ? 'update bounty' : 'create bounty'
}

export default function BountyEditor({ bounty }: { bounty?: BountyRow }) {
  const router = useRouter()
  const [form, setForm] = useState(() => (bounty ? formFromBounty(bounty) : EMPTY_FORM))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const set: SetField = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  function finish() {
    router.push('/admin/bounties#bounties')
    router.refresh()
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault()
    setError('')
    const problem = formProblem(form)
    if (problem != null) return setError(problem)
    setSaving(true)

    const res = await fetch(bounty ? `/api/admin/bounties/${bounty.id}` : '/api/admin/bounties', {
      method: bounty ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody(form, bounty != null)),
    })
    if (!res.ok) {
      setError(await readApiError(res, 'Failed to save.'))
      setSaving(false)
      return
    }
    finish()
  }

  async function handleDelete() {
    if (!bounty) return
    if (!confirm(`Delete "${bounty.title}"? This cannot be undone.`)) return
    setError('')
    setSaving(true)
    const res = await fetch(`/api/admin/bounties/${bounty.id}`, { method: 'DELETE' })
    if (!res.ok) {
      setError(await readApiError(res, 'Failed to delete.'))
      setSaving(false)
      return
    }
    finish()
  }

  return (
    <PageShell
      prompt={`vim ${bounty ? `${bounty.slug}.bounty` : 'new-bounty'}`}
      title={bounty ? 'edit bounty' : 'new bounty'}
      width="max-w-[900px]"
    >
      {error !== '' && <ErrorBox>{error}</ErrorBox>}

      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-5">
        <input
          type="text"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="bounty title"
          aria-label="Title"
          maxLength={120}
          className={`${inputClass} text-lg`}
        />

        <BasicsFields form={form} set={set} />

        <Toggle
          checked={form.awardIsMax}
          onChange={(v) => set('awardIsMax', v)}
          label="Award is a maximum"
          hint='Shows "up to" on the board. The reviewer sets the payout and cannot go over the award.'
        />

        <TextFields form={form} set={set} />

        <ClaimFormFields form={form} set={set} />
        <ListingFields form={form} set={set} />

        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={saving} className={`${primaryButton} px-10 py-4`}>
            {submitLabel(saving, bounty != null)}
          </button>
          {bounty && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={saving}
              className={dangerButton}
            >
              delete bounty
            </button>
          )}
        </div>
      </form>
    </PageShell>
  )
}

'use client'

import { useState } from 'react'
import { z } from 'zod'
import { readApiError, readJson } from '@/lib/json'

const quickAmounts = [10, 25, 50, 100]

const DonateResult = z.object({ checkoutUrl: z.string() })

/** What the checkout button says: working, the amount it will charge, or a nudge. */
function donateLabel(loading: boolean, amount: number | null): string {
  if (loading) return 'creating checkout...'
  return amount !== null && amount !== 0 && !Number.isNaN(amount)
    ? `donate $${amount}`
    : 'select an amount'
}

export function QuickDonate() {
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null)
  const [customAmount, setCustomAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const activeAmount = selectedAmount ?? (customAmount !== '' ? Number(customAmount) : null)
  const hasAmount = activeAmount !== null && activeAmount !== 0 && !Number.isNaN(activeAmount)

  async function handleDonate() {
    if (!hasAmount || activeAmount < 1) {
      setError('Please select or enter an amount.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/donate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: activeAmount }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Failed to create donation'))
      const data = await readJson(res, DonateResult)
      window.location.href = data.checkoutUrl
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setLoading(false)
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {quickAmounts.map((value) => (
          <button
            key={value}
            onClick={() => {
              setSelectedAmount(value)
              setCustomAmount('')
              setError('')
            }}
            className={`block cursor-pointer border p-6 text-center transition-colors ${
              selectedAmount === value
                ? 'border-t-accent bg-t-accent/10'
                : 'border-t-accent/30 bg-t-dark-alt hover:border-t-accent'
            }`}
          >
            <span className="font-mono text-2xl font-bold text-t-accent">${value}</span>
            <span className="mt-2 block font-mono text-sm text-t-surface/80">one-time</span>
          </button>
        ))}
      </div>

      {/* Custom amount */}
      <div className="mt-4 flex gap-3">
        <div className="relative flex-1">
          <span className="absolute top-1/2 left-4 -translate-y-1/2 font-mono text-lg text-t-accent">
            $
          </span>
          <input
            type="number"
            min="1"
            step="1"
            placeholder="custom amount"
            value={customAmount}
            onChange={(e) => {
              setCustomAmount(e.target.value)
              setSelectedAmount(null)
              setError('')
            }}
            className="w-full border border-t-accent/30 bg-t-dark-alt py-3.5 pr-4 pl-9 font-mono text-[0.85rem] text-t-surface transition-colors placeholder:text-t-surface/35 focus:border-t-accent focus:outline-none"
          />
        </div>
      </div>

      {error !== '' && <p className="mt-3 font-mono text-[0.75rem] text-t-accent-alt">{error}</p>}

      <button
        onClick={() => void handleDonate()}
        disabled={loading || !hasAmount}
        className="mt-4 block w-full cursor-pointer bg-t-accent py-3.5 text-center font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:cursor-not-allowed disabled:opacity-40"
      >
        {donateLabel(loading, activeAmount)}
      </button>

      <p className="mt-4 font-mono text-sm text-t-surface/60">
        Pay with Bitcoin, Lightning, card, or bank transfer via Zaprite
      </p>
    </>
  )
}

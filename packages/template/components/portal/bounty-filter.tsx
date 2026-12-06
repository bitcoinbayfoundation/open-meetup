'use client'

import { useRef } from 'react'
import Link from 'next/link'
import s from './explorer.module.css'

export interface FilterOption {
  label: string
  href: string
  on: boolean
}

/**
 * One "filter" button for the bounty list. It opens a sheet with the two
 * filters, status and track; each choice is a link, so a filtered list has
 * its own URL. The button says what is applied.
 */
export function BountyFilter({
  status,
  track,
  applied,
}: {
  status: FilterOption[]
  track: FilterOption[]
  applied: string[]
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()

  const group = (title: string, options: FilterOption[]) => (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-mono text-[0.62rem] tracking-[0.12em] text-t-surface/45 uppercase">
        {title}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <Link
            key={o.label}
            href={o.href}
            onClick={close}
            aria-current={o.on ? 'true' : undefined}
            className={`border px-3 py-2 font-mono text-[0.75rem] lowercase transition-colors ${
              o.on
                ? 'border-t-accent bg-t-accent text-t-dark'
                : 'border-t-surface/15 text-t-surface/75 hover:border-t-surface/50 hover:text-t-surface'
            }`}
          >
            {o.label}
          </Link>
        ))}
      </div>
    </fieldset>
  )

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={`flex cursor-pointer items-center gap-2 border px-3 py-2 font-mono text-[0.75rem] lowercase transition-colors ${
          applied.length > 0
            ? 'border-t-accent text-t-accent'
            : 'border-t-surface/25 text-t-surface/80 hover:border-t-surface/60'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        {applied.length > 0 ? applied.join(' · ') : 'filter'}
      </button>

      <dialog
        ref={dialog}
        aria-label="Filter bounties"
        onClick={(e) => {
          if (e.target === e.currentTarget) close()
        }}
        className={`${s.sheet} m-auto w-[min(420px,calc(100vw-32px))] border border-t-surface/15 bg-t-dark-alt p-0 text-t-surface shadow-[0_30px_90px_rgba(0,0,0,0.6)] backdrop:bg-t-dark/80 backdrop:backdrop-blur-sm max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[env(safe-area-inset-bottom)]`}
      >
        <div className="flex items-center justify-between border-b border-t-surface/10 px-5 py-4">
          <h2 className="font-mono text-[1.05rem] font-semibold lowercase">filter bounties</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="cursor-pointer font-mono text-lg leading-none text-t-surface/60 hover:text-t-surface"
          >
            ×
          </button>
        </div>
        <div className="flex flex-col gap-5 p-5">
          {group('status', status)}
          {group('track', track)}
        </div>
        {applied.length > 0 && (
          <div className="border-t border-t-surface/10 px-5 py-3">
            <Link
              href="/bounties"
              onClick={close}
              className="font-mono text-[0.75rem] text-t-highlight hover:text-t-surface"
            >
              clear filters
            </Link>
          </div>
        )}
      </dialog>
    </>
  )
}

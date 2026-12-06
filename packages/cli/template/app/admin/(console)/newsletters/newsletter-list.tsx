'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { z } from 'zod'
import type { Newsletter } from '@/lib/newsletters'
import { readJson } from '@/lib/json'
import { hasText } from '@/lib/text'

const Created = z.object({ id: z.string() })

export default function NewsletterList({ newsletters: initial }: { newsletters: Newsletter[] }) {
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')

  async function handleCreate() {
    if (title.trim() === '') return
    setCreating(true)
    try {
      const res = await fetch('/api/admin/newsletters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), body: '' }),
      })
      if (!res.ok) throw new Error('Failed to create')
      const newsletter = await readJson(res, Created)
      router.push(`/admin/newsletters/${newsletter.id}`)
    } catch {
      setCreating(false)
    }
  }

  return (
    <div>
      {/* Create new */}
      <div className="mb-8 flex gap-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleCreate()
          }}
          placeholder="newsletter title..."
          className="flex-1 border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface placeholder:text-t-surface/30 focus:border-t-accent focus:outline-none"
        />
        <button
          onClick={() => void handleCreate()}
          disabled={creating || title.trim() === ''}
          className="bg-t-accent px-6 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all hover:bg-t-surface hover:text-t-dark disabled:pointer-events-none disabled:opacity-40"
        >
          {creating ? 'creating...' : 'new'}
        </button>
      </div>

      {/* Newsletter list */}
      <div className="grid gap-3">
        {initial.length === 0 && (
          <p className="font-mono text-sm text-t-surface/40">
            No newsletters yet. Create one above.
          </p>
        )}
        {initial.map((n) => (
          <Link
            key={n.id}
            href={`/admin/newsletters/${n.id}`}
            className="group flex items-center justify-between border border-t-surface/10 bg-t-surface/[0.02] p-4 transition-colors hover:border-t-accent/40"
          >
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-3">
                <h2 className="truncate font-mono text-sm font-semibold text-t-surface transition-colors group-hover:text-t-accent">
                  {n.title}
                </h2>
                <span
                  className={`border px-2 py-0.5 font-mono text-[0.6rem] ${
                    n.status === 'sent'
                      ? 'border-green-400/30 text-green-400/80'
                      : 'border-t-accent/30 text-t-accent/80'
                  }`}
                >
                  {n.status}
                </span>
              </div>
              <div className="flex items-center gap-4 font-mono text-[0.65rem] text-t-surface/40">
                <span>by {n.author_name}</span>
                <span>
                  {new Date(n.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
                {hasText(n.sent_at) && (
                  <span className="text-green-400/60">
                    sent{' '}
                    {new Date(n.sent_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                )}
              </div>
            </div>
            <span className="ml-4 font-mono text-xs text-t-surface/20 transition-colors group-hover:text-t-surface/50">
              →
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}

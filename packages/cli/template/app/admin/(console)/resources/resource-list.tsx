'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Resource } from '@/lib/resources'
import { hasText } from '@/lib/text'
import { useState } from 'react'

function ResourceRow({
  resource,
  toggling,
  onToggleStatus,
  onToggleFeatured,
  onDelete,
}: {
  resource: Resource
  toggling: boolean
  onToggleStatus: () => void
  onToggleFeatured: () => void
  onDelete: () => void
}) {
  return (
    <div className="border border-t-surface/20 p-5 transition-colors hover:border-t-surface/30">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h2 className="truncate font-mono font-bold text-t-surface lowercase">
              {resource.title}
            </h2>

            {/* Category badge */}
            <span className="border border-t-highlight/30 px-2 py-0.5 font-mono text-[0.6rem] text-t-highlight lowercase">
              {resource.category}
            </span>

            {/* Status badge */}
            <button
              onClick={onToggleStatus}
              disabled={toggling}
              className={`shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] lowercase transition-colors ${
                resource.status === 'published'
                  ? 'border-t-accent/40 text-t-accent hover:border-t-surface/40 hover:text-t-surface/60'
                  : 'border-t-surface/30 text-t-surface/55 hover:border-t-accent/40 hover:text-t-accent'
              }`}
            >
              {toggling ? '...' : resource.status}
            </button>

            {/* Featured badge */}
            <button
              onClick={onToggleFeatured}
              className={`shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] lowercase transition-colors ${
                resource.featured
                  ? 'border-t-warm/40 text-t-warm'
                  : 'border-t-surface/20 text-t-surface/35 hover:border-t-warm/30 hover:text-t-warm/60'
              }`}
            >
              ★
            </button>
          </div>

          {/* Meta line */}
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[0.65rem] text-t-surface/55">
              {hasText(resource.author) && `${resource.author} · `}
              {new Date(resource.created_at).toLocaleDateString()}
            </p>
            {resource.tags.length > 0 && (
              <div className="flex gap-1.5">
                {resource.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="border border-t-accent/40 bg-t-accent/10 px-1.5 py-0.5 font-mono text-[0.55rem] text-t-accent"
                  >
                    {tag.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href={`/admin/resources/${resource.id}/edit`}
            className="cursor-pointer border border-t-surface/25 px-3 py-1 font-mono text-[0.68rem] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent"
          >
            edit
          </Link>
          <button
            onClick={onDelete}
            className="cursor-pointer border border-t-accent-alt/30 px-3 py-1 font-mono text-[0.68rem] text-t-accent-alt/70 lowercase transition-colors hover:border-t-accent-alt hover:bg-t-accent-alt/10 hover:text-t-accent-alt"
          >
            delete
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminResourceList({ resources }: { resources: Resource[] }) {
  const router = useRouter()
  const [togglingId, setTogglingId] = useState<string | null>(null)

  async function handleToggleStatus(resource: Resource) {
    setTogglingId(resource.id)
    const newStatus = resource.status === 'published' ? 'draft' : 'published'
    await fetch(`/api/resources/${resource.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    })
    setTogglingId(null)
    router.refresh()
  }

  async function handleToggleFeatured(resource: Resource) {
    await fetch(`/api/resources/${resource.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ featured: !resource.featured }),
    })
    router.refresh()
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"?`)) return
    await fetch(`/api/resources/${id}`, { method: 'DELETE' })
    router.refresh()
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">ls ./resources</span>
        </div>

        <div className="mb-12 flex items-start justify-between">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            resources<span className="glow text-t-accent">.</span>
          </h1>
          <Link
            href="/admin/resources/new"
            className="bg-t-accent px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            new resource
          </Link>
        </div>

        {resources.length === 0 ? (
          <p className="font-mono text-sm text-t-surface/55">
            no resources yet. add your first one.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {resources.map((resource) => (
              <ResourceRow
                key={resource.id}
                resource={resource}
                toggling={togglingId === resource.id}
                onToggleStatus={() => void handleToggleStatus(resource)}
                onToggleFeatured={() => void handleToggleFeatured(resource)}
                onDelete={() => void handleDelete(resource.id, resource.title)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

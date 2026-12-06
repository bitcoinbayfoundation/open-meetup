'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Post } from '@/lib/posts'
import { formatSiteDateTime } from '@/lib/datetime'
import { hasText } from '@/lib/text'
import { useState } from 'react'

function readingTime(body: string): number {
  const words = body
    .trim()
    .split(/\s+/)
    .filter((w) => w !== '').length
  return Math.max(1, Math.round(words / 200))
}

function isScheduled(post: Post): boolean {
  return (
    post.status === 'published' &&
    hasText(post.published_at) &&
    new Date(post.published_at) > new Date()
  )
}

/** The status button's colours and label: scheduled wins over the post's own status. */
function statusBadge(post: Post): { className: string; label: string } {
  if (isScheduled(post)) {
    return { className: 'border-t-highlight/40 text-t-highlight', label: 'scheduled' }
  }
  if (post.status === 'published') {
    return {
      className:
        'border-t-accent/40 text-t-accent hover:border-t-surface/40 hover:text-t-surface/60',
      label: post.status,
    }
  }
  return {
    className: 'border-t-surface/30 text-t-surface/55 hover:border-t-accent/40 hover:text-t-accent',
    label: post.status,
  }
}

function PostRow({
  post,
  toggling,
  onToggleStatus,
  onToggleFeatured,
  onDelete,
}: {
  post: Post
  toggling: boolean
  onToggleStatus: () => void
  onToggleFeatured: () => void
  onDelete: () => void
}) {
  const badge = statusBadge(post)

  return (
    <div className="border border-t-surface/20 p-5 transition-colors hover:border-t-surface/30">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h2 className="truncate font-mono font-bold text-t-surface lowercase">{post.title}</h2>

            {/* Status badge / quick toggle */}
            <button
              onClick={onToggleStatus}
              disabled={toggling}
              className={`shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] lowercase transition-colors ${badge.className}`}
            >
              {toggling ? '...' : badge.label}
            </button>

            {/* Featured badge */}
            <button
              onClick={onToggleFeatured}
              className={`shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] lowercase transition-colors ${
                post.featured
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
              {post.author_name} &middot; {new Date(post.created_at).toLocaleDateString()} &middot;{' '}
              {readingTime(post.body)} min read
            </p>
            {post.tags.length > 0 && (
              <div className="flex gap-1.5">
                {post.tags.map((tag) => (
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

          {/* Scheduled date */}
          {isScheduled(post) && hasText(post.published_at) && (
            <p className="mt-1 font-mono text-[0.6rem] text-t-highlight/60">
              publishes {formatSiteDateTime(post.published_at)}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href={`/admin/posts/${post.id}/edit`}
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

export default function AdminPostList({ posts }: { posts: Post[] }) {
  const router = useRouter()
  const [togglingId, setTogglingId] = useState<string | null>(null)

  async function handleToggleStatus(post: Post) {
    setTogglingId(post.id)
    const newStatus = post.status === 'published' ? 'draft' : 'published'
    await fetch(`/api/posts/${post.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    })
    setTogglingId(null)
    router.refresh()
  }

  async function handleToggleFeatured(post: Post) {
    await fetch(`/api/posts/${post.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ featured: !post.featured }),
    })
    router.refresh()
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"?`)) return
    await fetch(`/api/posts/${id}`, { method: 'DELETE' })
    router.refresh()
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">ls ./posts</span>
        </div>

        <div className="mb-12 flex items-start justify-between">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            posts<span className="glow text-t-accent">.</span>
          </h1>
          <Link
            href="/admin/posts/new"
            className="bg-t-accent px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            new post
          </Link>
        </div>

        {posts.length === 0 ? (
          <p className="font-mono text-sm text-t-surface/55">
            no posts yet. create your first one.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {posts.map((post) => (
              <PostRow
                key={post.id}
                post={post}
                toggling={togglingId === post.id}
                onToggleStatus={() => void handleToggleStatus(post)}
                onToggleFeatured={() => void handleToggleFeatured(post)}
                onDelete={() => void handleDelete(post.id, post.title)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

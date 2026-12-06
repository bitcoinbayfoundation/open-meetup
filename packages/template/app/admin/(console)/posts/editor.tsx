'use client'

import { useState, useRef, type RefObject, type SyntheticEvent, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Post } from '@/lib/posts'
import { SITE_TIMEZONE, siteDatetimeLocalToUtc, utcToSiteDatetimeLocal } from '@/lib/datetime'
import PublishModal, { type PublishOptions } from '@/app/admin/publish-modal'
import {
  EditorHeading,
  ErrorBanner,
  ImageDropZone,
  Prompt,
  ensureSaved,
  SubmitButton,
  parseTags,
  useImageUpload,
} from '@/app/admin/form-ui'

interface AuthorOption {
  id: string
  name: string
}

interface Props {
  post?: Post
  users?: AuthorOption[]
  currentUserId?: string
}

/** Everything the form edits. */
interface Draft {
  authorId: string
  title: string
  body: string
  excerpt: string
  featuredImage: string
  publishedAt: string
  tagsInput: string
  metaTitle: string
  metaDescription: string
  ogImage: string
}

type SetDraft = (patch: Partial<Draft>) => void

function draftFromPost(post: Post): Draft {
  return {
    authorId: post.author_id,
    title: post.title,
    body: post.body,
    excerpt: post.excerpt ?? '',
    featuredImage: post.featured_image ?? '',
    publishedAt: utcToSiteDatetimeLocal(post.published_at),
    tagsInput: post.tags.map((t) => t.name).join(', '),
    metaTitle: post.meta_title ?? '',
    metaDescription: post.meta_description ?? '',
    ogImage: post.og_image ?? '',
  }
}

function blankDraft(authorId: string): Draft {
  return {
    authorId,
    title: '',
    body: '',
    excerpt: '',
    featuredImage: '',
    publishedAt: '',
    tagsInput: '',
    metaTitle: '',
    metaDescription: '',
    ogImage: '',
  }
}

function initialDraft(post: Post | undefined, currentUserId: string | undefined): Draft {
  return post ? draftFromPost(post) : blankDraft(currentUserId ?? '')
}

/** `body` with `![name](url)` at `cursor`, or on a new last line when there is no cursor. */
function bodyWithImage(body: string, cursor: number | null, name: string, url: string) {
  if (cursor === null) return `${body}\n![${name}](${url})`
  return `${body.slice(0, cursor)}![${name}](${url})${body.slice(cursor)}`
}

/** An empty field is saved as null. */
function textOrNull(value: string): string | null {
  return value === '' ? null : value
}

function buildPayload(draft: Draft, options: PublishOptions) {
  return {
    title: draft.title,
    body: draft.body,
    excerpt: textOrNull(draft.excerpt),
    featured_image: textOrNull(draft.featuredImage),
    featured: options.featured,
    status: options.status,
    published_at: draft.publishedAt !== '' ? siteDatetimeLocalToUtc(draft.publishedAt) : null,
    meta_title: textOrNull(draft.metaTitle),
    meta_description: textOrNull(draft.metaDescription),
    og_image: textOrNull(draft.ogImage),
    tags: parseTags(draft.tagsInput),
    ...(draft.authorId !== '' ? { author_id: draft.authorId } : {}),
    ...(options.broadcast && options.broadcastSegmentId !== ''
      ? { broadcast: true, broadcast_segment_id: options.broadcastSegmentId }
      : {}),
  }
}

function publishDefaults(post: Post | undefined): Partial<PublishOptions> {
  return { status: post?.status ?? 'draft', featured: post?.featured ?? false }
}

/** Creates the post, or updates `post`. */
async function savePost(post: Post | undefined, payload: ReturnType<typeof buildPayload>) {
  const res = await fetch(post ? `/api/posts/${post.id}` : '/api/posts', {
    method: post ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  await ensureSaved(res)
}

const FIELD_CLASS =
  'mb-4 w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none'

function PostFields({
  draft,
  set,
  users,
}: {
  draft: Draft
  set: SetDraft
  users: AuthorOption[] | undefined
}) {
  return (
    <>
      {/* Title */}
      <input
        type="text"
        value={draft.title}
        onChange={(e) => set({ title: e.target.value })}
        placeholder="post title"
        className="mb-4 w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-lg text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
      />

      {/* Excerpt */}
      <textarea
        value={draft.excerpt}
        onChange={(e) => set({ excerpt: e.target.value })}
        placeholder="custom excerpt (optional — shown on listing page)"
        rows={2}
        className="mb-4 w-full resize-none border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
      />

      {/* Tags */}
      <input
        type="text"
        value={draft.tagsInput}
        onChange={(e) => set({ tagsInput: e.target.value })}
        placeholder="tags (comma separated, e.g. meetup, education, news)"
        className={FIELD_CLASS}
      />

      {/* Author */}
      {users !== undefined && users.length > 0 && (
        <select
          value={draft.authorId}
          onChange={(e) => set({ authorId: e.target.value })}
          className="mb-4 w-full appearance-none border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors focus:border-t-accent focus:outline-none"
        >
          <option value="" disabled className="bg-t-dark text-t-surface/40">
            select author
          </option>
          {users.map((user) => (
            <option key={user.id} value={user.id} className="bg-t-dark text-t-surface">
              {user.name}
            </option>
          ))}
        </select>
      )}
    </>
  )
}

function SeoFields({
  draft,
  set,
  onOgImageFile,
}: {
  draft: Draft
  set: SetDraft
  onOgImageFile: (e: ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <div className="mb-6 space-y-3 border border-t-surface/10 p-4">
      <p className="mb-2 font-mono text-[0.6rem] text-t-surface/40">
        <span className="text-t-accent">$</span> seo
      </p>
      <input
        type="text"
        value={draft.metaTitle}
        onChange={(e) => set({ metaTitle: e.target.value })}
        placeholder="meta title (defaults to post title)"
        className="w-full border border-t-surface/15 bg-t-surface/5 px-4 py-2 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
      />
      <textarea
        value={draft.metaDescription}
        onChange={(e) => set({ metaDescription: e.target.value })}
        placeholder="meta description (defaults to excerpt or body)"
        rows={2}
        className="w-full resize-none border border-t-surface/15 bg-t-surface/5 px-4 py-2 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
      />
      <div className="flex items-center gap-3">
        <label className="cursor-pointer font-mono text-[0.68rem] text-t-surface/50 transition-colors hover:text-t-accent">
          <input
            type="file"
            accept="image/*,.heic,.heif"
            onChange={onOgImageFile}
            className="hidden"
          />
          upload og image
        </label>
        {draft.ogImage !== '' && (
          <div className="flex items-center gap-2">
            <span className="max-w-[200px] truncate font-mono text-[0.6rem] text-t-surface/40">
              {draft.ogImage}
            </span>
            <button
              type="button"
              onClick={() => set({ ogImage: '' })}
              className="font-mono text-[0.6rem] text-t-accent-alt/60 transition-colors hover:text-t-accent-alt"
            >
              remove
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Schedule({ draft, set }: { draft: Draft; set: SetDraft }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <label className="font-mono text-[0.68rem] text-t-surface/50">
        schedule ({SITE_TIMEZONE}):
      </label>
      <input
        type="datetime-local"
        value={draft.publishedAt}
        onChange={(e) => set({ publishedAt: e.target.value })}
        className="border border-t-surface/15 bg-t-surface/5 px-3 py-1.5 font-mono text-[0.75rem] text-t-surface transition-colors focus:border-t-accent focus:outline-none"
      />
      {draft.publishedAt !== '' && (
        <button
          type="button"
          onClick={() => set({ publishedAt: '' })}
          className="font-mono text-[0.6rem] text-t-accent-alt/60 transition-colors hover:text-t-accent-alt"
        >
          clear
        </button>
      )}
    </div>
  )
}

/** The markdown source on the left, its rendering on the right. */
function SplitPane({
  body,
  onBody,
  textareaRef,
}: {
  body: string
  onBody: (body: string) => void
  textareaRef: RefObject<HTMLTextAreaElement | null>
}) {
  return (
    <div className="mb-6 grid grid-cols-1 border border-t-surface/10 lg:grid-cols-2">
      {/* Left: raw markdown */}
      <div className="border-b border-t-surface/10 lg:border-r lg:border-b-0">
        <div className="border-b border-t-surface/10 px-4 py-2 font-mono text-[0.6rem] text-t-surface/40">
          <span className="text-t-accent">$</span> raw
        </div>
        <textarea
          ref={textareaRef}
          value={body}
          onChange={(e) => onBody(e.target.value)}
          placeholder="write your markdown here..."
          className="h-[60vh] w-full resize-none bg-transparent p-4 font-mono text-sm text-t-surface placeholder:text-t-surface/30 focus:outline-none"
        />
      </div>

      {/* Right: preview */}
      <div>
        <div className="border-b border-t-surface/10 px-4 py-2 font-mono text-[0.6rem] text-t-surface/40">
          <span className="text-t-accent">$</span> preview
        </div>
        <div className="prose-dark h-[60vh] overflow-auto p-4">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {body !== '' ? body : '*start writing to see preview...*'}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  )
}

function ControlsRow({
  showSeo,
  onToggleSeo,
  onInlineImageFile,
  body,
}: {
  showSeo: boolean
  onToggleSeo: () => void
  onInlineImageFile: (e: ChangeEvent<HTMLInputElement>) => void
  body: string
}) {
  const wordCount = body
    .trim()
    .split(/\s+/)
    .filter((w) => w !== '').length
  const readTime = Math.max(1, Math.round(wordCount / 200))

  return (
    <div className="mb-6 flex flex-wrap items-center gap-6">
      {/* Insert image */}
      <label className="cursor-pointer font-mono text-[0.68rem] text-t-surface/50 transition-colors hover:text-t-accent">
        <input
          type="file"
          accept="image/*,video/*,.heic,.heif"
          onChange={onInlineImageFile}
          className="hidden"
        />
        insert image
      </label>

      {/* SEO toggle */}
      <button
        type="button"
        onClick={onToggleSeo}
        className="font-mono text-[0.68rem] text-t-surface/50 lowercase transition-colors hover:text-t-accent"
      >
        {showSeo ? 'hide seo' : 'seo settings'}
      </button>

      {/* Word count / reading time */}
      <span className="ml-auto font-mono text-[0.6rem] text-t-surface/30">
        {wordCount} words · {readTime} min read
      </span>
    </div>
  )
}

export default function PostEditor({ post, users, currentUserId }: Props) {
  const router = useRouter()
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const [draft, setDraft] = useState(() => initialDraft(post, currentUserId))
  const set: SetDraft = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const [showPublishModal, setShowPublishModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showSeo, setShowSeo] = useState(false)
  const { uploading, uploadImage } = useImageUpload(setError)
  const saveLabel = post ? 'update post' : 'create post'

  /** Puts `![name](url)` at the cursor, or at the end when the textarea is gone. */
  function insertImage(name: string, url: string) {
    const textarea = textareaRef.current
    if (textarea) {
      set({ body: bodyWithImage(draft.body, textarea.selectionStart, name, url) })
    } else {
      setDraft((d) => ({ ...d, body: bodyWithImage(d.body, null, name, url) }))
    }
  }

  async function handleInlineImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const url = await uploadImage(file)
    if (url === null || url === '') return
    insertImage(file.name, url)
    e.target.value = ''
  }

  async function handleOgImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const url = await uploadImage(file)
    if (url !== null && url !== '') set({ ogImage: url })
  }

  function handleSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setError('')

    if (draft.title.trim() === '') {
      setError('Title is required.')
      return
    }

    setShowPublishModal(true)
  }

  async function handlePublish(options: PublishOptions) {
    setSaving(true)
    setError('')

    try {
      await savePost(post, buildPayload(draft, options))

      router.push('/admin/posts')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save.')
      setSaving(false)
      setShowPublishModal(false)
    }
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <Prompt command={`vim ${post ? `${post.slug}.md` : 'new-post.md'}`} />

        <EditorHeading>{post ? 'edit post' : 'new post'}</EditorHeading>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit}>
          <PostFields draft={draft} set={set} users={users} />

          {/* Featured image drop zone */}
          <ImageDropZone
            value={draft.featuredImage}
            onChange={(featuredImage) => set({ featuredImage })}
            upload={uploadImage}
            uploading={uploading}
            previewAlt="Featured image preview"
            dropLabel="drag featured image here or click to upload"
          />

          <ControlsRow
            showSeo={showSeo}
            onToggleSeo={() => setShowSeo((s) => !s)}
            onInlineImageFile={(e) => void handleInlineImageUpload(e)}
            body={draft.body}
          />

          <Schedule draft={draft} set={set} />

          {showSeo && (
            <SeoFields draft={draft} set={set} onOgImageFile={(e) => void handleOgImageUpload(e)} />
          )}

          <SplitPane body={draft.body} onBody={(body) => set({ body })} textareaRef={textareaRef} />

          {/* Save */}
          <SubmitButton disabled={saving}>{saving ? 'saving...' : saveLabel}</SubmitButton>
        </form>

        <PublishModal
          open={showPublishModal}
          onClose={() => setShowPublishModal(false)}
          onConfirm={(options) => void handlePublish(options)}
          saving={saving}
          type="post"
          isEdit={post !== undefined}
          defaults={publishDefaults(post)}
        />
      </div>
    </main>
  )
}

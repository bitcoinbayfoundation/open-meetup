'use client'

import { useState, type SyntheticEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  EditorHeading,
  ErrorBanner,
  ImageDropZone,
  MiniSwitch,
  Prompt,
  SubmitButton,
  ensureSaved,
  parseTags,
  useImageUpload,
} from '@/app/admin/form-ui'

interface ResourceTag {
  id: string
  name: string
  slug: string
}

interface Resource {
  id: string
  title: string
  slug: string
  url: string
  description: string
  author: string | null
  image: string | null
  category: ResourceCategory
  featured: boolean
  status: 'draft' | 'published'
  tags: ResourceTag[]
}

type ResourceCategory = 'documentaries' | 'books' | 'articles' | 'websites' | 'podcasts'

const RESOURCE_CATEGORIES: ResourceCategory[] = [
  'documentaries',
  'books',
  'articles',
  'websites',
  'podcasts',
]

interface Props {
  resource?: Resource
}

/** Everything the form edits. */
interface Draft {
  title: string
  url: string
  description: string
  author: string
  image: string
  category: ResourceCategory
  featured: boolean
  status: 'draft' | 'published'
  tagsInput: string
}

type SetDraft = (patch: Partial<Draft>) => void

function initialDraft(resource: Resource | undefined): Draft {
  if (!resource) {
    return {
      title: '',
      url: '',
      description: '',
      author: '',
      image: '',
      category: 'articles',
      featured: false,
      status: 'draft',
      tagsInput: '',
    }
  }
  return {
    title: resource.title,
    url: resource.url,
    description: resource.description,
    author: resource.author ?? '',
    image: resource.image ?? '',
    category: resource.category,
    featured: resource.featured,
    status: resource.status,
    tagsInput: resource.tags.map((t) => t.name).join(', '),
  }
}

/** An empty field is saved as null. */
function textOrNull(value: string): string | null {
  return value === '' ? null : value
}

/** The first thing wrong with the draft, or null when it can be saved. */
function validate(draft: Draft): string | null {
  if (draft.title.trim() === '') return 'Title is required.'
  if (draft.url.trim() === '') return 'URL is required.'
  return null
}

async function saveResource(resource: Resource | undefined, draft: Draft) {
  const payload = {
    title: draft.title,
    url: draft.url,
    description: draft.description,
    author: textOrNull(draft.author),
    image: textOrNull(draft.image),
    category: draft.category,
    featured: draft.featured,
    status: draft.status,
    tags: parseTags(draft.tagsInput),
  }
  const res = await fetch(resource ? `/api/resources/${resource.id}` : '/api/resources', {
    method: resource ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  await ensureSaved(res)
}

const FIELD_CLASS =
  'mb-4 w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none'

function ResourceFields({ draft, set }: { draft: Draft; set: SetDraft }) {
  return (
    <>
      {/* Title */}
      <input
        type="text"
        value={draft.title}
        onChange={(e) => set({ title: e.target.value })}
        placeholder="resource title"
        className="mb-4 w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-lg text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
      />

      {/* URL */}
      <input
        type="url"
        value={draft.url}
        onChange={(e) => set({ url: e.target.value })}
        placeholder="https://example.com"
        className={FIELD_CLASS}
      />

      {/* Author / Creator */}
      <input
        type="text"
        value={draft.author}
        onChange={(e) => set({ author: e.target.value })}
        placeholder="author / creator (e.g. Saifedean Ammous)"
        className={FIELD_CLASS}
      />

      {/* Description */}
      <textarea
        value={draft.description}
        onChange={(e) => set({ description: e.target.value })}
        placeholder="short description of this resource"
        rows={3}
        className="mb-4 w-full resize-none border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
      />

      {/* Tags */}
      <input
        type="text"
        value={draft.tagsInput}
        onChange={(e) => set({ tagsInput: e.target.value })}
        placeholder="tags (comma separated, e.g. beginner, lightning, privacy)"
        className={FIELD_CLASS}
      />
    </>
  )
}

function CategoryPicker({
  category,
  onSelect,
}: {
  category: ResourceCategory
  onSelect: (category: ResourceCategory) => void
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-4">
      <div className="flex gap-2">
        {RESOURCE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => onSelect(cat)}
            className={`border px-3 py-1 font-mono text-[0.68rem] lowercase transition-colors ${
              category === cat
                ? 'border-t-accent text-t-accent'
                : 'border-t-surface/20 text-t-surface/50 hover:border-t-surface/40'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>
    </div>
  )
}

function Switches({ draft, set }: { draft: Draft; set: SetDraft }) {
  return (
    <div className="mb-8 flex flex-wrap items-center gap-6">
      {/* Status switch */}
      <label className="flex cursor-pointer items-center gap-2.5">
        <span className="font-mono text-[0.68rem] text-t-surface/50 lowercase">{draft.status}</span>
        <MiniSwitch
          checked={draft.status === 'published'}
          onToggle={() => set({ status: draft.status === 'draft' ? 'published' : 'draft' })}
          onClass="bg-t-accent"
        />
      </label>

      {/* Featured switch */}
      <label className="flex cursor-pointer items-center gap-2.5">
        <span className="font-mono text-[0.68rem] text-t-surface/50 lowercase">featured</span>
        <MiniSwitch
          checked={draft.featured}
          onToggle={() => set({ featured: !draft.featured })}
          onClass="bg-t-warm"
        />
      </label>
    </div>
  )
}

export default function ResourceEditor({ resource }: Props) {
  const router = useRouter()
  const [draft, setDraft] = useState(() => initialDraft(resource))
  const set: SetDraft = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { uploading, uploadImage } = useImageUpload(setError)
  const saveLabel = resource ? 'update resource' : 'create resource'

  async function handleSubmit(e: SyntheticEvent) {
    e.preventDefault()
    setError('')

    const problem = validate(draft)
    if (problem !== null) {
      setError(problem)
      return
    }

    setSaving(true)

    try {
      await saveResource(resource, draft)
      router.push('/admin/resources')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save.')
      setSaving(false)
    }
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <Prompt command={`vim ${resource ? `${resource.slug}.resource` : 'new-resource'}`} />

        <EditorHeading>{resource ? 'edit resource' : 'new resource'}</EditorHeading>

        <ErrorBanner message={error} />

        <form onSubmit={(e) => void handleSubmit(e)}>
          <ResourceFields draft={draft} set={set} />

          {/* Image drop zone */}
          <ImageDropZone
            value={draft.image}
            onChange={(image) => set({ image })}
            upload={uploadImage}
            uploading={uploading}
            previewAlt="Resource image preview"
            dropLabel="drag image here or click to upload"
          />

          <CategoryPicker category={draft.category} onSelect={(category) => set({ category })} />

          <Switches draft={draft} set={set} />

          {/* Save */}
          <SubmitButton disabled={saving}>{saving ? 'saving...' : saveLabel}</SubmitButton>
        </form>
      </div>
    </main>
  )
}

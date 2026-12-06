'use client'

import { useState, type SubmitEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { Event } from '@/lib/events'
import { uploadAndOptimize } from '@/lib/compress-image'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'
import PublishModal, { type PublishOptions } from '@/app/admin/publish-modal'
import {
  DateTimeRow,
  ControlsRow,
  DescriptionEditor,
  HostsField,
  ImageField,
  SeoFields,
  VenueField,
  type SetField,
} from './editor-fields'
import { eventPayload, formProblem, initialForm, type EventForm } from './event-form'

interface Props {
  event?: Event
}

/** Uploads one image at a time and says so while it does; null when it failed. */
function useImageUpload(onError: (message: string) => void) {
  const [uploading, setUploading] = useState(false)

  async function upload(file: File): Promise<string | null> {
    setUploading(true)
    try {
      return await uploadAndOptimize(file)
    } catch {
      onError('Image upload failed.')
      return null
    } finally {
      setUploading(false)
    }
  }

  return { uploading, upload }
}

function EditorHeader({ event }: { event?: Event }) {
  return (
    <>
      <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span>{' '}
        <span className="text-t-surface/70">
          vim {event ? `${event.slug}.event` : 'new-event.event'}
        </span>
      </div>

      <h1 className="mb-10 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
        {event ? 'edit event' : 'new event'}
        <span className="glow text-t-accent">.</span>
      </h1>
    </>
  )
}

/** Creates the event, or updates `event`; throws with the API's message when it is refused. */
async function saveEvent(event: Event | undefined, form: EventForm, options: PublishOptions) {
  const res = await fetch(event ? `/api/events/${event.id}` : '/api/events', {
    method: event ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(eventPayload(form, options)),
  })
  if (!res.ok) throw new Error(await readApiError(res, 'Failed to save.'))
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
      <p className="font-mono text-sm text-t-accent-alt">{message}</p>
    </div>
  )
}

function SaveButton({ saving, isEdit }: { saving: boolean; isEdit: boolean }) {
  const label = isEdit ? 'update event' : 'create event'
  return (
    <button
      type="submit"
      disabled={saving}
      className="bg-t-accent px-10 py-4 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
    >
      {saving ? 'saving...' : label}
    </button>
  )
}

export default function EventEditor({ event }: Props) {
  const router = useRouter()
  const [form, setForm] = useState(() => initialForm(event))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showSeo, setShowSeo] = useState(false)
  const [showPublishModal, setShowPublishModal] = useState(false)
  const { uploading, upload } = useImageUpload(setError)

  const set: SetField = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  async function uploadInto(key: 'image' | 'ogImage', file: File) {
    const url = await upload(file)
    if (url !== null && url !== '') set(key, url)
  }

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault()
    setError('')
    const problem = formProblem(form)
    if (problem !== null) {
      setError(problem)
      return
    }
    setShowPublishModal(true)
  }

  async function handlePublish(options: PublishOptions) {
    setSaving(true)
    setError('')

    try {
      await saveEvent(event, form, options)
      router.push('/admin/events')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save.')
      setSaving(false)
      setShowPublishModal(false)
    }
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <EditorHeader event={event} />

        {error !== '' && <ErrorBanner message={error} />}

        <form onSubmit={handleSubmit}>
          {/* Title */}
          <input
            type="text"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="event title"
            className="mb-4 w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-lg text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
          />

          <HostsField hosts={form.hosts} onChange={(hosts) => set('hosts', hosts)} />
          <DateTimeRow startAt={form.startAt} endAt={form.endAt} set={set} />
          <VenueField form={form} set={set} />

          {/* Meetup URL */}
          <input
            type="url"
            value={form.meetupUrl}
            onChange={(e) => set('meetupUrl', e.target.value)}
            placeholder="meetup.com event url (optional)"
            className="mb-4 w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
          />

          <ImageField
            image={form.image}
            uploading={uploading}
            onFile={(file) => void uploadInto('image', file)}
            onRemove={() => set('image', '')}
          />

          <ControlsRow
            form={form}
            set={set}
            showSeo={showSeo}
            onToggleSeo={() => setShowSeo((s) => !s)}
          />

          {showSeo && (
            <SeoFields
              form={form}
              set={set}
              onOgFile={(file) => void uploadInto('ogImage', file)}
            />
          )}

          <DescriptionEditor value={form.description} onChange={(v) => set('description', v)} />

          <SaveButton saving={saving} isEdit={event != null} />
        </form>

        <PublishModal
          open={showPublishModal}
          onClose={() => setShowPublishModal(false)}
          onConfirm={(options) => void handlePublish(options)}
          saving={saving}
          type="event"
          isEdit={event != null}
          alreadyOnMeetup={hasText(event?.meetup_url)}
          defaults={{
            status: event?.status ?? 'draft',
          }}
        />
      </div>
    </main>
  )
}

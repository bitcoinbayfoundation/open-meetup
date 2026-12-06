'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { Newsletter, NewsletterEvent } from '@/lib/newsletters'
import { useDraft, useSave, useSend } from './editor-hooks'
import { EditTab, EditorHeader, Messages, SendDialog, TabBar, type Tab } from './editor-parts'

const NO_EVENTS: NewsletterEvent[] = []

export default function NewsletterEditor({
  newsletter,
  upcomingEvents = NO_EVENTS,
}: {
  newsletter: Newsletter
  upcomingEvents?: NewsletterEvent[]
}) {
  const router = useRouter()
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const [tab, setTab] = useState<Tab>('edit')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const { draft, set, addEvent, updateEvent, removeEvent } = useDraft(newsletter, upcomingEvents)
  const { saving, saved, save } = useSave(newsletter, draft, setError)
  const send = useSend(newsletter.id, setError)

  const isSent = newsletter.status === 'sent'

  // The preview renders what's saved, so save first, then point the frame at it.
  async function openPreview() {
    setTab('preview')
    await save()
    if (iframeRef.current) {
      iframeRef.current.src = `/api/admin/newsletters/${newsletter.id}/preview`
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      const res = await fetch(`/api/admin/newsletters/${newsletter.id}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Failed to delete')
      router.push('/admin/newsletters')
    } catch {
      setError('Failed to delete')
      setDeleting(false)
    }
  }

  return (
    <main className="flex-1 bg-t-dark py-8 lg:py-10">
      <div className="mx-auto max-w-[900px] px-6 lg:px-12">
        <EditorHeader
          title={draft.title}
          slug={newsletter.slug}
          status={newsletter.status}
          saving={saving}
          saved={saved}
          onSave={() => void save()}
          onSend={send.open}
        />

        <Messages error={error} broadcastId={send.sendResult?.broadcastId} />

        {send.confirming && <SendDialog title={draft.title} send={send} />}

        <TabBar tab={tab} onEdit={() => setTab('edit')} onPreview={() => void openPreview()} />

        {tab === 'edit' && (
          <EditTab
            draft={draft}
            set={set}
            isSent={isSent}
            events={{ add: addEvent, update: updateEvent, remove: removeEvent }}
            deleting={deleting}
            onDelete={() => void handleDelete()}
          />
        )}

        {/* Preview tab */}
        {tab === 'preview' && (
          <div className="flex justify-center">
            <iframe
              ref={iframeRef}
              sandbox="allow-same-origin"
              className="w-full max-w-[620px] border border-t-surface/10"
              style={{ height: '1200px', background: 'var(--theme-dark)' }}
              title="Newsletter Preview"
            />
          </div>
        )}
      </div>
    </main>
  )
}

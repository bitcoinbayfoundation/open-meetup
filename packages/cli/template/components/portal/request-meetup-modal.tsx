'use client'

import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { readApiError } from '@/lib/json'
import { MEETUP_TOPICS, OTHER_TOPIC } from '@/lib/portal/config'
import { buttonClass, fieldClass, labelClass } from '@/components/kit'
import { errorBoxClass, helperClass } from './styles'

type Status = 'idle' | 'loading' | 'success' | 'error'

/** The button that opens the request form. */
export function RequestMeetupButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonClass('secondary', 'sm')}
      >
        Request a meetup
      </button>
      <RequestMeetupModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function ModalTitle({ onClose }: { onClose: () => void }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <h2 id="meetup-title" className="font-mono text-2xl font-bold text-t-surface lowercase">
        Request a meetup<span className="glow text-t-accent">.</span>
      </h2>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="cursor-pointer font-mono text-xl leading-none text-t-surface/60 hover:text-t-accent"
      >
        ×
      </button>
    </div>
  )
}

/** Where and an email: both optional. */
function OptionalFields({
  location,
  onLocation,
  email,
  onEmail,
}: {
  location: string
  onLocation: (location: string) => void
  email: string
  onEmail: (email: string) => void
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="meetup-where" className={labelClass}>
          Where (optional)
        </label>
        <input
          id="meetup-where"
          type="text"
          value={location}
          onChange={(e) => onLocation(e.target.value)}
          maxLength={200}
          className={fieldClass}
        />
        <p className={helperClass}>Neighborhood or city.</p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="meetup-email" className={labelClass}>
          Email (optional)
        </label>
        <input
          id="meetup-email"
          type="email"
          value={email}
          onChange={(e) => onEmail(e.target.value)}
          className={fieldClass}
        />
        <p className={helperClass}>We&apos;ll tell you when it&apos;s scheduled.</p>
      </div>
    </>
  )
}

function RequestSent({ onClose }: { onClose: () => void }) {
  return (
    <div>
      <p className="border border-green-500/40 bg-green-500/10 p-4 font-mono text-sm leading-relaxed text-green-400">
        Thanks. Requests show up on the organizers&apos; board. Watch the calendar.
      </p>
      <button type="button" onClick={onClose} className={`${buttonClass('secondary', 'sm')} mt-6`}>
        Close
      </button>
    </div>
  )
}

/** The topics as radios, with a text box when it's something else. */
function TopicField({
  topic,
  onTopic,
  other,
  onOther,
}: {
  topic: string
  onTopic: (topic: string) => void
  other: string
  onOther: (other: string) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={`${labelClass} mb-2`}>Topic</legend>
      {MEETUP_TOPICS.map((t) => (
        <label
          key={t}
          className="flex cursor-pointer items-center gap-3 font-mono text-sm text-t-surface/90"
        >
          <input
            type="radio"
            name="topic"
            value={t}
            checked={topic === t}
            onChange={() => onTopic(t)}
            className="accent-t-accent"
          />
          {t}
        </label>
      ))}
      {topic === OTHER_TOPIC && (
        <input
          type="text"
          value={other}
          onChange={(e) => onOther(e.target.value)}
          required
          maxLength={200}
          aria-label="Something else"
          placeholder="What do you want to learn?"
          className={`${fieldClass} mt-1`}
        />
      )}
    </fieldset>
  )
}

export function RequestMeetupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [topic, setTopic] = useState<string>('')
  const [other, setOther] = useState('')
  const [location, setLocation] = useState('')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  function close() {
    onClose()
    // Let the next open start fresh after a successful send
    if (status === 'success') {
      setStatus('idle')
      setTopic('')
      setOther('')
      setLocation('')
      setEmail('')
    }
  }

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (topic === '') {
      setError('Pick a topic.')
      setStatus('error')
      return
    }
    setStatus('loading')
    setError('')
    // the honeypot field: people leave it empty
    const honeypot = new FormData(e.currentTarget).get('website')
    const website = typeof honeypot === 'string' ? honeypot : ''
    try {
      const res = await fetch('/api/meetup-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, topic_other: other, location, email, website }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Something went wrong. Try again.'))
      setStatus('success')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      setStatus('error')
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={close}
      onClick={(e) => {
        if (e.target === dialogRef.current) close()
      }}
      aria-labelledby="meetup-title"
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-[520px] overflow-y-auto border border-t-accent/40 bg-t-dark p-0 text-t-surface backdrop:bg-black/70"
    >
      <div className="p-6 md:p-8">
        <ModalTitle onClose={close} />

        {status === 'success' ? (
          <RequestSent onClose={close} />
        ) : (
          <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5">
            <p className="text-sm leading-relaxed text-t-surface/70">
              Tell us what you want to learn. Enough requests and it goes on the calendar.
            </p>

            <input
              type="text"
              name="website"
              autoComplete="off"
              tabIndex={-1}
              aria-hidden="true"
              className="pointer-events-none absolute size-0 overflow-hidden opacity-0"
            />

            <TopicField topic={topic} onTopic={setTopic} other={other} onOther={setOther} />

            <OptionalFields
              location={location}
              onLocation={setLocation}
              email={email}
              onEmail={setEmail}
            />

            {status === 'error' && (
              <div className={errorBoxClass} role="alert">
                <p className="font-mono text-sm text-t-accent-alt">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={status === 'loading'}
              className={buttonClass('primary')}
            >
              {status === 'loading' ? 'sending...' : 'Send request'}
            </button>
          </form>
        )}
      </div>
    </dialog>
  )
}

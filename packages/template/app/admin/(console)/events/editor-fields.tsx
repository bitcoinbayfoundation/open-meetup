'use client'

import Image from 'next/image'
import { useState, type ChangeEvent, type DragEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { SITE_TIMEZONE } from '@/lib/datetime'
import { hasText } from '@/lib/text'
import { VENUES, listedVenue, type EventForm, type VenueChoice } from './event-form'

/** Sets one field of the form. */
export type SetField = <K extends keyof EventForm>(key: K, value: EventForm[K]) => void

export function HostsField({
  hosts,
  onChange,
}: {
  hosts: string[]
  onChange: (hosts: string[]) => void
}) {
  const [hostInput, setHostInput] = useState('')

  function addHost() {
    if (hostInput.trim() === '') return
    onChange([...hosts, hostInput.trim()])
    setHostInput('')
  }

  return (
    <div className="mb-4">
      <label className="mb-1.5 block font-mono text-[0.65rem] text-t-surface/50">hosted by</label>
      <div className="flex flex-wrap items-center gap-2">
        {hosts.map((host, i) => (
          <span
            key={`${host}#${hosts.slice(0, i).filter((h) => h === host).length}`}
            className="inline-flex items-center gap-1.5 border border-t-surface/15 bg-t-surface/8 px-3 py-1.5 font-mono text-xs text-t-surface"
          >
            {host}
            <button
              type="button"
              onClick={() => onChange(hosts.filter((_, idx) => idx !== i))}
              className="ml-0.5 text-t-surface/30 transition-colors hover:text-t-accent-alt"
            >
              ×
            </button>
          </span>
        ))}
        <div className="inline-flex gap-1.5">
          <input
            type="text"
            value={hostInput}
            onChange={(e) => setHostInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hostInput.trim() !== '') {
                e.preventDefault()
                addHost()
              }
            }}
            placeholder="add host..."
            className="w-28 border border-t-surface/15 bg-t-surface/5 px-2.5 py-1.5 font-mono text-xs text-t-surface placeholder:text-t-surface/30 focus:border-t-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={() => addHost()}
            className="border border-t-surface/15 px-2 font-mono text-xs text-t-accent transition-colors hover:border-t-accent/40 hover:text-t-surface"
          >
            +
          </button>
        </div>
      </div>
    </div>
  )
}

export function DateTimeRow({
  startAt,
  endAt,
  set,
}: {
  startAt: string
  endAt: string
  set: SetField
}) {
  const inputClass =
    'w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors focus:border-t-accent focus:outline-none'
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
      <div>
        <label className="mb-1.5 block font-mono text-[0.65rem] text-t-surface/50">
          start date & time ({SITE_TIMEZONE})
        </label>
        <input
          type="datetime-local"
          value={startAt}
          onChange={(e) => set('startAt', e.target.value)}
          className={inputClass}
        />
      </div>
      <div>
        <label className="mb-1.5 block font-mono text-[0.65rem] text-t-surface/50">
          end date & time ({SITE_TIMEZONE}, optional)
        </label>
        <input
          type="datetime-local"
          value={endAt}
          onChange={(e) => set('endAt', e.target.value)}
          className={inputClass}
        />
      </div>
    </div>
  )
}

function venueButtonClass(chosen: boolean, custom: boolean): string {
  if (chosen) return 'border-t-accent bg-t-accent/10 text-t-surface'
  return custom
    ? 'border-dashed border-t-surface/20 text-t-surface/40 hover:border-t-surface/30'
    : 'border-t-surface/15 text-t-surface/50 hover:border-t-surface/30'
}

function CustomVenueFields({ form, set }: { form: EventForm; set: SetField }) {
  const inputClass =
    'w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none'
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <input
        type="text"
        value={form.customVenueName}
        onChange={(e) => set('customVenueName', e.target.value)}
        placeholder="venue name"
        className={inputClass}
      />
      <input
        type="text"
        value={form.customVenueAddress}
        onChange={(e) => set('customVenueAddress', e.target.value)}
        placeholder="address"
        className={inputClass}
      />
    </div>
  )
}

export function VenueField({ form, set }: { form: EventForm; set: SetField }) {
  const choose = (choice: VenueChoice) => set('selectedVenue', choice)
  const listed = listedVenue(form.selectedVenue)
  return (
    <div className="mb-4">
      <label className="mb-1.5 block font-mono text-[0.65rem] text-t-surface/50">venue</label>
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3">
        {VENUES.map((v, i) => (
          <button
            key={v.name}
            type="button"
            onClick={() => choose(i)}
            className={`border px-3 py-2.5 text-left font-mono text-xs transition-colors ${venueButtonClass(form.selectedVenue === i, false)}`}
          >
            <span className="block font-semibold">{v.name}</span>
            {v.address !== '' && (
              <span className="mt-0.5 block text-[0.6rem] text-t-surface/35">{v.address}</span>
            )}
          </button>
        ))}
        <button
          type="button"
          onClick={() => choose('custom')}
          className={`border px-3 py-2.5 text-left font-mono text-xs transition-colors ${venueButtonClass(form.selectedVenue === 'custom', true)}`}
        >
          <span className="block font-semibold">+ custom venue</span>
          <span className="mt-0.5 block text-[0.6rem] text-t-surface/30">enter manually</span>
        </button>
      </div>

      {/* Custom venue fields */}
      {form.selectedVenue === 'custom' && <CustomVenueFields form={form} set={set} />}

      {/* Show selected venue summary */}
      {listed !== undefined && (
        <p className="mt-2 font-mono text-xs text-t-surface/40">
          {listed.name}
          {listed.address !== '' && ` — ${listed.address}`}
        </p>
      )}
    </div>
  )
}

function dropZoneClass(dragging: boolean): string {
  return dragging
    ? 'border-t-accent/50 bg-t-accent/5'
    : 'border-t-surface/20 hover:border-t-accent/30'
}

function DropZoneBody({ uploading, dragging }: { uploading: boolean; dragging: boolean }) {
  if (uploading) return <p className="font-mono text-sm text-t-accent">uploading...</p>
  if (dragging) return <p className="font-mono text-sm text-t-accent">drop image here</p>
  return (
    <>
      <p className="mb-1 font-mono text-sm text-t-surface/70">
        drag event image here or click to upload
      </p>
      <p className="font-mono text-[0.6rem] text-t-surface/40">supports jpg, png, webp</p>
    </>
  )
}

/** The event image: a preview with a remove button once set, a drop zone until then. */
export function ImageField({
  image,
  uploading,
  onFile,
  onRemove,
}: {
  image: string
  uploading: boolean
  onFile: (file: File) => void
  onRemove: () => void
}) {
  const [dragging, setDragging] = useState(false)

  function handleDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files.item(0)
    if (file === null || !file.type.startsWith('image/')) return
    onFile(file)
  }

  function handlePick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.item(0)
    if (file != null) onFile(file)
  }

  if (hasText(image)) {
    return (
      <div className="mb-4 flex items-center gap-4 border border-t-surface/10 p-4">
        <Image
          src={image}
          alt="Event image preview"
          width={80}
          height={80}
          unoptimized
          className="size-20 object-cover"
        />
        <div className="min-w-0 flex-1">
          <span className="block max-w-[300px] truncate font-mono text-[0.6rem] text-t-surface/40">
            {image}
          </span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="shrink-0 font-mono text-[0.6rem] text-t-accent-alt/60 transition-colors hover:text-t-accent-alt"
        >
          remove
        </button>
      </div>
    )
  }
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        setDragging(false)
      }}
      onDrop={handleDrop}
      className={`mb-4 flex h-32 cursor-pointer flex-col items-center justify-center border border-dashed transition-colors ${dropZoneClass(dragging)}`}
    >
      <input type="file" accept="image/*,.heic,.heif" onChange={handlePick} className="hidden" />
      <DropZoneBody uploading={uploading} dragging={dragging} />
    </label>
  )
}

/** The free/paid switch, and the price box when paid. */
function PriceControls({ form, set }: { form: EventForm; set: SetField }) {
  return (
    <>
      <label className="flex cursor-pointer items-center gap-2.5">
        <span className="font-mono text-[0.68rem] text-t-surface/50 lowercase">
          {form.isFree ? 'free' : 'paid'}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={form.isFree}
          onClick={() => set('isFree', !form.isFree)}
          className={`relative inline-flex h-5 w-9 items-center transition-colors ${
            form.isFree ? 'bg-t-accent' : 'bg-t-surface/15'
          }`}
        >
          <span
            className={`inline-block size-3.5 transform bg-t-surface transition-transform ${
              form.isFree ? 'translate-x-[18px]' : 'translate-x-[3px]'
            }`}
          />
        </button>
      </label>

      {/* Price input (shown when paid) */}
      {!form.isFree && (
        <input
          type="text"
          value={form.price}
          onChange={(e) => set('price', e.target.value)}
          placeholder="price (e.g. $10)"
          className="w-32 border border-t-surface/15 bg-t-surface/5 px-3 py-1 font-mono text-[0.75rem] text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
        />
      )}
    </>
  )
}

/** Free/paid and price, and the SEO toggle. */
export function ControlsRow({
  form,
  set,
  showSeo,
  onToggleSeo,
}: {
  form: EventForm
  set: SetField
  showSeo: boolean
  onToggleSeo: () => void
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-6">
      <PriceControls form={form} set={set} />

      {/* SEO toggle */}
      <button
        type="button"
        onClick={onToggleSeo}
        className="font-mono text-[0.68rem] text-t-surface/50 lowercase transition-colors hover:text-t-accent"
      >
        {showSeo ? 'hide seo' : 'seo settings'}
      </button>
    </div>
  )
}

export function SeoFields({
  form,
  set,
  onOgFile,
}: {
  form: EventForm
  set: SetField
  onOgFile: (file: File) => void
}) {
  return (
    <div className="mb-6 space-y-3 border border-t-surface/10 p-4">
      <p className="mb-2 font-mono text-[0.6rem] text-t-surface/40">
        <span className="text-t-accent">$</span> seo
      </p>
      <input
        type="text"
        value={form.metaTitle}
        onChange={(e) => set('metaTitle', e.target.value)}
        placeholder="meta title (defaults to event title)"
        className="w-full border border-t-surface/15 bg-t-surface/5 px-4 py-2 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
      />
      <textarea
        value={form.metaDescription}
        onChange={(e) => set('metaDescription', e.target.value)}
        placeholder="meta description (defaults to event description)"
        rows={2}
        className="w-full resize-none border border-t-surface/15 bg-t-surface/5 px-4 py-2 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
      />
      <div className="flex items-center gap-3">
        <label className="cursor-pointer font-mono text-[0.68rem] text-t-surface/50 transition-colors hover:text-t-accent">
          <input
            type="file"
            accept="image/*,.heic,.heif"
            onChange={(e) => {
              const file = e.target.files?.item(0)
              if (file != null) onOgFile(file)
            }}
            className="hidden"
          />
          upload og image
        </label>
        {hasText(form.ogImage) && (
          <div className="flex items-center gap-2">
            <span className="max-w-[200px] truncate font-mono text-[0.6rem] text-t-surface/40">
              {form.ogImage}
            </span>
            <button
              type="button"
              onClick={() => set('ogImage', '')}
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

/** Raw markdown on the left, the rendered preview on the right. */
export function DescriptionEditor({
  value,
  onChange,
}: {
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="mb-6 grid grid-cols-1 border border-t-surface/10 lg:grid-cols-2">
      {/* Left: raw markdown */}
      <div className="border-b border-t-surface/10 lg:border-r lg:border-b-0">
        <div className="border-b border-t-surface/10 px-4 py-2 font-mono text-[0.6rem] text-t-surface/40">
          <span className="text-t-accent">$</span> description
        </div>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="event description (markdown supported)..."
          className="h-[40vh] w-full resize-none bg-transparent p-4 font-mono text-sm text-t-surface placeholder:text-t-surface/30 focus:outline-none"
        />
      </div>

      {/* Right: preview */}
      <div>
        <div className="border-b border-t-surface/10 px-4 py-2 font-mono text-[0.6rem] text-t-surface/40">
          <span className="text-t-accent">$</span> preview
        </div>
        <div className="prose-dark h-[40vh] overflow-auto p-4">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {value === '' ? '*start writing to see preview...*' : value}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  )
}

import type { Event } from '@/lib/events'
import savedVenues from '@/content/venues.json'
import { siteDatetimeLocalToUtc, utcToSiteDatetimeLocal } from '@/lib/datetime'
import { hasText } from '@/lib/text'
import type { PublishOptions } from '@/app/admin/publish-modal'
import config from '@/site.config'

export interface Venue {
  name: string
  address: string
}

/** The venues the editor offers as one click: the site's regulars from content/venues.json, then online. */
export const VENUES: Venue[] = [...(savedVenues as Venue[]), { name: 'Online event', address: '' }]

const DEFAULT_HOST = config.org.name

/** A listed venue by its index in VENUES, or "custom" for one typed in. -1 is none chosen yet. */
export type VenueChoice = number | 'custom'

/** The editor's fields, as the inputs hold them. */
export interface EventForm {
  title: string
  description: string
  hosts: string[]
  startAt: string
  endAt: string
  selectedVenue: VenueChoice
  customVenueName: string
  customVenueAddress: string
  image: string
  meetupUrl: string
  isFree: boolean
  price: string
  metaTitle: string
  metaDescription: string
  ogImage: string
}

function hostsOf(event: Event): string[] {
  if (!hasText(event.hosts)) return [DEFAULT_HOST]
  return event.hosts
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean)
}

/** Which listed venue an existing event is at: its index, or "custom" when it is somewhere else. */
function venueChoiceOf(event: Event): VenueChoice {
  const idx = hasText(event.venue_name) ? VENUES.findIndex((v) => v.name === event.venue_name) : -1
  return idx >= 0 ? idx : 'custom'
}

const EMPTY_FORM: EventForm = {
  title: '',
  description: '',
  hosts: [DEFAULT_HOST],
  startAt: '',
  endAt: '',
  selectedVenue: -1,
  customVenueName: '',
  customVenueAddress: '',
  image: '',
  meetupUrl: '',
  isFree: true,
  price: '',
  metaTitle: '',
  metaDescription: '',
  ogImage: '',
}

function formFromEvent(event: Event): EventForm {
  const selectedVenue = venueChoiceOf(event)
  const custom = selectedVenue === 'custom'
  return {
    title: event.title,
    description: event.description,
    hosts: hostsOf(event),
    startAt: utcToSiteDatetimeLocal(event.start_at),
    endAt: utcToSiteDatetimeLocal(event.end_at),
    selectedVenue,
    customVenueName: custom ? (event.venue_name ?? '') : '',
    customVenueAddress: custom ? (event.venue_address ?? '') : '',
    image: event.image ?? '',
    meetupUrl: event.meetup_url ?? '',
    isFree: event.is_free,
    price: event.price ?? '',
    metaTitle: event.meta_title ?? '',
    metaDescription: event.meta_description ?? '',
    ogImage: event.og_image ?? '',
  }
}

export const initialForm = (event?: Event): EventForm =>
  event === undefined ? EMPTY_FORM : formFromEvent(event)

/** The listed venue at `choice`, if one is chosen. */
export function listedVenue(choice: VenueChoice): Venue | undefined {
  return choice === 'custom' || choice < 0 ? undefined : VENUES.at(choice)
}

/** The venue name and address the form currently stands for. */
function venueOf(form: EventForm): Venue {
  if (form.selectedVenue === 'custom') {
    return { name: form.customVenueName, address: form.customVenueAddress }
  }
  return listedVenue(form.selectedVenue) ?? { name: '', address: '' }
}

/** What the API stores for a blank field. */
const orNull = (s: string): string | null => (s === '' ? null : s)

/** The first thing wrong with the form, or null when it can be published. */
export function formProblem(form: EventForm): string | null {
  if (form.title.trim() === '') return 'Title is required.'
  if (form.startAt === '') return 'Start date/time is required.'
  return null
}

export function eventPayload(form: EventForm, options: PublishOptions) {
  const venue = venueOf(form)
  return {
    title: form.title,
    description: form.description,
    hosts: orNull(form.hosts.join(', ')),
    start_at: siteDatetimeLocalToUtc(form.startAt),
    end_at: form.endAt === '' ? null : siteDatetimeLocalToUtc(form.endAt),
    venue_name: orNull(venue.name),
    venue_address: orNull(venue.address),
    image: orNull(form.image),
    meetup_url: orNull(form.meetupUrl),
    is_free: form.isFree,
    price: orNull(form.price),
    status: options.status,
    post_to_meetup: options.postToMeetup,
    meta_title: orNull(form.metaTitle),
    meta_description: orNull(form.metaDescription),
    og_image: orNull(form.ogImage),
    ...(options.broadcast && options.broadcastSegmentId !== ''
      ? { broadcast: true, broadcast_segment_id: options.broadcastSegmentId }
      : {}),
  }
}

import type { Event } from '@/lib/events'
import { hasText } from '@/lib/text'
import config from '@/site.config'

/** The event's `where` as schema.org: a place, with an address when there is one. */
function placeJsonLd(event: Event) {
  if (!hasText(event.venue_name)) return undefined
  return {
    '@type': 'Place',
    name: event.venue_name,
    address: hasText(event.venue_address)
      ? { '@type': 'PostalAddress', streetAddress: event.venue_address }
      : undefined,
  }
}

function offerJsonLd(event: Event) {
  if (event.is_free) return undefined
  return {
    '@type': 'Offer',
    price: hasText(event.price) ? event.price : '0',
    priceCurrency: 'USD',
    url: hasText(event.meetup_url) ? event.meetup_url : `${config.url}/events/${event.slug}`,
  }
}

export function eventJsonLd(event: Event) {
  const description = event.description.slice(0, 300)
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    url: `${config.url}/events/${event.slug}`,
    description: hasText(description) ? description : undefined,
    startDate: event.start_at,
    endDate: hasText(event.end_at) ? event.end_at : undefined,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: placeJsonLd(event),
    organizer: {
      '@type': 'Organization',
      name: config.org.name,
      url: config.url,
    },
    performer: hasText(event.hosts) ? { '@type': 'Person', name: event.hosts } : undefined,
    image: hasText(event.image) ? event.image : undefined,
    isAccessibleForFree: event.is_free,
    offers: offerJsonLd(event),
  }
}

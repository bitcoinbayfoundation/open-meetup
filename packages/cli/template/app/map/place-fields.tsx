import type { ReactNode } from 'react'
import Image from 'next/image'
import { hasText } from '@/lib/text'
import type { BTCMapPlace } from '@/types/btcmap'

export function DetailField({
  label,
  orange,
  children,
}: {
  label: string
  orange?: boolean
  children: ReactNode
}) {
  return (
    <div className={`border-l-2 pl-4 ${orange ? 'border-t-accent' : 'border-t-surface/20'}`}>
      <p className="mb-1 font-mono text-[0.6rem] tracking-wider text-t-surface/45 uppercase">
        {label}
      </p>
      {children}
    </div>
  )
}

function SocialLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-mono text-[0.7rem] text-t-surface/50 transition-colors hover:text-t-accent"
    >
      {label}
    </a>
  )
}

/** Where to find the place: address, website, phone and email. */
function ContactFields({ place }: { place: BTCMapPlace }) {
  return (
    <>
      {hasText(place.address) && (
        <DetailField label="address" orange>
          <p className="font-mono text-[0.8rem] text-t-surface">{place.address}</p>
        </DetailField>
      )}

      {hasText(place.website) && (
        <DetailField label="website" orange>
          <a
            href={place.website}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[0.8rem] break-all text-t-accent transition-colors hover:text-t-surface"
          >
            {place.website}
          </a>
        </DetailField>
      )}

      {hasText(place.phone) && (
        <DetailField label="phone" orange>
          <p className="font-mono text-[0.8rem] text-t-surface">{place.phone}</p>
        </DetailField>
      )}

      {hasText(place.email) && (
        <DetailField label="email" orange>
          <a
            href={`mailto:${place.email}`}
            className="font-mono text-[0.8rem] text-t-accent transition-colors hover:text-t-surface"
          >
            {place.email}
          </a>
        </DetailField>
      )}
    </>
  )
}

/** What else BTC Map knows: hours, social links, a photo, the payment provider, notes, coordinates. */
function ExtraFields({ place }: { place: BTCMapPlace }) {
  return (
    <>
      {hasText(place.opening_hours) && (
        <DetailField label="hours">
          <p className="font-mono text-[0.75rem] text-t-surface/60">{place.opening_hours}</p>
        </DetailField>
      )}

      {[place.facebook, place.instagram, place.twitter].some(hasText) && (
        <DetailField label="social">
          <div className="flex gap-3">
            {hasText(place.facebook) && <SocialLink href={place.facebook} label="facebook" />}
            {hasText(place.instagram) && <SocialLink href={place.instagram} label="instagram" />}
            {hasText(place.twitter) && <SocialLink href={place.twitter} label="twitter" />}
          </div>
        </DetailField>
      )}

      {hasText(place.image) && (
        <DetailField label="photo" orange>
          {/* BTC Map photos come from anywhere, so they are not optimized */}
          <Image
            src={place.image}
            alt={place.name}
            width={192}
            height={192}
            unoptimized
            className="max-h-48 w-auto max-w-full border border-t-surface/10 object-cover"
          />
        </DetailField>
      )}

      {hasText(place.payment_provider) && (
        <DetailField label="payment" orange>
          <p className="font-mono text-[0.8rem] text-t-surface">{place.payment_provider}</p>
        </DetailField>
      )}

      {hasText(place.comments) && (
        <DetailField label="notes">
          <p className="font-sans text-[0.8rem] leading-relaxed text-t-surface/60">
            {place.comments}
          </p>
        </DetailField>
      )}

      <DetailField label="coordinates">
        <p className="font-mono text-[0.75rem] text-t-surface/60">
          {place.lat.toFixed(6)}, {place.lon.toFixed(6)}
        </p>
      </DetailField>
    </>
  )
}

/** Every field a place has, in the order both the list card and the map drawer show them. */
export function PlaceFields({ place }: { place: BTCMapPlace }) {
  return (
    <>
      <ContactFields place={place} />
      <ExtraFields place={place} />
    </>
  )
}

/** The "verified" badge and the date BTC Map last verified the place. */
export function Verified({ at }: { at: string }) {
  return (
    <>
      <span className="border border-green-500/30 px-2 py-0.5 font-mono text-[0.55rem] text-green-400">
        verified
      </span>
      <span className="font-mono text-[0.55rem] text-t-surface/35">
        {new Date(at).toLocaleDateString()}
      </span>
    </>
  )
}

/** A Google Maps search for the place, by name and address. */
export function googleMapsUrl(place: BTCMapPlace): string {
  const query = `${place.name}${hasText(place.address) ? ` ${place.address}` : ''}`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

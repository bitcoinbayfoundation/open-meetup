import Link from 'next/link'
import { getPublicGallery } from '@/lib/media'
import { genMetadata } from '@/lib/og'
import { hasText } from '@/lib/text'
import PhotoGrid from './photo-grid'
import config from '@/site.config'

export const revalidate = 60

export const metadata = genMetadata({
  path: '/photos',
  title: `Photos — ${config.org.name} Events & Meetups in ${config.location.city}`,
  description: `Photo gallery from ${config.org.name} events, meetups, and community gatherings across ${config.location.city}, ${config.location.state}. See our Bitcoin meetups, workshops, and community events in action.`,
})

function folderLabel(name: string): string {
  return name.replace(/[-_]/g, ' ').replace(/\//g, ' / ')
}

function imageAlt(img: { alt?: string | null; filename: string }, folderName?: string): string {
  if (hasText(img.alt)) return img.alt
  const context = hasText(folderName) ? folderLabel(folderName) : `${config.org.name} event`
  return `${config.org.name} — ${context}`
}

type PublicGallery = Awaited<ReturnType<typeof getPublicGallery>>

/** The photos: one folder as a flat grid with a lightbox, or every folder as its own section. */
function Gallery({
  gallery,
  folder,
  activeImages,
}: {
  gallery: PublicGallery
  folder: string | undefined
  activeImages: PublicGallery[number]['images']
}) {
  if (activeImages.length === 0) {
    return <p className="font-sans text-t-surface/50">No photos yet. Check back soon.</p>
  }
  if (hasText(folder)) {
    /* Single folder — flat grid with lightbox */
    return (
      <PhotoGrid
        images={activeImages.map((img) => ({
          id: img.id,
          url: img.url,
          alt: imageAlt(img, folder),
        }))}
      />
    )
  }
  /* All folders — grouped sections */
  return (
    <div className="space-y-16">
      {gallery.map((group) => {
        const groupImages = group.images.slice(0, 10).map((img) => ({
          id: img.id,
          url: img.url,
          alt: imageAlt(img, group.folder),
        }))
        return (
          <section key={group.folder}>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="mb-2 font-mono text-[0.6rem] text-t-surface/40">
                  <span className="text-t-accent">$</span> ls /{group.folder}
                </p>
                <h2 className="font-mono text-lg font-bold text-t-surface lowercase">
                  {folderLabel(group.folder)}
                  <span className="text-t-accent">.</span>
                </h2>
              </div>
              <Link
                href={`/photos?folder=${encodeURIComponent(group.folder)}`}
                className="font-mono text-[0.68rem] text-t-surface/50 lowercase transition-colors hover:text-t-accent"
              >
                view all ({group.images.length})
              </Link>
            </div>
            <PhotoGrid
              images={groupImages}
              columns="grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
              sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
            />
          </section>
        )
      })}
    </div>
  )
}

export default async function PhotosPage({
  searchParams,
}: {
  searchParams: Promise<{ folder?: string }>
}) {
  const { folder } = await searchParams
  const gallery = await getPublicGallery()

  const folderNames = gallery.map((g) => g.folder)
  const activeImages = hasText(folder)
    ? (gallery.find((g) => g.folder === folder)?.images ?? [])
    : gallery.flatMap((g) => g.images)

  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">
            ls /gallery/{hasText(folder) ? `--filter=${folder}` : ''}
          </span>
        </div>

        <h1 className="mb-10 font-mono text-[clamp(2.4rem,6vw,5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          photos<span className="glow text-t-accent">.</span>
        </h1>

        {/* Folder filter */}
        {folderNames.length > 1 && (
          <div className="mb-10 flex flex-wrap items-center gap-3">
            <Link
              href="/photos"
              className={`border px-3 py-1 font-mono text-[0.7rem] lowercase transition-colors ${
                !hasText(folder)
                  ? 'border-t-accent text-t-accent'
                  : 'border-t-surface/20 text-t-surface/50 hover:border-t-accent/40 hover:text-t-accent'
              }`}
            >
              all
            </Link>
            {folderNames.map((f) => {
              const count = gallery.find((g) => g.folder === f)?.images.length ?? 0
              return (
                <Link
                  key={f}
                  href={`/photos?folder=${encodeURIComponent(f)}`}
                  className={`border px-3 py-1 font-mono text-[0.7rem] lowercase transition-colors ${
                    folder === f
                      ? 'border-t-accent text-t-accent'
                      : 'border-t-surface/20 text-t-surface/50 hover:border-t-accent/40 hover:text-t-accent'
                  }`}
                >
                  {folderLabel(f)}
                  <span className="ml-1.5 text-[0.6rem] text-t-surface/30">{count}</span>
                </Link>
              )
            })}
          </div>
        )}

        {/* Active folder heading */}
        {hasText(folder) && (
          <div className="mb-8">
            <h2 className="font-mono text-xl font-bold text-t-surface lowercase">
              {folderLabel(folder)}
            </h2>
          </div>
        )}

        {/* Gallery */}
        <Gallery gallery={gallery} folder={folder} activeImages={activeImages} />
      </div>
    </main>
  )
}

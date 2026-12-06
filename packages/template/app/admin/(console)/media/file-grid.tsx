'use client'

import Image from 'next/image'
import type { Media } from '@/lib/media'
import { hasText } from '@/lib/text'
import type { MediaLibrary } from './media-library'
import { canOptimize, formatSize, isImage, isOptimized, isVideo } from './media-utils'

function Thumbnail({ item, selected }: { item: Media; selected: boolean }) {
  return (
    <div className="relative flex h-36 items-center justify-center overflow-hidden bg-t-surface/5">
      {selected && (
        <div className="absolute top-2 left-2 z-10 flex size-5 items-center justify-center border border-t-accent bg-t-accent">
          <span className="text-[0.55rem] font-bold text-t-dark">✓</span>
        </div>
      )}
      <ThumbnailMedia item={item} />
    </div>
  )
}

function ThumbnailMedia({ item }: { item: Media }) {
  if (isImage(item.mime_type)) {
    return (
      <Image
        src={item.url}
        alt={hasText(item.alt) ? item.alt : item.filename}
        fill
        unoptimized
        className="object-cover"
      />
    )
  }
  if (isVideo(item.mime_type)) {
    return (
      <video
        src={item.url}
        preload="metadata"
        muted
        playsInline
        className="size-full object-cover"
        onMouseEnter={(e) => void e.currentTarget.play()}
        onMouseLeave={(e) => {
          e.currentTarget.pause()
          e.currentTarget.currentTime = 0
        }}
      />
    )
  }
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="font-mono text-lg text-t-surface/45">■</span>
      <span className="font-mono text-[0.65rem] text-t-surface/45 uppercase">
        {item.mime_type.split('/')[1]}
      </span>
    </div>
  )
}

/** The file's type, coloured by whether it still needs optimizing; nothing for other files. */
function TypeBadge({ mime }: { mime: string }) {
  if (isVideo(mime)) {
    return (
      <span className="shrink-0 border border-purple-500/25 bg-purple-500/15 px-1.5 py-0.5 font-mono text-[0.55rem] text-purple-400">
        {mime.split('/')[1]}
      </span>
    )
  }
  if (!isImage(mime)) return null
  if (isOptimized(mime)) {
    return (
      <span className="shrink-0 border border-green-500/25 bg-green-500/15 px-1.5 py-0.5 font-mono text-[0.55rem] text-green-400">
        webp
      </span>
    )
  }
  return (
    <span className="shrink-0 border border-amber-500/25 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[0.55rem] text-amber-400">
      {mime.split('/')[1]}
    </span>
  )
}

/** Action buttons — always visible */
function CardActions({ item, lib }: { item: Media; lib: MediaLibrary }) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={(e) => {
          e.stopPropagation()
          lib.copyUrl(item.url, item.id)
        }}
        className="cursor-pointer border border-t-surface/30 px-2.5 py-1 font-mono text-[0.62rem] text-t-surface/70 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent"
      >
        {lib.copied === item.id ? 'copied!' : 'copy url'}
      </button>
      {canOptimize(item.mime_type) && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            void lib.optimizeOne(item.id)
          }}
          disabled={lib.optimizing.has(item.id)}
          className="cursor-pointer border border-amber-500/25 px-2.5 py-1 font-mono text-[0.62rem] text-amber-400/70 lowercase transition-colors hover:border-amber-500/50 hover:bg-amber-500/10 hover:text-amber-400 disabled:opacity-50"
        >
          {lib.optimizing.has(item.id) ? '...' : 'optimize'}
        </button>
      )}
      <button
        onClick={(e) => {
          e.stopPropagation()
          void lib.deleteOne(item.id, item.filename)
        }}
        className="cursor-pointer border border-t-accent-alt/30 px-2.5 py-1 font-mono text-[0.62rem] text-t-accent-alt/70 lowercase transition-colors hover:border-t-accent-alt hover:bg-t-accent-alt/10 hover:text-t-accent-alt"
      >
        delete
      </button>
    </div>
  )
}

function FileCard({
  item,
  showFolder,
  lib,
}: {
  item: Media
  showFolder: boolean
  lib: MediaLibrary
}) {
  const selected = lib.selected.has(item.id)
  return (
    <div
      onClick={() => lib.toggleSelect(item.id)}
      className={`group cursor-pointer border transition-colors ${
        selected ? 'border-t-accent bg-t-accent/5' : 'border-t-surface/30 hover:border-t-surface/30'
      }`}
    >
      <Thumbnail item={item} selected={selected} />

      {/* Info */}
      <div className="border-t border-t-surface/30 p-3">
        {/* Filename + optimization status on same row */}
        <div className="mb-1 flex items-center gap-2">
          <p className="flex-1 truncate font-mono text-[0.7rem] text-t-surface">{item.filename}</p>
          <TypeBadge mime={item.mime_type} />
        </div>

        <p className="mb-2 font-mono text-[0.6rem] text-t-surface/45">
          {formatSize(item.size)}
          {showFolder && <span> · /{item.folder}</span>}
        </p>

        <CardActions item={item} lib={lib} />
      </div>
    </div>
  )
}

export function FileGrid({
  items,
  showFolder,
  lib,
}: {
  items: Media[]
  showFolder: boolean
  lib: MediaLibrary
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => (
        <FileCard key={item.id} item={item} showFolder={showFolder} lib={lib} />
      ))}
    </div>
  )
}

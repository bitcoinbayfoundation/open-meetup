'use client'

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type RefObject,
  type TouchEvent as ReactTouchEvent,
} from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'

export interface LightboxImage {
  id: string
  url: string
  alt: string
}

interface LightboxProps {
  images: LightboxImage[]
  initialIndex: number
  onClose: () => void
}

/** Keeps Tab inside the dialog: wraps from the last control to the first and back. */
function trapTab(e: KeyboardEvent, dialog: HTMLElement) {
  const focusableElements = Array.from(
    dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
  )
  const first = focusableElements.at(0)
  const last = focusableElements.at(-1)
  if (first === undefined || last === undefined) return

  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  } else if (!dialog.contains(document.activeElement)) {
    e.preventDefault()
    first.focus()
  }
}

/** Escape closes, the arrows page through, Tab stays in the dialog. */
function useLightboxKeys({
  dialogRef,
  closingRef,
  handleClose,
  goNext,
  goPrev,
}: {
  dialogRef: RefObject<HTMLDivElement | null>
  closingRef: RefObject<boolean>
  handleClose: () => void
  goNext: () => void
  goPrev: () => void
}) {
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (closingRef.current) return

      if (e.key === 'Escape') {
        e.preventDefault()
        handleClose()
        return
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
        return
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goPrev()
        return
      }

      if (e.key !== 'Tab' || !dialogRef.current) return
      trapTab(e, dialogRef.current)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [dialogRef, closingRef, handleClose, goNext, goPrev])
}

/** Touch handlers that turn a horizontal swipe of over 60px into `goPrev` or `goNext`. */
function useSwipe(goPrev: () => void, goNext: () => void) {
  const touchStartX = useRef(0)
  const touchDeltaX = useRef(0)

  function onTouchStart(e: ReactTouchEvent) {
    touchStartX.current = e.touches[0].clientX
    touchDeltaX.current = 0
  }

  function onTouchMove(e: ReactTouchEvent) {
    touchDeltaX.current = e.touches[0].clientX - touchStartX.current
  }

  function onTouchEnd() {
    if (touchDeltaX.current > 60) goPrev()
    else if (touchDeltaX.current < -60) goNext()
    touchDeltaX.current = 0
  }

  return { onTouchStart, onTouchMove, onTouchEnd }
}

/** The lightbox's state, and the effects that animate it in, lock scroll and manage focus. */
function useLightbox({ images, initialIndex, onClose }: LightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [visible, setVisible] = useState(false)
  const stripRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const previouslyFocusedRef = useRef<HTMLElement | null>(null)
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closingRef = useRef(false)

  const goNext = useCallback(() => {
    setCurrentIndex((i) => (i < images.length - 1 ? i + 1 : i))
  }, [images.length])

  const goPrev = useCallback(() => {
    setCurrentIndex((i) => (i > 0 ? i - 1 : i))
  }, [])

  const handleClose = useCallback(() => {
    if (closingRef.current) return

    closingRef.current = true
    setVisible(false)
    closeTimeoutRef.current = setTimeout(onClose, 200)
  }, [onClose])

  // Animate in and move focus into the dialog.
  useEffect(() => {
    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const animationFrame = requestAnimationFrame(() => {
      setVisible(true)
      closeButtonRef.current?.focus()
    })

    return () => {
      cancelAnimationFrame(animationFrame)
      if (closeTimeoutRef.current !== null) clearTimeout(closeTimeoutRef.current)
      if (previouslyFocusedRef.current?.isConnected) previouslyFocusedRef.current.focus()
    }
  }, [])

  // Lock body scroll
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useLightboxKeys({ dialogRef, closingRef, handleClose, goNext, goPrev })

  // Scroll thumbnail strip to keep active thumb visible
  useEffect(() => {
    if (!stripRef.current) return
    const activeThumb = stripRef.current.children.item(currentIndex)
    if (activeThumb) {
      activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }
  }, [currentIndex])

  const swipe = useSwipe(goPrev, goNext)

  return {
    currentIndex,
    setCurrentIndex,
    visible,
    stripRef,
    dialogRef,
    closeButtonRef,
    goNext,
    goPrev,
    handleClose,
    swipe,
  }
}

function NavArrow({
  side,
  onClick,
  label,
}: {
  side: 'left' | 'right'
  onClick: () => void
  label: string
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`absolute top-1/2 ${
        side === 'left' ? 'left-2' : 'right-2'
      } z-20 flex size-12 -translate-y-1/2 cursor-pointer items-center justify-center text-t-surface/30 transition-colors hover:text-t-surface/80 focus-visible:outline-2 focus-visible:outline-t-accent`}
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d={side === 'left' ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6'} />
      </svg>
    </button>
  )
}

function DownloadLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      download
      aria-label="Download image"
      title="Download"
      className="absolute right-2 bottom-2 z-20 flex size-11 items-center justify-center text-t-surface/30 transition-colors hover:text-t-accent focus-visible:outline-2 focus-visible:outline-t-accent"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
    </a>
  )
}

function Thumbnails({
  images,
  currentIndex,
  stripRef,
  onSelect,
}: {
  images: LightboxImage[]
  currentIndex: number
  stripRef: RefObject<HTMLDivElement | null>
  onSelect: (index: number) => void
}) {
  return (
    <div className="relative z-10 border-t border-t-surface/10 bg-black/60 px-4 py-2">
      <div
        ref={stripRef}
        className="scrollbar-hide flex gap-2 overflow-x-auto"
        style={{ scrollbarWidth: 'none' }}
      >
        {images.map((img, i) => (
          <button
            key={img.id}
            onClick={() => onSelect(i)}
            aria-label={`View image ${i + 1}`}
            className={`relative size-14 shrink-0 cursor-pointer overflow-hidden border transition-all ${
              i === currentIndex
                ? 'border-t-accent opacity-100'
                : 'border-transparent opacity-40 hover:opacity-70'
            }`}
          >
            <Image
              src={img.url}
              alt=""
              fill
              className="object-cover"
              sizes="56px"
              loading="lazy"
              unoptimized
            />
          </button>
        ))}
      </div>
    </div>
  )
}

export function Lightbox(props: LightboxProps) {
  const { images } = props
  const lightbox = useLightbox(props)
  const { currentIndex, handleClose } = lightbox
  const current = images[currentIndex]

  const overlay = (
    <div
      ref={lightbox.dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Image lightbox"
      className={`fixed inset-0 z-[9999] flex flex-col transition-opacity duration-200 ${
        lightbox.visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="scanlines absolute inset-0 bg-black/90"
        onClick={handleClose}
      />

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between px-4 py-3">
        <span className="font-mono text-[0.7rem] text-t-surface/60">
          {currentIndex + 1} / {images.length}
        </span>
        <button
          ref={lightbox.closeButtonRef}
          onClick={handleClose}
          aria-label="Close lightbox"
          className="flex size-11 cursor-pointer items-center justify-center font-mono text-2xl leading-none text-t-surface/60 transition-colors hover:text-t-surface focus-visible:outline-2 focus-visible:outline-t-accent"
        >
          &times;
        </button>
      </div>

      {/* Main image area */}
      <div
        className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-12"
        onTouchStart={lightbox.swipe.onTouchStart}
        onTouchMove={lightbox.swipe.onTouchMove}
        onTouchEnd={lightbox.swipe.onTouchEnd}
      >
        {currentIndex > 0 && (
          <NavArrow side="left" onClick={lightbox.goPrev} label="Previous image" />
        )}

        {/* Image */}
        <div className="relative size-full max-h-[70vh] max-w-[90vw]">
          <Image
            src={current.url}
            alt={current.alt}
            fill
            className="object-contain"
            sizes="90vw"
            preload
            unoptimized
          />
        </div>

        {currentIndex < images.length - 1 && (
          <NavArrow side="right" onClick={lightbox.goNext} label="Next image" />
        )}

        <DownloadLink url={current.url} />
      </div>

      <Thumbnails
        images={images}
        currentIndex={currentIndex}
        stripRef={lightbox.stripRef}
        onSelect={lightbox.setCurrentIndex}
      />
    </div>
  )

  return createPortal(overlay, document.body)
}

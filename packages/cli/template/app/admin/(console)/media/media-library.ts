'use client'

import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { useRouter } from 'next/navigation'
import { upload } from '@vercel/blob/client'
import type { FolderInfo, Media } from '@/lib/media'
import { readApiError, readJson } from '@/lib/json'
import { inSequence } from '@/lib/sequence'
import {
  MediaSchema,
  OptimizeResult,
  friendlyError,
  prepareBlobFile,
  type UploadError,
} from './media-utils'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

/** The folder list after `delta` files came or went from `folder`. */
function withFolderCount(folders: FolderInfo[], folder: string, delta: number): FolderInfo[] {
  const existing = folders.find((f) => f.name === folder)
  if (existing !== undefined) {
    const count = existing.count + delta
    if (count <= 0) return folders.filter((f) => f.name !== folder)
    return folders.map((f) => (f.name === folder ? { ...f, count } : f))
  }
  if (delta > 0) {
    return [...folders, { name: folder, count: delta }].toSorted((a, b) =>
      a.name.localeCompare(b.name),
    )
  }
  return folders
}

const withToggled = (set: Set<string>, id: string): Set<string> => {
  const next = new Set(set)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

const without = (set: Set<string>, id: string): Set<string> => {
  const next = new Set(set)
  next.delete(id)
  return next
}

/** Uploads one file to blob storage, then has the media API optimize and record it. */
async function sendToLibrary(
  file: File,
  folder: string,
): Promise<{ media: Media } | { error: UploadError }> {
  try {
    // Upload directly to Vercel Blob (bypasses 4.5MB limit)
    const blob = await upload(file.name, prepareBlobFile(file), {
      access: 'public',
      handleUploadUrl: '/api/upload/handle',
    })
    // Optimize + create DB record via media API
    const res = await fetch('/api/media', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ blobUrl: blob.url, filename: file.name, folder }),
    })
    if (res.ok) return { media: await readJson(res, MediaSchema) }
    const detail = await readApiError(res, `${res.status} ${res.statusText}`)
    console.error('Media create failed:', file.name, detail)
    return { error: { filename: file.name, message: friendlyError(detail) } }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('Upload failed:', file.name, err)
    return { error: { filename: file.name, message: friendlyError(message) } }
  }
}

/** Asks the optimize API to re-encode one image, or all of them; how many it did. Failures are swallowed. */
async function requestOptimize(body: { id: string } | { all: true }): Promise<number> {
  try {
    const res = await fetch('/api/admin/media/optimize', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify(body),
    })
    if (!res.ok) return 0
    return (await readJson(res, OptimizeResult)).optimized
  } catch {
    return 0
  }
}

/** The id whose URL was just copied, for the two seconds its button says so. */
function useCopied() {
  const [copied, setCopied] = useState<string | null>(null)

  function copyUrl(url: string, id: string) {
    void navigator.clipboard.writeText(url)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  return { copied, copyUrl }
}

/** Re-encoding images as WebP: one at a time (which are in flight) or all at once. */
function useOptimize(setMedia: Dispatch<SetStateAction<Media[]>>) {
  const router = useRouter()
  const [optimizing, setOptimizing] = useState<Set<string>>(new Set())
  const [optimizingAll, setOptimizingAll] = useState(false)

  async function optimizeOne(id: string) {
    setOptimizing((prev) => new Set(prev).add(id))
    const optimized = await requestOptimize({ id })
    if (optimized > 0) {
      router.refresh()
      setMedia((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...m, mime_type: 'image/webp', filename: m.filename.replace(/\.[^.]+$/, '.webp') }
            : m,
        ),
      )
    }
    setOptimizing((prev) => without(prev, id))
  }

  async function optimizeAll(count: number) {
    if (!confirm(`Optimize ${count} unoptimized images to WebP?`)) return
    setOptimizingAll(true)
    const optimized = await requestOptimize({ all: true })
    if (optimized > 0) {
      router.refresh()
      window.location.reload()
    }
    setOptimizingAll(false)
  }

  return { optimizing, optimizingAll, optimizeOne, optimizeAll }
}

/** Everything the media explorer knows and does: the files, the folders, the selection, and the calls that change them. */
export function useMediaLibrary(initialMedia: Media[], initialFolders: FolderInfo[]) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)

  const [media, setMedia] = useState(initialMedia)
  const [folders, setFolders] = useState(initialFolders)
  const [uploading, setUploading] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [errors, setErrors] = useState<UploadError[]>([])

  const { copied, copyUrl } = useCopied()
  const { optimizing, optimizingAll, optimizeOne, optimizeAll } = useOptimize(setMedia)

  const updateFolderCount = (folder: string, delta: number) =>
    setFolders((prev) => withFolderCount(prev, folder, delta))

  /** Uploads one file; the new row is added to the library, a failure is returned. */
  async function uploadOne(file: File, folder: string): Promise<UploadError | null> {
    const result = await sendToLibrary(file, folder)
    if ('error' in result) return result.error
    setMedia((prev) => [result.media, ...prev])
    updateFolderCount(folder, 1)
    return null
  }

  async function uploadFiles(files: FileList | File[], folder: string) {
    setUploading(true)
    setErrors([])
    const results = await inSequence(Array.from(files), (file) => uploadOne(file, folder))
    const failed = results.filter((r) => r !== null)
    setUploading(false)
    if (failed.length > 0) setErrors(failed)
    if (fileRef.current) fileRef.current.value = ''
    router.refresh()
  }

  async function deleteOne(id: string, filename: string) {
    if (!confirm(`Delete "${filename}"?`)) return
    const item = media.find((m) => m.id === id)
    await fetch(`/api/media/${id}`, { method: 'DELETE' })
    setMedia((prev) => prev.filter((m) => m.id !== id))
    setSelected((prev) => without(prev, id))
    if (item) updateFolderCount(item.folder, -1)
    router.refresh()
  }

  async function deleteSelected() {
    if (!confirm(`Delete ${selected.size} files?`)) return
    await inSequence([...selected], async (id) => {
      const item = media.find((m) => m.id === id)
      await fetch(`/api/media/${id}`, { method: 'DELETE' })
      if (item) updateFolderCount(item.folder, -1)
    })
    setMedia((prev) => prev.filter((m) => !selected.has(m.id)))
    setSelected(new Set())
    router.refresh()
  }

  async function moveSelected(targetFolder: string) {
    await inSequence([...selected], async (id) => {
      const item = media.find((m) => m.id === id)
      await fetch(`/api/media/${id}`, {
        method: 'PATCH',
        headers: JSON_HEADERS,
        body: JSON.stringify({ folder: targetFolder }),
      })
      if (item) {
        updateFolderCount(item.folder, -1)
        updateFolderCount(targetFolder, 1)
      }
    })
    setMedia((prev) => prev.map((m) => (selected.has(m.id) ? { ...m, folder: targetFolder } : m)))
    setSelected(new Set())
    router.refresh()
  }

  return {
    fileRef,
    media,
    folders,
    uploading,
    copied,
    selected,
    optimizing,
    optimizingAll,
    errors,
    dismissErrors: () => setErrors([]),
    uploadFiles,
    deleteOne,
    deleteSelected,
    moveSelected,
    optimizeOne,
    optimizeAll,
    copyUrl,
    toggleSelect: (id: string) => setSelected((prev) => withToggled(prev, id)),
    selectAll: (ids: string[]) =>
      setSelected((prev) => (prev.size === ids.length ? new Set() : new Set(ids))),
    clearSelection: () => setSelected(new Set()),
  }
}

export type MediaLibrary = ReturnType<typeof useMediaLibrary>

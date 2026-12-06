'use client'

import { useState, type ChangeEvent, type DragEvent, type RefObject } from 'react'
import type { Media, FolderInfo } from '@/lib/media'
import { hasText } from '@/lib/text'
import { FileGrid } from './file-grid'
import { useMediaLibrary, type MediaLibrary } from './media-library'
import { canOptimize, filterMedia, folderSlug, plural, type UploadError } from './media-utils'

interface Props {
  initialMedia: Media[]
  initialFolders: FolderInfo[]
}

const pageClass = 'mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10'

const toolbarButton =
  'cursor-pointer border border-t-surface/30 px-4 py-2 font-mono text-[0.72rem] text-t-surface/70 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent'

function UploadButton({
  fileRef,
  uploading,
  onFiles,
}: {
  fileRef: RefObject<HTMLInputElement | null>
  uploading: boolean
  onFiles: (files: FileList) => void
}) {
  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files !== null && e.target.files.length > 0) onFiles(e.target.files)
  }

  return (
    <label className="cursor-pointer bg-t-accent px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark">
      <input ref={fileRef} type="file" multiple onChange={handleFileSelect} className="hidden" />
      {uploading ? 'uploading...' : 'upload'}
    </label>
  )
}

/** Error banner */
function UploadErrors({ errors, onDismiss }: { errors: UploadError[]; onDismiss: () => void }) {
  if (errors.length === 0) return null
  return (
    <div className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <p className="mb-2 font-mono text-[0.78rem] font-semibold text-t-accent-alt lowercase">
            {plural(errors.length, 'upload')} failed
          </p>
          <ul className="space-y-1">
            {errors.map((e, i) => (
              <li
                key={`${e.filename}#${errors.slice(0, i).filter((x) => x.filename === e.filename).length}`}
                className="font-mono text-[0.72rem] text-t-surface/90"
              >
                <span className="text-t-accent-alt/80">{e.filename}</span>
                <span className="text-t-surface/60"> — </span>
                <span>{e.message}</span>
              </li>
            ))}
          </ul>
        </div>
        <button
          onClick={onDismiss}
          className="cursor-pointer font-mono text-[0.7rem] text-t-surface/60 transition-colors hover:text-t-surface"
          aria-label="dismiss errors"
        >
          ✕
        </button>
      </div>
    </div>
  )
}

/** The "new folder" card's state: closed, or open with a name being typed. */
function useNewFolder(onCreate: (name: string) => void) {
  const [show, setShow] = useState(false)
  const [name, setName] = useState('')

  function close() {
    setShow(false)
    setName('')
  }

  function create() {
    const slug = folderSlug(name)
    if (slug === '') return
    onCreate(slug)
    close()
  }

  return { show, open: () => setShow(true), name, setName, create, close }
}

type NewFolder = ReturnType<typeof useNewFolder>

function NewFolderCard({ newFolder }: { newFolder: NewFolder }) {
  if (!newFolder.show) {
    return (
      <button
        onClick={newFolder.open}
        className="group flex cursor-pointer flex-col items-center justify-center border border-dashed border-t-surface/30 p-6 text-left transition-all hover:border-t-accent/40"
      >
        <div className="mb-2 font-mono text-2xl text-t-surface/45 transition-colors group-hover:text-t-accent/40">
          +
        </div>
        <p className="font-mono text-[0.75rem] text-t-surface/45 transition-colors group-hover:text-t-accent">
          new folder
        </p>
      </button>
    )
  }
  return (
    <div className="border border-t-accent/30 bg-t-accent/5 p-6">
      <input
        type="text"
        value={newFolder.name}
        onChange={(e) => newFolder.setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') newFolder.create()
          if (e.key === 'Escape') newFolder.close()
        }}
        placeholder="folder-name"
        autoFocus
        className="mb-3 w-full border border-t-surface/30 bg-t-surface/5 px-3 py-2 font-mono text-sm text-t-surface placeholder:text-t-surface/45 focus:border-t-accent focus:outline-none"
      />
      <div className="flex gap-2">
        <button
          onClick={newFolder.create}
          className="cursor-pointer bg-t-accent px-4 py-1.5 font-mono text-[0.7rem] text-t-surface transition-colors hover:bg-t-surface hover:text-t-dark"
        >
          create
        </button>
        <button
          onClick={newFolder.close}
          className="cursor-pointer border border-t-surface/30 px-4 py-1.5 font-mono text-[0.7rem] text-t-surface/70 transition-colors hover:border-t-surface/40 hover:text-t-surface"
        >
          cancel
        </button>
      </div>
    </div>
  )
}

/** Folder grid */
function FolderGrid({
  folders,
  onOpen,
  newFolder,
}: {
  folders: FolderInfo[]
  onOpen: (name: string) => void
  newFolder: NewFolder
}) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {folders.map((f) => (
        <button
          key={f.name}
          onClick={() => onOpen(f.name)}
          className="group cursor-pointer border border-t-surface/30 p-6 text-left transition-all hover:border-t-accent/40 hover:bg-t-accent/5"
        >
          <div className="mb-3 font-mono text-2xl text-t-surface/45 transition-colors group-hover:text-t-accent/40">
            &#x1F4C1;
          </div>
          <p className="truncate font-mono text-[0.8rem] text-t-surface transition-colors group-hover:text-t-accent">
            {f.name}
          </p>
          <p className="mt-1 font-mono text-[0.65rem] text-t-surface/45">
            {plural(f.count, 'file')}
          </p>
        </button>
      ))}
      <NewFolderCard newFolder={newFolder} />
    </div>
  )
}

/** Folder picker view (no folder selected) */
function FolderPicker({
  lib,
  filtered,
  search,
  onSearch,
  onOpen,
  onCreate,
  upload,
}: {
  lib: MediaLibrary
  filtered: Media[]
  search: string
  onSearch: (v: string) => void
  onOpen: (name: string) => void
  onCreate: (name: string) => void
  upload: (files: FileList) => void
}) {
  const newFolder = useNewFolder(onCreate)
  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className={pageClass}>
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/70">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">ls ./media</span>
        </div>

        <div className="mb-10 flex items-start justify-between">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            media<span className="glow text-t-accent">.</span>
          </h1>
          <UploadButton fileRef={lib.fileRef} uploading={lib.uploading} onFiles={upload} />
        </div>

        <UploadErrors errors={lib.errors} onDismiss={lib.dismissErrors} />

        {/* Search across all */}
        <div className="mb-8">
          <input
            type="text"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="search all files..."
            className="w-full max-w-md border border-t-surface/30 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/45 focus:border-t-accent focus:outline-none"
          />
        </div>

        {/* If searching, show results */}
        {search !== '' ? (
          <div>
            <p className="mb-4 font-mono text-[0.7rem] text-t-surface/70">
              {plural(filtered.length, 'result')} for &ldquo;{search}
              &rdquo;
            </p>
            <FileGrid items={filtered} showFolder lib={lib} />
          </div>
        ) : (
          <FolderGrid folders={lib.folders} onOpen={onOpen} newFolder={newFolder} />
        )}
      </div>
    </main>
  )
}

/** The "move to..." button and the folder list it opens. */
function MoveMenu({
  folders,
  currentFolder,
  open,
  onToggle,
  onMove,
}: {
  folders: FolderInfo[]
  currentFolder: string
  open: boolean
  onToggle: () => void
  onMove: (folder: string) => void
}) {
  return (
    <div className="relative">
      <button onClick={onToggle} className={toolbarButton}>
        move to...
      </button>
      {open && (
        <div className="absolute top-full left-0 z-20 mt-1 min-w-[200px] border border-t-surface/30 bg-t-dark shadow-lg">
          {folders
            .filter((f) => f.name !== currentFolder)
            .map((f) => (
              <button
                key={f.name}
                onClick={() => onMove(f.name)}
                className="w-full cursor-pointer px-4 py-2.5 text-left font-mono text-[0.75rem] text-t-surface/70 transition-colors hover:bg-t-surface/5 hover:text-t-accent"
              >
                /{f.name}
              </button>
            ))}
          <div className="border-t border-t-surface/30 px-4 py-2.5">
            <input
              type="text"
              placeholder="new folder..."
              className="w-full bg-transparent font-mono text-[0.75rem] text-t-surface placeholder:text-t-surface/45 focus:outline-none"
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                const slug = folderSlug(e.currentTarget.value)
                if (slug !== '') onMove(slug)
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function Toolbar({
  lib,
  folder,
  filtered,
  unoptimizedCount,
  onNavigate,
}: {
  lib: MediaLibrary
  folder: string
  filtered: Media[]
  unoptimizedCount: number
  onNavigate: (folder: string | null) => void
}) {
  const [moving, setMoving] = useState(false)
  const selectedCount = lib.selected.size

  async function move(target: string) {
    await lib.moveSelected(target)
    setMoving(false)
  }

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 border border-t-surface/30 p-3">
      {/* Mobile folder select */}
      <select
        value={folder}
        onChange={(e) => onNavigate(e.target.value === '' ? null : e.target.value)}
        className="cursor-pointer border border-t-surface/30 bg-t-surface/5 px-3 py-2 font-mono text-[0.75rem] text-t-surface focus:border-t-accent focus:outline-none lg:hidden"
      >
        <option value="">all folders</option>
        {lib.folders.map((f) => (
          <option key={f.name} value={f.name}>
            /{f.name} ({f.count})
          </option>
        ))}
      </select>

      {filtered.length > 0 && (
        <button onClick={() => lib.selectAll(filtered.map((m) => m.id))} className={toolbarButton}>
          {selectedCount === filtered.length ? 'deselect all' : 'select all'}
        </button>
      )}

      {selectedCount > 0 && (
        <>
          <span className="font-mono text-[0.72rem] font-semibold text-t-accent">
            {selectedCount} selected
          </span>
          <MoveMenu
            folders={lib.folders}
            currentFolder={folder}
            open={moving}
            onToggle={() => setMoving((v) => !v)}
            onMove={(target) => void move(target)}
          />
          <button
            onClick={() => void lib.deleteSelected()}
            className="cursor-pointer border border-t-accent-alt/30 px-4 py-2 font-mono text-[0.72rem] text-t-accent-alt/70 lowercase transition-colors hover:border-t-accent-alt hover:bg-t-accent-alt/10 hover:text-t-accent-alt"
          >
            delete
          </button>
        </>
      )}

      {/* Optimize all */}
      {unoptimizedCount > 0 && (
        <button
          onClick={() => void lib.optimizeAll(unoptimizedCount)}
          disabled={lib.optimizingAll}
          className="ml-auto cursor-pointer border border-amber-500/30 px-4 py-2 font-mono text-[0.72rem] text-amber-400/70 lowercase transition-colors hover:border-amber-500/60 hover:bg-amber-500/10 hover:text-amber-400 disabled:opacity-50"
        >
          {lib.optimizingAll ? 'optimizing...' : `optimize all (${unoptimizedCount})`}
        </button>
      )}

      <span className="ml-auto font-mono text-[0.7rem] text-t-surface/45">
        {plural(filtered.length, 'file')}
      </span>
    </div>
  )
}

/** The files, or the drop target that takes their place while dragging. */
function DropArea({
  lib,
  folder,
  filtered,
  onFiles,
}: {
  lib: MediaLibrary
  folder: string
  filtered: Media[]
  onFiles: (files: FileList) => void
}) {
  const [dragging, setDragging] = useState(false)

  function handleDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.files.length > 0) onFiles(e.dataTransfer.files)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        setDragging(false)
      }}
      onDrop={handleDrop}
      className={`min-h-[300px] transition-colors ${
        dragging ? 'border-2 border-dashed border-t-accent/50 bg-t-accent/5' : ''
      }`}
    >
      {dragging && (
        <div className="flex h-40 items-center justify-center">
          <p className="font-mono text-sm text-t-accent">drop files to upload to /{folder}</p>
        </div>
      )}

      {!dragging && filtered.length === 0 && (
        <div
          onClick={() => lib.fileRef.current?.click()}
          className="flex h-60 cursor-pointer flex-col items-center justify-center border border-dashed border-t-surface/30 transition-colors hover:border-t-accent/30"
        >
          <p className="mb-2 font-mono text-sm text-t-surface/70">no files in /{folder}</p>
          <p className="font-mono text-[0.7rem] text-t-surface/45">
            drag & drop or click to upload
          </p>
        </div>
      )}

      {!dragging && filtered.length > 0 && (
        <FileGrid items={filtered} showFolder={false} lib={lib} />
      )}
    </div>
  )
}

/** Folder contents view */
function FolderView({
  lib,
  folder,
  filtered,
  onNavigate,
  upload,
}: {
  lib: MediaLibrary
  folder: string
  filtered: Media[]
  onNavigate: (folder: string | null) => void
  upload: (files: FileList) => void
}) {
  const unoptimizedCount = filtered.filter((m) => canOptimize(m.mime_type)).length
  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className={pageClass}>
        {/* Breadcrumb */}
        <nav className="mb-6 flex items-center gap-2 font-mono text-sm">
          <button
            onClick={() => onNavigate(null)}
            className="cursor-pointer text-t-surface/70 transition-colors hover:text-t-accent"
          >
            media
          </button>
          <span className="text-t-surface/45">/</span>
          <span className="font-semibold text-t-accent">{folder}</span>
        </nav>

        {/* Header */}
        <div className="mb-8 flex items-start justify-between">
          <h1 className="font-mono text-[clamp(1.5rem,4vw,2.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            {folder}
            <span className="glow text-t-accent">.</span>
          </h1>
          <UploadButton fileRef={lib.fileRef} uploading={lib.uploading} onFiles={upload} />
        </div>

        <UploadErrors errors={lib.errors} onDismiss={lib.dismissErrors} />

        <Toolbar
          lib={lib}
          folder={folder}
          filtered={filtered}
          unoptimizedCount={unoptimizedCount}
          onNavigate={onNavigate}
        />

        <DropArea lib={lib} folder={folder} filtered={filtered} onFiles={upload} />
      </div>
    </main>
  )
}

export default function MediaExplorer({ initialMedia, initialFolders }: Props) {
  const lib = useMediaLibrary(initialMedia, initialFolders)
  const [activeFolder, setActiveFolder] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const filtered = filterMedia(lib.media, activeFolder, search)
  const upload = (files: FileList) => void lib.uploadFiles(files, activeFolder ?? '/')

  function navigateToFolder(folder: string | null) {
    setActiveFolder(folder)
    lib.clearSelection()
    setSearch('')
  }

  if (!hasText(activeFolder)) {
    return (
      <FolderPicker
        lib={lib}
        filtered={filtered}
        search={search}
        onSearch={setSearch}
        onOpen={navigateToFolder}
        onCreate={setActiveFolder}
        upload={upload}
      />
    )
  }
  return (
    <FolderView
      lib={lib}
      folder={activeFolder}
      filtered={filtered}
      onNavigate={navigateToFolder}
      upload={upload}
    />
  )
}

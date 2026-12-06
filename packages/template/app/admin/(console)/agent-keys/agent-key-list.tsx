'use client'

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { z } from 'zod'
import { authClient } from '@/lib/auth-client'
import { readApiError, readJson } from '@/lib/json'
import { hasText } from '@/lib/text'
import { getKeyUserMap, setKeyUser } from './actions'

interface ApiKey {
  id: string
  name: string | null
  prefix: string | null
  enabled: boolean
  expiresAt: Date | null
  lastRequest: Date | null
  createdAt: Date
  requestCount: number | null
}

const SimpleUsers = z.array(z.object({ id: z.string(), name: z.string() }))
type SimpleUser = z.infer<typeof SimpleUsers>[number]

type KeyUserMap = Partial<Record<string, { userId: string; userName: string }>>

async function listApiKeys(): Promise<ApiKey[]> {
  const { data, error } = await authClient.apiKey.list()
  if (error) {
    throw new Error(error.message ?? 'Failed to load agent keys.')
  }
  return data.apiKeys
}

async function listUsers(): Promise<SimpleUser[]> {
  const response = await fetch('/api/users')
  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to load users.'))
  }
  return readJson(response, SimpleUsers)
}

async function loadAgentKeyData() {
  const [keys, users, keyUserMap] = await Promise.all([listApiKeys(), listUsers(), getKeyUserMap()])
  return { keys, users, keyUserMap }
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** Loads the keys, the users they can be attributed to, and who each key is attributed to. */
function useAgentKeyData() {
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState<SimpleUser[]>([])
  const [keyUserMap, setKeyUserMap] = useState<KeyUserMap>({})
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void loadAgentKeyData()
      .then((data) => {
        if (!active) return
        setKeys(data.keys)
        setUsers(data.users)
        setKeyUserMap(data.keyUserMap)
      })
      .catch((err: unknown) => {
        if (active) {
          setError(errorMessage(err, 'Failed to load agent keys.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return { keys, setKeys, loading, users, keyUserMap, setKeyUserMap, error, setError }
}

type AgentKeyData = ReturnType<typeof useAgentKeyData>

/** What a row can do to a key: revoke it, rename it, or attribute it to a user. */
function useKeyActions({
  setKeys,
  setKeyUserMap,
  setError,
}: Pick<AgentKeyData, 'setKeys' | 'setKeyUserMap' | 'setError'>) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [assigningId, setAssigningId] = useState<string | null>(null)
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null)

  async function handleDelete(id: string) {
    if (!confirm('Revoke this agent key? This cannot be undone.')) return
    setDeletingId(id)
    setError('')
    try {
      const { error } = await authClient.apiKey.delete({ keyId: id })
      if (error) throw new Error(error.message ?? 'Failed to revoke agent key.')
      setKeys((prev) => prev.filter((key) => key.id !== id))
      setKeyUserMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
    } catch (error) {
      setError(errorMessage(error, 'Failed to revoke agent key.'))
    } finally {
      setDeletingId(null)
    }
  }

  function startRename(key: ApiKey) {
    setRenamingId(key.id)
    setRenameValue(key.name ?? '')
  }

  async function handleRename(id: string) {
    const trimmed = renameValue.trim()
    if (trimmed === '') return
    setError('')
    try {
      const { error } = await authClient.apiKey.update({
        keyId: id,
        name: trimmed,
      })
      if (error) throw new Error(error.message ?? 'Failed to rename agent key.')
      setKeys((prev) => prev.map((key) => (key.id === id ? { ...key, name: trimmed } : key)))
      setRenamingId(null)
      setRenameValue('')
    } catch (error) {
      setError(errorMessage(error, 'Failed to rename agent key.'))
    }
  }

  async function handleAssignUser(apiKeyId: string, userId: string) {
    setAssigningId(apiKeyId)
    setError('')
    try {
      if (userId === '') {
        await setKeyUser(apiKeyId, null)
        setKeyUserMap((prev) => {
          const next = { ...prev }
          delete next[apiKeyId]
          return next
        })
      } else {
        const { userName } = await setKeyUser(apiKeyId, userId)
        setKeyUserMap((prev) => ({
          ...prev,
          [apiKeyId]: { userId, userName: userName ?? '' },
        }))
      }
    } catch (error) {
      setError(errorMessage(error, 'Failed to assign user.'))
    } finally {
      setAssigningId(null)
    }
  }

  return {
    deletingId,
    renamingId,
    setRenamingId,
    renameValue,
    setRenameValue,
    assigningId,
    dropdownOpen,
    setDropdownOpen,
    handleDelete,
    startRename,
    handleRename,
    handleAssignUser,
  }
}

type KeyActions = ReturnType<typeof useKeyActions>

/** Shown once, right after a key is created. */
function RevealedKey({ value, onDismiss }: { value: string; onDismiss: () => void }) {
  const [copied, setCopied] = useState(false)

  function handleCopy() {
    void navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="mb-8 border border-t-accent/40 bg-t-accent/5 p-6">
      <p className="mb-3 font-mono text-[0.7rem] text-t-accent">
        copy this key now — it won&apos;t be shown again
      </p>
      <div className="flex items-center gap-3">
        <code className="flex-1 border border-t-surface/25 bg-t-dark px-4 py-3 font-mono text-sm break-all text-t-surface select-all">
          {value}
        </code>
        <button
          onClick={handleCopy}
          className="shrink-0 bg-t-accent px-4 py-3 font-mono text-[0.68rem] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
        >
          {copied ? 'copied' : 'copy'}
        </button>
      </div>
      <button
        onClick={onDismiss}
        className="mt-3 cursor-pointer font-mono text-[0.65rem] text-t-surface/55 transition-colors hover:text-t-surface"
      >
        dismiss
      </button>
    </div>
  )
}

function CreateKeyForm({
  onCreated,
  setError,
}: {
  /** Runs once the key exists: reveal it and reload the list. */
  onCreated: (key: string) => Promise<void>
  setError: Dispatch<SetStateAction<string>>
}) {
  const [creating, setCreating] = useState(false)
  const [newKeyName, setNewKeyName] = useState('')

  async function handleCreate() {
    if (newKeyName.trim() === '') return
    setCreating(true)
    setError('')
    try {
      const { data, error } = await authClient.apiKey.create({
        name: newKeyName.trim(),
        prefix: 'bb',
      })
      if (error || !hasText(data.key)) {
        throw new Error(error?.message ?? 'Failed to create agent key.')
      }
      setNewKeyName('')
      await onCreated(data.key)
    } catch (error) {
      setError(errorMessage(error, 'Failed to create agent key.'))
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="mb-8 border border-t-surface/20 p-6">
      <p className="mb-4 font-mono text-[0.6rem] text-t-surface/55">
        <span className="text-t-accent">$</span> create new key
      </p>
      <div className="flex gap-3">
        <input
          type="text"
          placeholder="key name (e.g. claude-agent)"
          value={newKeyName}
          onChange={(e) => setNewKeyName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleCreate()
          }}
          className="flex-1 border border-t-surface/25 bg-t-surface/8 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/45 focus:border-t-accent focus:outline-none"
        />
        <button
          onClick={() => void handleCreate()}
          disabled={creating || newKeyName.trim() === ''}
          className="shrink-0 bg-t-accent px-6 py-3 font-mono text-[0.68rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
        >
          {creating ? '...' : 'generate'}
        </button>
      </div>
    </div>
  )
}

function KeyName({ k, actions }: { k: ApiKey; actions: KeyActions }) {
  if (actions.renamingId !== k.id) {
    return (
      <button
        onClick={() => actions.startRename(k)}
        className="truncate text-left font-mono text-sm font-semibold text-t-surface transition-colors hover:text-t-accent"
        title="click to rename"
      >
        {hasText(k.name) ? k.name : 'unnamed'}
      </button>
    )
  }
  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        value={actions.renameValue}
        onChange={(e) => actions.setRenameValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void actions.handleRename(k.id)
          if (e.key === 'Escape') actions.setRenamingId(null)
        }}
        autoFocus
        className="w-48 border border-t-accent/40 bg-t-surface/8 px-2 py-1 font-mono text-sm text-t-surface focus:outline-none"
      />
      <button
        onClick={() => void actions.handleRename(k.id)}
        className="font-mono text-[0.6rem] text-t-accent transition-colors hover:text-t-surface"
      >
        save
      </button>
      <button
        onClick={() => actions.setRenamingId(null)}
        className="font-mono text-[0.6rem] text-t-surface/55 transition-colors hover:text-t-surface"
      >
        cancel
      </button>
    </div>
  )
}

function KeyDetails({ k, actions }: { k: ApiKey; actions: KeyActions }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-3">
          <KeyName k={k} actions={actions} />
          <span
            className={`shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] ${
              k.enabled
                ? 'border-green-500/30 text-green-400'
                : 'border-t-surface/30 text-t-surface/55'
            }`}
          >
            {k.enabled ? 'active' : 'disabled'}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.65rem] text-t-surface/55">
          {hasText(k.prefix) && <span>prefix: {k.prefix}_•••</span>}
          <span>created {formatDate(k.createdAt)}</span>
          {k.lastRequest && <span>last used {formatDate(k.lastRequest)}</span>}
          {k.requestCount != null && <span>{k.requestCount} requests</span>}
          {k.expiresAt && <span>expires {formatDate(k.expiresAt)}</span>}
        </div>
      </div>
      <button
        onClick={() => void actions.handleDelete(k.id)}
        disabled={actions.deletingId === k.id}
        className="shrink-0 cursor-pointer border border-t-accent-alt/30 px-3 py-1 font-mono text-[0.65rem] text-t-accent-alt/70 lowercase transition-colors hover:border-t-accent-alt hover:bg-t-accent-alt/10 hover:text-t-accent-alt disabled:opacity-50"
      >
        {actions.deletingId === k.id ? '...' : 'revoke'}
      </button>
    </div>
  )
}

function assignOptionClass(selected: boolean) {
  return `w-full cursor-pointer px-4 py-2.5 text-left font-mono text-[0.72rem] transition-colors ${
    selected
      ? 'bg-t-accent/10 text-t-accent'
      : 'text-t-surface/65 hover:bg-t-surface/5 hover:text-t-accent'
  }`
}

function UserAssignment({
  k,
  users,
  keyUserMap,
  actions,
}: {
  k: ApiKey
  users: SimpleUser[]
  keyUserMap: KeyUserMap
  actions: KeyActions
}) {
  const open = actions.dropdownOpen === k.id
  const assigned = keyUserMap[k.id]

  function assign(userId: string) {
    void actions.handleAssignUser(k.id, userId)
    actions.setDropdownOpen(null)
  }

  return (
    <div className="flex items-center gap-3 border-t border-t-surface/10 pt-3">
      <span className="shrink-0 font-mono text-[0.6rem] text-t-surface/55">attributed to:</span>
      <div className="relative">
        <button
          onClick={() => actions.setDropdownOpen(open ? null : k.id)}
          disabled={actions.assigningId === k.id}
          className="flex min-w-[180px] cursor-pointer items-center justify-between gap-3 border border-t-surface/25 px-4 py-2 text-left font-mono text-[0.72rem] text-t-surface/70 transition-colors hover:border-t-accent/40 hover:text-t-accent disabled:opacity-50"
        >
          <span className="truncate">
            {actions.assigningId === k.id
              ? 'saving...'
              : (assigned?.userName ?? 'no user (anonymous)')}
          </span>
          <span className="text-[0.5rem] text-t-surface/45">▼</span>
        </button>
        {open && (
          <div className="absolute top-full left-0 z-20 mt-1 min-w-[220px] border border-t-surface/25 bg-t-dark shadow-lg">
            <button onClick={() => assign('')} className={assignOptionClass(!assigned)}>
              no user (anonymous)
            </button>
            {users.map((u) => (
              <button
                key={u.id}
                onClick={() => assign(u.id)}
                className={assignOptionClass(assigned?.userId === u.id)}
              >
                {u.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function KeyRows({
  keys,
  users,
  keyUserMap,
  actions,
}: {
  keys: ApiKey[]
  users: SimpleUser[]
  keyUserMap: KeyUserMap
  actions: KeyActions
}) {
  if (keys.length === 0) {
    return (
      <p className="font-mono text-sm text-t-surface/55">no agent keys yet. create one above.</p>
    )
  }
  return (
    <div className="space-y-3">
      {keys.map((k) => (
        <div key={k.id} className="flex flex-col gap-4 border border-t-surface/20 p-5">
          <KeyDetails k={k} actions={actions} />
          <UserAssignment k={k} users={users} keyUserMap={keyUserMap} actions={actions} />
        </div>
      ))}
    </div>
  )
}

export default function AgentKeyList() {
  const data = useAgentKeyData()
  const { keys, setKeys, loading, users, keyUserMap, error, setError } = data
  const actions = useKeyActions(data)
  const [revealedKey, setRevealedKey] = useState<string | null>(null)

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span> ./agent-keys
        </div>

        <h1 className="mb-12 font-mono text-[clamp(2rem,5vw,4rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          agent keys<span className="glow text-t-accent">.</span>
        </h1>

        {error !== '' && (
          <div className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
            <p className="font-mono text-sm text-t-accent-alt">{error}</p>
          </div>
        )}

        {hasText(revealedKey) && (
          <RevealedKey value={revealedKey} onDismiss={() => setRevealedKey(null)} />
        )}

        <CreateKeyForm
          setError={setError}
          onCreated={async (key) => {
            setRevealedKey(key)
            setKeys(await listApiKeys())
          }}
        />

        {loading ? (
          <p className="font-mono text-sm text-t-surface/55">loading...</p>
        ) : (
          <KeyRows keys={keys} users={users} keyUserMap={keyUserMap} actions={actions} />
        )}
      </div>
    </main>
  )
}

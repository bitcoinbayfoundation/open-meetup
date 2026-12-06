'use client'

import { useEffect, useState } from 'react'
import { z } from 'zod'
import { authClient } from '@/lib/auth-client'
import { hasText } from '@/lib/text'
import { ErrorBanner } from '@/app/admin/form-ui'

const DateValue = z.union([z.string(), z.date()])

const User = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  role: z.string().nullish(),
  banned: z.boolean().nullish(),
  banReason: z.string().nullish(),
  banExpires: DateValue.nullish(),
  createdAt: DateValue,
  updatedAt: DateValue,
})
type User = z.infer<typeof User>

/** What the better-auth admin client answers with: its types don't reach us, so it is parsed. */
const UsersResponse = z.object({ users: z.array(User) })

interface UserActionResult {
  error?: { message?: string } | null
}

async function listUsers(): Promise<User[]> {
  const { data, error } = await authClient.admin.listUsers({
    query: { limit: 100, sortBy: 'createdAt', sortDirection: 'desc' },
  })
  if (error) {
    throw new Error(error.message ?? 'Failed to load users.')
  }
  return UsersResponse.parse(data).users
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

/** The users, and what an admin can do to each of them. */
function useUserList() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [error, setError] = useState('')
  // Disabled on purpose: lib/auth.ts refuses set-user-password and update-user on email/emailVerified (payout step-up). Accounts are made and recovered by email.
  //   const [showPasswordModal, setShowPasswordModal] = useState<string | null>(
  //     null,
  //   );
  //   const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    let active = true
    void listUsers()
      .then((loaded) => {
        if (active) setUsers(loaded)
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err, 'Failed to load users.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function runUserAction(
    userId: string,
    action: () => Promise<UserActionResult>,
    options: { refresh?: boolean; onSuccess?: () => void } = {},
  ) {
    setActionLoading(userId)
    setError('')
    try {
      const result = await action()
      if (result.error) {
        throw new Error(result.error.message ?? 'User action failed.')
      }
      if (options.refresh !== false) setUsers(await listUsers())
      options.onSuccess?.()
    } catch (err) {
      setError(errorMessage(err, 'User action failed.'))
    } finally {
      setActionLoading(null)
    }
  }

  async function handleSetRole(userId: string, role: 'admin' | 'user') {
    await runUserAction(userId, () =>
      authClient.admin.setRole({
        userId,
        role,
      }),
    )
  }

  async function handleBan(userId: string) {
    const reason = prompt('Ban reason (optional):')
    if (reason === null) return
    await runUserAction(userId, () =>
      authClient.admin.banUser({
        userId,
        banReason: reason === '' ? undefined : reason,
      }),
    )
  }

  async function handleUnban(userId: string) {
    await runUserAction(userId, () => authClient.admin.unbanUser({ userId }))
  }

  async function handleRemove(userId: string, name: string) {
    if (!confirm(`Permanently delete "${name}"? This cannot be undone.`)) return
    await runUserAction(userId, () => authClient.admin.removeUser({ userId }))
  }

  // Disabled on purpose: lib/auth.ts refuses set-user-password and update-user on email/emailVerified (payout step-up). Accounts are made and recovered by email.
  //   async function handleSetPassword(userId: string) {
  //     if (!newPassword || newPassword.length < 8) {
  //       alert("Password must be at least 8 characters.");
  //       return;
  //     }
  //     await runUserAction(
  //       userId,
  //       () => authClient.admin.setUserPassword({ userId, newPassword }),
  //       {
  //         refresh: false,
  //         onSuccess: () => {
  //           setShowPasswordModal(null);
  //           setNewPassword("");
  //         },
  //       },
  //     );
  //   }

  async function handleRevokeSessions(userId: string) {
    if (!confirm('Revoke all sessions for this user? They will be logged out.')) return
    await runUserAction(userId, () => authClient.admin.revokeUserSessions({ userId }), {
      refresh: false,
    })
  }

  // Disabled on purpose: lib/auth.ts refuses set-user-password and update-user on email/emailVerified (payout step-up). Accounts are made and recovered by email.
  //   async function handleVerifyEmail(userId: string) {
  //     if (!confirm("Manually verify this user's email?")) return;
  //     await runUserAction(userId, () =>
  //       authClient.admin.updateUser({
  //         userId,
  //         data: { emailVerified: true },
  //       }),
  //     );
  //   }
  //
  //   function openPasswordModal(userId: string) {
  //     setNewPassword("");
  //     setShowPasswordModal(userId);
  //   }

  return {
    users,
    loading,
    actionLoading,
    error,
    handlers: { handleSetRole, handleBan, handleUnban, handleRemove, handleRevokeSessions },
  }
}

type UserHandlers = ReturnType<typeof useUserList>['handlers']

const ACTION_BUTTON =
  'cursor-pointer border border-t-surface/25 px-3 py-1 font-mono text-[0.65rem] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent'

const DANGER_BUTTON =
  'cursor-pointer border border-t-accent-alt/30 px-3 py-1 font-mono text-[0.65rem] text-t-accent-alt/70 lowercase transition-colors hover:border-t-accent-alt hover:bg-t-accent-alt/10 hover:text-t-accent-alt'

function UserBadges({ user, currentUserId }: { user: User; currentUserId: string }) {
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-3">
      <h2 className="font-mono font-bold text-t-surface lowercase">{user.name}</h2>

      {/* Role badge */}
      <span
        className={`border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${
          user.role === 'admin'
            ? 'border-t-accent/40 text-t-accent'
            : 'border-t-surface/30 text-t-surface/55'
        }`}
      >
        {user.role}
      </span>

      {/* Email verified badge */}
      <span
        className={`border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${
          user.emailVerified
            ? 'border-green-500/40 text-green-500'
            : 'border-t-accent-alt/30 text-t-accent-alt/60'
        }`}
      >
        {user.emailVerified ? 'verified' : 'unverified'}
      </span>

      {/* Banned badge */}
      {user.banned && (
        <span className="border border-t-accent-alt/40 px-2 py-0.5 font-mono text-[0.6rem] text-t-accent-alt lowercase">
          banned
        </span>
      )}

      {/* You badge */}
      {user.id === currentUserId && (
        <span className="font-mono text-[0.55rem] text-t-surface/45">(you)</span>
      )}
    </div>
  )
}

function UserDates({ user }: { user: User }) {
  return (
    <p className="font-mono text-[0.6rem] text-t-surface/45">
      joined{' '}
      {new Date(user.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })}
      {new Date(user.updatedAt).getTime() !== new Date(user.createdAt).getTime() && (
        <span> · updated {new Date(user.updatedAt).toLocaleDateString()}</span>
      )}
      {user.banned && hasText(user.banReason) && (
        <span className="text-t-accent-alt/60"> · reason: {user.banReason}</span>
      )}
      {user.banned && user.banExpires != null && (
        <span className="text-t-accent-alt/60">
          {' '}
          · expires {new Date(user.banExpires).toLocaleDateString()}
        </span>
      )}
    </p>
  )
}

function UserActions({ user, handlers }: { user: User; handlers: UserHandlers }) {
  return (
    <>
      {/* Role toggle */}
      <button
        onClick={() =>
          void handlers.handleSetRole(user.id, user.role === 'admin' ? 'user' : 'admin')
        }
        className={ACTION_BUTTON}
      >
        {user.role === 'admin' ? 'demote' : 'make admin'}
      </button>

      {/* Ban/Unban */}
      {user.banned ? (
        <button onClick={() => void handlers.handleUnban(user.id)} className={ACTION_BUTTON}>
          unban
        </button>
      ) : (
        <button onClick={() => void handlers.handleBan(user.id)} className={DANGER_BUTTON}>
          ban
        </button>
      )}

      {/* Disabled on purpose: lib/auth.ts refuses set-user-password and update-user on email/emailVerified (payout step-up). Accounts are made and recovered by email.
                          {/ * Reset password: not for accounts with two-factor on; their owners reset by email * /}
                          {!user.twoFactorEnabled && (
                            <button
                              onClick={() => openPasswordModal(user.id)}
                              className="font-mono text-[0.65rem] lowercase border border-t-surface/25 text-t-surface/65 px-3 py-1 hover:border-t-accent/40 hover:text-t-accent transition-colors cursor-pointer"
                            >
                              password
                            </button>
                          )}
*/}

      {/* Revoke sessions */}
      <button onClick={() => void handlers.handleRevokeSessions(user.id)} className={ACTION_BUTTON}>
        logout
      </button>

      {/* Disabled on purpose: lib/auth.ts refuses set-user-password and update-user on email/emailVerified (payout step-up). Accounts are made and recovered by email.
                          {/ * Verify email (only for unverified users) * /}
                          {!user.emailVerified && (
                            <button
                              onClick={() => handleVerifyEmail(user.id)}
                              className="font-mono text-[0.65rem] lowercase border border-green-500/30 text-green-500/70 px-3 py-1 hover:border-green-500 hover:text-green-500 hover:bg-green-500/10 transition-colors cursor-pointer"
                            >
                              verify
                            </button>
                          )}
*/}

      {/* Delete */}
      <button
        onClick={() => void handlers.handleRemove(user.id, user.name)}
        className={DANGER_BUTTON}
      >
        delete
      </button>
    </>
  )
}

function UserRow({
  user,
  currentUserId,
  actionLoading,
  handlers,
}: {
  user: User
  currentUserId: string
  actionLoading: string | null
  handlers: UserHandlers
}) {
  return (
    <div
      className={`border p-5 transition-colors ${
        user.banned ? 'border-t-accent-alt/30 bg-t-accent-alt/5' : 'border-t-surface/20'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <UserBadges user={user} currentUserId={currentUserId} />

          <p className="mb-1 font-mono text-[0.7rem] text-t-surface/65">{user.email}</p>
          <UserDates user={user} />
          <p className="mt-0.5 font-mono text-[0.55rem] text-t-surface/35">id: {user.id}</p>
        </div>

        {/* Actions */}
        {user.id !== currentUserId && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-3">
            {actionLoading === user.id ? (
              <span className="font-mono text-[0.65rem] text-t-surface/55">...</span>
            ) : (
              <UserActions user={user} handlers={handlers} />
            )}
          </div>
        )}
      </div>

      {/* Disabled on purpose: lib/auth.ts refuses set-user-password and update-user on email/emailVerified (payout step-up). Accounts are made and recovered by email.
                {/ * Password reset modal * /}
                {showPasswordModal === user.id && (
                  <div className="mt-4 pt-4 border-t border-t-surface/20 flex items-center gap-3">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="new password (min 8 chars)"
                      className="bg-t-surface/8 border border-t-surface/25 px-3 py-2 text-t-surface placeholder:text-t-surface/55 font-mono text-sm focus:border-t-accent focus:outline-none transition-colors flex-1 max-w-xs"
                    />
                    <button
                      onClick={() => handleSetPassword(user.id)}
                      className="font-mono text-[0.68rem] lowercase text-t-accent hover:text-t-surface transition-colors"
                    >
                      set
                    </button>
                    <button
                      onClick={() => {
                        setShowPasswordModal(null);
                        setNewPassword("");
                      }}
                      className="font-mono text-[0.68rem] lowercase text-t-surface/55 hover:text-t-surface transition-colors cursor-pointer"
                    >
                      cancel
                    </button>
                  </div>
                )}
*/}
    </div>
  )
}

export default function UserList({ currentUserId }: { currentUserId: string }) {
  const { users, loading, actionLoading, error, handlers } = useUserList()

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">cat /etc/passwd</span>
        </div>

        <h1 className="mb-10 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          users<span className="glow text-t-accent">.</span>
        </h1>

        <ErrorBanner message={error} />

        <UsersBody
          users={users}
          loading={loading}
          currentUserId={currentUserId}
          actionLoading={actionLoading}
          handlers={handlers}
        />
      </div>
    </main>
  )
}

function UsersBody({
  users,
  loading,
  currentUserId,
  actionLoading,
  handlers,
}: {
  users: User[]
  loading: boolean
  currentUserId: string
  actionLoading: string | null
  handlers: UserHandlers
}) {
  if (loading) return <p className="font-mono text-sm text-t-surface/55">loading...</p>
  if (users.length === 0) {
    return <p className="font-mono text-sm text-t-surface/55">no users found.</p>
  }
  return (
    <div className="flex flex-col gap-3">
      {users.map((user) => (
        <UserRow
          key={user.id}
          user={user}
          currentUserId={currentUserId}
          actionLoading={actionLoading}
          handlers={handlers}
        />
      ))}
    </div>
  )
}

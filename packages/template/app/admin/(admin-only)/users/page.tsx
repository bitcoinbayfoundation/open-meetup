import { requireUserAdmin } from '@/lib/require-admin'
import UserList from './user-list'

export default async function AdminUsersPage() {
  const session = await requireUserAdmin()
  return <UserList currentUserId={session.user.id} />
}
